#!/usr/bin/env python3
"""video2routine: 视频链接 -> 对应 agent 分析 -> 训练 routine JSON (+ 每个动作的截图)

用法:
    export GEMINI_API_KEY=...
    python video2routine.py "https://www.youtube.com/watch?v=xxxx"
    python video2routine.py "https://v.douyin.com/xxxx/" --out ./out
    python video2routine.py "https://www.instagram.com/reel/xxxx/" --agent gemini

依赖: pip install google-genai yt-dlp ; 系统需要 ffmpeg
"""
from __future__ import annotations

import argparse
import base64
import json
import zlib
import os
import re
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

# ---------------------------------------------------------------- 路由 ----

PLATFORMS = {
    "youtube": ("youtube.com", "youtu.be"),
    "douyin": ("douyin.com", "iesdouyin.com"),
    "instagram": ("instagram.com",),
    "tiktok": ("tiktok.com",),
}

# 平台 -> 默认 agent:抖音交给豆包,其余 Gemini。
# Instagram 原本交给 Meta Muse,但 Muse 开发者接口要付费(2026-12-29 测试返回 402 billing_not_configured),
# 网页版 Muse 没法自动调用,所以改回 Gemini。想试 Muse 用 --agent muse。
# 对应的 key 没设置、或者那个 agent 出错时,自动退回 Gemini。
DEFAULT_AGENT = {"youtube": "gemini", "douyin": "doubao", "instagram": "gemini", "tiktok": "gemini"}
AGENT_KEYS = {"gemini": ("GEMINI_API_KEY", "GOOGLE_API_KEY"), "doubao": ("ARK_API_KEY",), "muse": ("MODEL_API_KEY",)}


def has_key(agent_name: str) -> bool:
    return any(os.environ.get(k) for k in AGENT_KEYS.get(agent_name, ()))


def detect_platform(url: str) -> str:
    host = (urlparse(url).hostname or "").lower()
    for name, domains in PLATFORMS.items():
        if any(host == d or host.endswith("." + d) for d in domains):
            return name
    raise SystemExit(f"不认识的链接: {url}")


# ------------------------------------------------------------- 视频获取 ----

def find_ytdlp() -> str:
    """优先用 YTDLP 环境变量,其次 winget 装的独立版 yt-dlp.exe(自带新版 Python),最后 PATH 里的。"""
    if os.environ.get("YTDLP"):
        return os.environ["YTDLP"]
    local = os.environ.get("LOCALAPPDATA")
    if local:
        links = Path(local) / "Microsoft" / "WinGet" / "Links" / "yt-dlp.exe"
        if links.exists():
            return str(links)
    return "yt-dlp"


def download_video(url: str, workdir: Path) -> Path | None:
    """用 yt-dlp 下载。失败返回 None(YouTube 仍可让 Gemini 直接看链接,只是没有截图)。"""
    out = workdir / "video.%(ext)s"
    ytdlp = find_ytdlp()
    cmd = [ytdlp, "-f", "mp4/best", "--no-playlist", "-o", str(out), url]
    cookies = os.environ.get("YTDLP_COOKIES")  # 抖音/IG 常需要登录 cookie:cookies.txt 文件路径
    browser = os.environ.get("YTDLP_BROWSER")  # 或者直接读浏览器的登录状态,例如 firefox / edge / chrome
    if cookies:
        cmd[1:1] = ["--cookies", cookies]
    elif browser:
        cmd[1:1] = ["--cookies-from-browser", browser]
    print(f"[download] using {ytdlp}", file=sys.stderr)
    r = subprocess.run(cmd, check=False)
    found = sorted(workdir.glob("video.*"))
    if r.returncode != 0 or not found:
        print("[download] 下载失败", file=sys.stderr)
        return None
    return found[0]


def video_duration(video: Path) -> float | None:
    """用 ffprobe 读视频总长(秒)。"""
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(video)],
        capture_output=True, text=True, check=False,
    )
    try:
        return float(r.stdout.strip())
    except ValueError:
        return None


def video_key(url: str, platform: str) -> str:
    """每个视频一个输出文件夹名,避免互相覆盖。"""
    u = urlparse(url)
    m = re.search(r"[?&]v=([\w-]+)", url)
    vid = m.group(1) if m else [p for p in u.path.split("/") if p][-1:] or ["video"]
    vid = vid if isinstance(vid, str) else vid[0]
    return f"{platform}-{re.sub(r'[^A-Za-z0-9_-]', '', vid)[:40] or 'video'}"


def to_seconds(v) -> float | None:
    """接受 "MM:SS"、"H:MM:SS" 或数字,统一转成秒。"""
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    parts = str(v).strip().split(":")
    try:
        nums = [float(x) for x in parts]
    except ValueError:
        return None
    sec = 0.0
    for n in nums:
        sec = sec * 60 + n
    return sec


def normalize_timestamps(data: dict, duration: float | None) -> None:
    """把时间戳转成秒;如果整体超出视频长度(Gemini 常见的按比例偏移),按比例缩回去。"""
    exs = data.get("exercises", [])
    for ex in exs:
        for k in ("t_start", "t_end", "t_best_frame"):
            ex[k] = to_seconds(ex.get(k))
    for ex in exs:  # 片段开头几秒常是标题卡:最佳帧至少晚于开始 4 秒(不超过结束)
        a, b, f = ex.get("t_start"), ex.get("t_end"), ex.get("t_best_frame")
        if a is not None and f is not None and f < a + 4:
            ex["t_best_frame"] = min(a + 4, b) if b is not None else a + 4
    if not duration:
        return
    latest = max((ex[k] for ex in exs for k in ("t_start", "t_end", "t_best_frame") if ex.get(k)), default=0)
    if latest <= duration * 1.02:
        return
    factor = duration / latest
    print(f"[fix] Gemini 时间戳最晚到 {latest:.0f}s,超出视频长度 {duration:.0f}s,"
          f"按比例 x{factor:.2f} 缩放", file=sys.stderr)
    for ex in exs:
        for k in ("t_start", "t_end", "t_best_frame"):
            if ex.get(k) is not None:
                ex[k] = round(ex[k] * factor, 1)
        # 缩放后最佳帧不再精确,改用动作片段的中点(片段开头常是标题卡)
        if ex.get("t_start") is not None and ex.get("t_end") is not None:
            ex["t_best_frame"] = round((ex["t_start"] + ex["t_end"]) / 2, 1)
    data["timestamp_scale"] = round(factor, 3)


def mmss(sec: float) -> str:
    return f"{int(sec) // 60:02d}:{int(sec) % 60:02d}"


def grab_frame(video: Path, t_sec: float, dest: Path) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    # 新版 ffmpeg 的 JPEG 编码器拒绝 limited-range 视频:先转成 full-range (yuvj420p)
    r = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(t_sec, 0):.2f}",
         "-i", str(video), "-frames:v", "1",
         "-vf", "scale=out_range=full,format=yuvj420p", "-strict", "unofficial",
         "-q:v", "2", str(dest)],
        check=False,
    )
    return r.returncode == 0 and dest.exists() and dest.stat().st_size > 0


# ------------------------------------------------------------- 提示词 -----

# 与 workout app 里的肌群 id 保持一致
MUSCLES = ("chest front-delts side-delts rear-delts biceps triceps forearms traps "
           "upper-back lats lower-back abs obliques glutes quads hamstrings adductors calves")

PROMPT = f"""你是健身教练 + 视频分析员。仔细观看这个训练视频(画面和音频都要用),
提取其中演示的完整训练 routine。只输出 JSON,不要任何额外文字。

Schema:
{{
  "title": "routine 名称",
  "warmup": ["热身动作 × 次数", ...],
  "exercises": [
    {{
      "name": "动作英文名(通用叫法)",
      "name_zh": "中文名",
      "measure": "reps" | "time",
      "sets": 整数,
      "sets_source": "视频里说出组数的原话或字幕(例如 \"3 rounds\"、\"做 4 组\");视频没说组数时为 null,sets 也为 null",
      "reps_min": 整数, "reps_max": 整数,         // measure=time 时为秒数范围
      "rest_sec": 整数,                            // 视频里说的或演示的组间休息;没提到则 null
      "equipment": "cable|dumbbell|barbell|machine|band|bodyweight|vest",
      "load_note": "视频里提到的重量/强度,没有则 null",
      "primary_muscles": [从下列 id 里选],
      "secondary_muscles": [从下列 id 里选],
      "cues": ["动作要点 1", "动作要点 2", "动作要点 3"],   // 来自讲解,简短祈使句
      "common_mistakes": ["常见错误", ...],
      "transcript": "该动作对应的讲解原文,保留关键细节",
      "t_start": "MM:SS"(动作开始演示), "t_end": "MM:SS",
      "t_best_frame": "MM:SS"(最能看清标准动作的一帧,通常是动作最难/最到位的位置)
    }}
  ],
  "overall_notes": "视频里的总体建议(频率、顺序、饮食等),没有则 null"
}}

肌群 id 只能用: {MUSCLES}
要求:
- 这个视频总长 {{duration_mmss}}(MM:SS)。所有时间戳用 "MM:SS" 格式的字符串,必须在 00:00 到 {{duration_mmss}} 之间,对应视频播放器里显示的真实时间。
- t_best_frame 必须是画面里真的在做这个动作的时刻;只有人在说话、没有示范时,填 null。
- cues 只写视频里讲到或清楚演示出的要点;视频没讲时 cues 留空数组,不要补充通用建议。
- sets/reps 视频没说时填 null,不要猜。
- 不要编造视频里没有的动作;看不清的动作省略。
- 如果视频不是训练内容,返回 {{"exercises": []}}。
"""


# ------------------------------------------------------------ 动作命名 ----
# 同一个动作每次要叫同一个名字:app 导入时按名字匹配已有动作,名字一变就会多出一个重复动作。

# 不把 app 自带动作的名字交给模型:2026-12-29 试过,模型会硬套
# (自重分腿蹲保持 -> "Bulgarian split squat",自重臀桥 -> "Dumbbell hip thrust"),导入时会错并到已有动作里。

# 以前跑出来的名字(英文 -> 中文),每次成功后追加。名字不满意可以直接改这个文件。
NAMES_FILE = Path(__file__).resolve().parent / "names.json"


def load_known_names() -> dict:
    try:
        data = json.loads(NAMES_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def save_known_names(known: dict, data: dict) -> None:
    lower = {n.lower() for n in known}
    for ex in data.get("exercises", []):
        name = ex.get("name")
        if name and name.lower() not in lower:
            known[name] = ex.get("name_zh")
            lower.add(name.lower())
    NAMES_FILE.write_text(json.dumps(known, ensure_ascii=False, indent=2, sort_keys=True), encoding="utf-8")


def naming_rules(known: dict, prev: list) -> str:
    """接在提示词后面:命名规则 + 可用的名字列表 + 这个视频上次的名字。"""
    lines = [
        "",
        "命名(同一个动作每次都要用同一个名字):",
        '- name 用最常见、最短的通用英文叫法,只有第一个词首字母大写,例如 "Glute bridge";name_zh 用最常见的中文叫法。',
        "- 如果动作和下面名字列表里的某一个完全是同一个动作,name 必须一字不差地用列表里的;列表里给了中文就同时用那个中文。",
        "- 只有姿势、器械、做法都一样才算同一个动作:用不用器械(哑铃、杠铃、绳索、弹力带、负重背心、长凳)不同,"
        "静态保持和做次数不同,单腿和双腿不同,都算不同的动作,这时自己起名,绝不硬套列表里的名字。",
        '- 名字要说清这些区别,例如静态保持写 "hold"。',
    ]
    if prev:
        lines.append("- 这个视频上次分析出的动作如下。同一段画面里的同一个动作,name 和 name_zh 必须沿用:")
        for p in prev:
            a, b = p.get("t_start"), p.get("t_end")
            span = f"{mmss(a)}-{mmss(b)}" if a is not None and b is not None else "时间未知"
            lines.append(f"  {span} {p['name']}" + (f" ({p['name_zh']})" if p.get("name_zh") else ""))
    if known:
        lines.append("名字列表: " + "; ".join(f"{n} ({z})" if z else n for n, z in known.items()))
    return "\n".join(lines) + "\n"


def drop_unstated_sets(data: dict) -> None:
    """视频没说组数时,模型有时留空、有时填 1:拿不出原话(sets_source)就一律清空,导入时 app 会提醒确认。"""
    for ex in data.get("exercises", []):
        src = ex.get("sets_source")
        if ex.get("sets") is not None and not (isinstance(src, str) and src.strip()):
            print(f"[sets] {ex.get('name')}: 视频没说组数,{ex['sets']} 组改为未说明", file=sys.stderr)
            ex["sets"] = None


def keep_previous_names(data: dict, prev: list) -> None:
    """同一个视频重跑时:和上次某个动作的时间段重叠一半以上,就沿用上次的名字(不靠模型自觉)。"""
    used: set[int] = set()
    for ex in data.get("exercises", []):
        a, b = ex.get("t_start"), ex.get("t_end")
        if not ex.get("name") or a is None or b is None or b <= a:
            continue
        best, best_ov = None, 0.0
        for i, p in enumerate(prev):
            pa, pb = p.get("t_start"), p.get("t_end")
            if i in used or pa is None or pb is None or pb <= pa:
                continue
            ov = min(b, pb) - max(a, pa)
            if ov > best_ov and ov >= 0.5 * min(b - a, pb - pa):
                best, best_ov = i, ov
        if best is None:
            continue
        used.add(best)
        old = prev[best]
        if old["name"] != ex["name"]:
            print(f"[names] {ex['name']} -> {old['name']}(沿用上次的名字)", file=sys.stderr)
        ex["name"], ex["name_zh"] = old["name"], old.get("name_zh") or ex.get("name_zh")


# --------------------------------------------------------------- agents ---

class Agent:
    name = "base"

    def analyze(self, url: str, video: Path | None, prompt: str) -> dict:
        raise NotImplementedError


class GeminiAgent(Agent):
    """Gemini 原生看视频 + 听音频,一次调用同时拿到动作和 transcript。"""
    name = "gemini"

    def __init__(self) -> None:
        from google import genai  # lazy import
        from google.genai import types
        key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not key:
            raise SystemExit("缺少 GEMINI_API_KEY")
        self.genai, self.types = genai, types
        self.client = genai.Client(api_key=key)
        # 默认用 Google 报错里推荐的型号;想换别的就设 GEMINI_MODEL 环境变量
        self.model = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
        print(f"[gemini] model: {self.model}", file=sys.stderr)

    def analyze(self, url: str, video: Path | None, prompt: str) -> dict:
        t = self.types
        uploaded = None
        try:
            if video is None:  # YouTube: 直接传链接
                media = t.Part(file_data=t.FileData(file_uri=url))
            else:
                uploaded = self.client.files.upload(file=str(video))
                while uploaded.state and uploaded.state.name == "PROCESSING":
                    time.sleep(2)
                    uploaded = self.client.files.get(name=uploaded.name)
                if uploaded.state and uploaded.state.name == "FAILED":
                    raise SystemExit("Gemini 处理视频失败")
                media = uploaded
                print("[gemini] 视频已上传", file=sys.stderr)
            from google.genai import errors
            waits = [15, 30, 60, 120]  # 503(太忙)/429(限流)时自动重试,不重新上传
            for attempt in range(len(waits) + 1):
                try:
                    resp = self.client.models.generate_content(
                        model=self.model,
                        contents=[media, prompt],
                        config=t.GenerateContentConfig(response_mime_type="application/json", temperature=0),
                    )
                    if resp.text:
                        return parse_json(resp.text)
                    # 空回答:打印原因(例如 MAX_TOKENS、SAFETY),当作临时问题重试
                    cand = (resp.candidates or [None])[0]
                    reason = getattr(cand, "finish_reason", None) or getattr(resp, "prompt_feedback", None)
                    if attempt == len(waits):
                        raise RuntimeError(f"Gemini 返回了空回答(原因: {reason})")
                    print(f"[gemini] 空回答(原因: {reason}),{waits[attempt]} 秒后重试 "
                          f"({attempt + 1}/{len(waits)})...", file=sys.stderr)
                    time.sleep(waits[attempt])
                except errors.APIError as e:
                    code = getattr(e, "code", None)
                    if code not in (429, 500, 503) or attempt == len(waits):
                        raise
                    print(f"[gemini] 服务器忙 ({code}),{waits[attempt]} 秒后重试 "
                          f"({attempt + 1}/{len(waits)})...", file=sys.stderr)
                    time.sleep(waits[attempt])
        finally:
            if uploaded is not None:  # 分析完马上删除上传到 Gemini 的视频
                try:
                    self.client.files.delete(name=uploaded.name)
                    print("[gemini] 已删除上传的视频", file=sys.stderr)
                except Exception as e:  # noqa: BLE001
                    print(f"[gemini] 删除上传视频失败(约 48 小时后会自动删除): {e}", file=sys.stderr)


def shrink_video(video: Path, max_mb: float = 30) -> Path:
    """把视频压小再用 base64 发送(360p、单声道)。已经够小就原样返回。"""
    if video.stat().st_size <= max_mb * 1024 * 1024:
        return video
    small = video.with_name("small.mp4")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(video),
         "-vf", "scale=-2:360", "-c:v", "libx264", "-preset", "veryfast", "-crf", "32",
         "-c:a", "aac", "-ac", "1", "-b:a", "48k", str(small)],
        check=True,
    )
    print(f"[video] 压缩到 {small.stat().st_size // 1024} KB 再发送", file=sys.stderr)
    return small


class OpenAICompatAgent(Agent):
    """OpenAI 兼容接口(豆包 Ark、Meta Model API 都是这种):视频以 base64 data URL 发送。"""
    name = "openai-compat"
    base_url_env = ""
    default_base_url = ""
    key_env = ""
    model_env = ""
    default_model = ""

    def __init__(self) -> None:
        import httpx  # google-genai 已经带了 httpx
        self.httpx = httpx
        self.key = os.environ.get(self.key_env)
        if not self.key:
            raise SystemExit(f"缺少 {self.key_env}")
        self.model = os.environ.get(self.model_env) or self.default_model
        if not self.model:
            raise SystemExit(f"缺少 {self.model_env}(模型名或 endpoint id)")
        self.base_url = os.environ.get(self.base_url_env) or self.default_base_url
        print(f"[{self.name}] model: {self.model}", file=sys.stderr)

    def analyze(self, url: str, video: Path | None, prompt: str) -> dict:
        if video is None:
            raise SystemExit(f"{self.name} 需要下载好的视频文件")
        small = shrink_video(video)
        b64 = base64.b64encode(small.read_bytes()).decode("ascii")
        body = {
            "model": self.model,
            "messages": [{"role": "user", "content": [
                {"type": "video_url", "video_url": {"url": f"data:video/mp4;base64,{b64}"}},
                {"type": "text", "text": prompt},
            ]}],
            "temperature": 0,
        }
        waits = [15, 30, 60]
        for attempt in range(len(waits) + 1):
            r = self.httpx.post(f"{self.base_url}/chat/completions", json=body, timeout=600,
                                headers={"Authorization": f"Bearer {self.key}"})
            if r.status_code in (429, 500, 503) and attempt < len(waits):
                print(f"[{self.name}] 服务器忙 ({r.status_code}),{waits[attempt]} 秒后重试...", file=sys.stderr)
                time.sleep(waits[attempt])
                continue
            if r.status_code >= 400:
                raise RuntimeError(f"{self.name} API 错误 {r.status_code}: {r.text[:300]}")
            content = r.json()["choices"][0]["message"]["content"]
            if isinstance(content, list):  # 有的接口把内容拆成多段
                content = "".join(c.get("text", "") for c in content if isinstance(c, dict))
            return parse_json(content)
        raise RuntimeError(f"{self.name} 多次重试仍失败")


class DoubaoAgent(OpenAICompatAgent):
    """豆包(火山引擎 Ark):抖音、中文口播。需要 ARK_API_KEY,ARK_MODEL 填开通的视频理解模型名或 endpoint id。"""
    name = "doubao"
    base_url_env = "ARK_BASE_URL"
    default_base_url = "https://ark.cn-beijing.volces.com/api/v3"
    key_env = "ARK_API_KEY"
    model_env = "ARK_MODEL"


class MuseAgent(OpenAICompatAgent):
    """Meta Model API 的 Muse Spark:Instagram。需要 MODEL_API_KEY。
    注意:Meta 文档没写明这个接口是否接受视频;如果不接受,会自动退回 Gemini。"""
    name = "muse"
    base_url_env = "MUSE_BASE_URL"
    default_base_url = "https://api.meta.ai/v1"
    key_env = "MODEL_API_KEY"
    model_env = "MUSE_MODEL"
    default_model = "muse-spark-1.3"


AGENTS = {"gemini": GeminiAgent, "doubao": DoubaoAgent, "muse": MuseAgent}


def parse_or_fail(data: dict) -> dict:
    if not isinstance(data, dict) or not isinstance(data.get("exercises"), list):
        raise RuntimeError("返回的不是预期的 JSON 结构")
    return data


def parse_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    return json.loads(text)


# ------------------------------------------------------- 导入码 (WKIM1) ----

def fnv1a(s: str) -> str:
    """和 app 备份码同一个校验算法(src/engine/backup.ts)。"""
    h = 0x811C9DC5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def encode_import(obj: dict) -> str:
    """WKIM1:<base64 长度>:<deflate-raw JSON 的 base64>:<base64 的 FNV-1a>,格式和 WKBK2 备份码一样。"""
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    comp = zlib.compressobj(9, zlib.DEFLATED, -15)
    packed = comp.compress(raw) + comp.flush()
    b64 = base64.b64encode(packed).decode("ascii")
    return f"WKIM1:{len(b64)}:{b64}:{fnv1a(b64)}"


def thumbnail_data_url(frame: Path, width: int = 360) -> str | None:
    """把截图缩成小图(约 15KB),返回 data URL,打包进导入码。"""
    tmp = frame.with_suffix(".thumb.jpg")
    r = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(frame),
         "-vf", f"scale={width}:-2:out_range=full,format=yuvj420p", "-strict", "unofficial",
         "-q:v", "6", str(tmp)],
        check=False,
    )
    if r.returncode != 0 or not tmp.exists():
        return None
    data = base64.b64encode(tmp.read_bytes()).decode("ascii")
    tmp.unlink(missing_ok=True)
    return "data:image/jpeg;base64," + data


IMPORT_LOAD_KIND = {"cable": "cable", "dumbbell": "dumbbell", "kettlebell": "dumbbell", "barbell": "barbell",
                    "machine": "machine", "band": "band", "vest": "vest", "bodyweight": "bodyweight"}


def to_import_payload(data: dict, out: Path, frames: dict[str, str], url: str, platform: str) -> dict:
    """app 的"从视频导入"读的格式(见 WorkoutApp 仓库 ticket 28)。"""
    exs = []
    for ex in data.get("exercises", []):
        eid = slug(ex["name"])
        measure = "time" if ex.get("measure") == "time" else "reps"
        lo, hi = ex.get("reps_min"), ex.get("reps_max")
        frame = frames.get(eid)
        exs.append({
            "key": eid,
            "name": ex["name"],
            "nameZh": ex.get("name_zh"),
            "loadKind": IMPORT_LOAD_KIND.get(str(ex.get("equipment", "")).lower(), "bodyweight"),
            "measure": measure,
            "sets": ex.get("sets"),
            "min": lo,
            "max": hi if hi is not None else lo,
            "restSec": ex.get("rest_sec"),
            "muscles": {"primary": ex.get("primary_muscles") or [], "secondary": ex.get("secondary_muscles") or []},
            "cues": ex.get("cues") or [],
            "mistakes": ex.get("common_mistakes") or [],
            "needsReview": ex.get("sets") is None or lo is None,
            "tStart": ex.get("t_start"),
            "image": thumbnail_data_url(out / frame) if frame else None,
        })
    return {
        "app": "video2routine",
        "version": 1,
        "source": {"url": url, "platform": platform, "title": data.get("title")},
        "routine": {"name": data.get("title") or "Imported routine", "warmup": data.get("warmup") or []},
        "exercises": exs,
    }


# ---------------------------------------------------- 转成 workout app 格式 --

LOAD_KIND = {"cable": "cable", "dumbbell": "dumbbell", "barbell": "barbell",
             "machine": "machine", "band": "band", "vest": "vest", "bodyweight": "bodyweight"}


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "exercise"


def to_app_schema(data: dict, frames: dict[str, str]) -> dict:
    """输出 app 里 exercises / routines 的数据结构(与 state.exercises、state.routines 对齐)。"""
    exercises, ids = {}, []
    for ex in data.get("exercises", []):
        eid = slug(ex["name"])
        measure = ex.get("measure", "reps")
        role = "hold" if measure == "time" else "compound"
        exercises[eid] = {
            "id": eid,
            "name": ex["name"],
            "nameZh": ex.get("name_zh"),
            "loadKind": LOAD_KIND.get(ex.get("equipment", "bodyweight"), "bodyweight"),
            "measure": measure,
            "min": ex.get("reps_min") or 8,
            "max": ex.get("reps_max") or ex.get("reps_min") or 12,
            "sets": ex.get("sets") or 3,
            "role": role,
            "startLoad": 0,
            "restSec": ex.get("rest_sec") or {"hold": 45, "compound": 90}[role],
            "muscles": {"primary": ex.get("primary_muscles", []),
                        "secondary": ex.get("secondary_muscles", [])},
            "cues": ex.get("cues", []),
            "mistakes": ex.get("common_mistakes", []),
            "transcript": ex.get("transcript"),
            "loadNote": ex.get("load_note"),
            "frame": frames.get(eid),
            "source": {"t_start": ex.get("t_start"), "t_end": ex.get("t_end")},
            # 视频没说组数/次数时用了默认值,导入前要确认
            "needsReview": ex.get("sets") is None or ex.get("reps_min") is None,
        }
        ids.append(eid)
    routine = {
        "id": slug(data.get("title", "imported")),
        "name": data.get("title", "Imported routine"),
        "blocks": [{"exerciseIds": [i]} for i in ids],
        "warmup": data.get("warmup", []),
    }
    return {"routine": routine, "exercises": exercises, "notes": data.get("overall_notes")}


# ------------------------------------------------------------------- main --

def main() -> None:
    ap = argparse.ArgumentParser(description="视频链接 -> 训练 routine")
    ap.add_argument("url")
    ap.add_argument("--agent", choices=AGENTS, help="强制指定 agent(默认按平台路由)")
    ap.add_argument("--out", default="./out")
    ap.add_argument("--keep-video", action="store_true")
    ap.add_argument("--model", help="指定 Gemini 型号,例如 gemini-3.5-flash")
    ap.add_argument("--fresh", action="store_true", help="不沿用这个视频上次的动作名字(上次的名字不好时用)")
    args = ap.parse_args()

    platform = detect_platform(args.url)
    agent_name = args.agent or DEFAULT_AGENT[platform]
    if agent_name != "gemini" and not has_key(agent_name):
        print(f"[router] {platform} -> {agent_name},但没有设置 {AGENT_KEYS[agent_name][0]},改用 gemini", file=sys.stderr)
        agent_name = "gemini"
    print(f"[router] {platform} -> {agent_name}", file=sys.stderr)
    if args.model:
        os.environ["GEMINI_MODEL"] = args.model
    agent = AGENTS[agent_name]()

    out = Path(args.out) / video_key(args.url, platform)  # 每个视频单独一个文件夹
    out.mkdir(parents=True, exist_ok=True)
    print(f"[out] {out}", file=sys.stderr)
    known = load_known_names()
    prev: list = []
    if not args.fresh and (out / "raw_analysis.json").exists():
        try:
            old = json.loads((out / "raw_analysis.json").read_text(encoding="utf-8"))
            prev = [e for e in old.get("exercises", []) if isinstance(e, dict) and e.get("name")]
        except ValueError:
            prev = []
        if prev:
            print(f"[names] 沿用这个视频上次的 {len(prev)} 个动作名字(不想沿用加 --fresh)", file=sys.stderr)
    with tempfile.TemporaryDirectory() as td:  # 视频下载到临时文件夹,跑完自动删除
        workdir = Path(td)
        video = download_video(args.url, workdir)
        # 有视频文件就上传文件,保证 Gemini 的时间轴和截图用的是同一个视频;
        # 只有下载失败的 YouTube 才退回直接传链接
        use_link = video is None and platform == "youtube" and agent_name == "gemini"
        duration = video_duration(video) if video else None
        if video:
            dur_txt = f"{duration:.0f} 秒" if duration else "未知"
            print(f"[video] {video.name} ({video.stat().st_size // 1024} KB, 时长 {dur_txt})", file=sys.stderr)
        elif use_link:
            print("[video] 没有视频文件:继续让 Gemini 直接看 YouTube 链接,但这次不会有截图", file=sys.stderr)
        else:
            raise SystemExit("视频下载失败,无法分析(抖音/Instagram 可能需要 YTDLP_COOKIES)")

        prompt = PROMPT.replace("{duration_mmss}", mmss(duration) if duration else "未知") + naming_rules(known, prev)
        print(f"[{agent_name}] 分析中,可能需要一两分钟...", file=sys.stderr)
        try:
            data = parse_or_fail(agent.analyze(args.url, None if use_link else video, prompt))
        except (Exception, SystemExit) as e:  # noqa: BLE001
            if agent_name == "gemini":
                raise
            print(f"[router] {agent_name} 失败({e}),退回 gemini", file=sys.stderr)
            agent_name = "gemini"
            data = parse_or_fail(GeminiAgent().analyze(args.url, video, prompt))
        data["analyzed_by"] = agent_name
        normalize_timestamps(data, duration)
        keep_previous_names(data, prev)
        drop_unstated_sets(data)

        # 分析成功后才清掉这个视频上次的截图(动作改名会留下旧文件);分析失败时旧截图保留
        old = sorted((out / "frames").glob("*.jpg"))
        for f in old:
            f.unlink(missing_ok=True)
        if old:
            print(f"[frames] 清理了上次的 {len(old)} 张截图", file=sys.stderr)

        frames: dict[str, str] = {}
        for ex in data.get("exercises", []):
            eid = slug(ex["name"])
            t = ex.get("t_best_frame")
            reason = None
            if not video:
                reason = "没有视频文件"
            elif t is None:
                reason = "Gemini 说没有清楚的示范画面"
            elif duration and float(t) > duration:
                reason = f"时间戳 {t}s 超出视频长度 {duration:.0f}s(Gemini 定位错误)"
            elif grab_frame(video, float(t), out / "frames" / f"{eid}.jpg"):
                frames[eid] = f"frames/{eid}.jpg"
            else:
                reason = "ffmpeg 截图失败"
            status = f"截图 @ {mmss(float(t))}" if eid in frames else f"无截图: {reason}"
            sr = f"{ex.get('sets')}x{ex.get('reps_min')}-{ex.get('reps_max')}" if ex.get("sets") else "组数未说明"
            print(f"  - {ex['name']}: {sr} | {status}", file=sys.stderr)
        if video and args.keep_video:
            video.replace(out / video.name)

    (out / "raw_analysis.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    result = to_app_schema(data, frames)
    (out / "routine.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    code = encode_import(to_import_payload(data, out, frames, args.url, platform))
    (out / "import.txt").write_text(code, encoding="ascii")
    save_known_names(known, data)
    print(f"[done] {len(result['exercises'])} 个动作, {len(frames)} 张截图 -> {out}", file=sys.stderr)
    print(f"[import] 导入码 {len(code) // 1024} KB -> {out / 'import.txt'}"
          "(在电脑浏览器打开 Workout App → Routines → Import from video,粘贴)", file=sys.stderr)

if __name__ == "__main__":
    main()
