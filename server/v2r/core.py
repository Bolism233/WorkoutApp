"""纯逻辑:链接/时间戳/提示词/命名/组数/导入码/app 格式。
不调子进程、不联网、不写文件;消息只通过 log 输出(默认打到 stderr)。PC 命令行和以后的服务器共用。"""
from __future__ import annotations

import base64
import json
import re
import sys
import zlib
from typing import Callable
from urllib.parse import parse_qs, urlparse

Log = Callable[[str], None]


def _stderr(msg: str) -> None:
    print(msg, file=sys.stderr)


class UnsupportedLink(ValueError):
    """不认识的链接;args[0] 是原链接。"""


# ---------------------------------------------------------------- 路由 ----

PLATFORMS = {
    "youtube": ("youtube.com", "youtu.be"),
    "douyin": ("douyin.com", "iesdouyin.com"),
    "instagram": ("instagram.com",),
    "tiktok": ("tiktok.com",),
}


def detect_platform(url: str) -> str:
    host = (urlparse(url).hostname or "").lower()
    for name, domains in PLATFORMS.items():
        if any(host == d or host.endswith("." + d) for d in domains):
            return name
    raise UnsupportedLink(url)


def normalize_link(url: str) -> str:
    """服务器用来判断"是不是同一个链接":主机名小写并去掉 www./m.,去掉协议、参数(YouTube 的 v 除外)、
    片段和末尾斜杠;youtu.be/<id>、shorts/<id>、watch?v=<id> 归成同一个。"""
    u = urlparse(url.strip())
    host = (u.hostname or "").lower()
    for prefix in ("www.", "m."):
        if host.startswith(prefix):
            host = host[len(prefix):]
            break
    path = u.path.rstrip("/")
    parts = [p for p in path.split("/") if p]
    if host in ("youtube.com", "youtu.be"):
        vid = (parse_qs(u.query).get("v") or [""])[0]
        if host == "youtu.be" and parts:
            vid = parts[0]
        elif len(parts) >= 2 and parts[0] == "shorts":
            vid = parts[1]
        if vid:
            return f"youtube.com/watch?v={vid}"
    return host + path


def instagram_post_from_redirect(location: str) -> str | None:
    """Instagram 的 /share/ 链接会跳转:正常跳到 /reel/<id>/,云服务器上常跳到登录页,
    但登录页的 next 参数里还是那个 reel。返回 reel/帖子的干净链接,认不出就返回 None。"""
    u = urlparse(location)
    host = (u.hostname or "www.instagram.com").lower()
    if host != "instagram.com" and not host.endswith(".instagram.com"):
        return None
    if u.path.startswith("/accounts/login"):
        nxt = (parse_qs(u.query).get("next") or [""])[0]
        return instagram_post_from_redirect(nxt) if nxt and nxt != location else None
    m = re.match(r"^/(reel|reels|p|tv)/([\w-]+)", u.path)
    return f"https://www.instagram.com/{m.group(1)}/{m.group(2)}/" if m else None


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


def normalize_timestamps(data: dict, duration: float | None, log: Log = _stderr) -> None:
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
    log(f"[fix] Gemini 时间戳最晚到 {latest:.0f}s,超出视频长度 {duration:.0f}s,"
        f"按比例 x{factor:.2f} 缩放")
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


def merge_known_names(known: dict, data: dict) -> dict:
    """把这次的动作名字(英文 -> 中文)并进名字表,不分大小写不重复。改的是传入的 dict,并返回它。"""
    lower = {n.lower() for n in known}
    for ex in data.get("exercises", []):
        name = ex.get("name")
        if name and name.lower() not in lower:
            known[name] = ex.get("name_zh")
            lower.add(name.lower())
    return known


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


def build_prompt(duration: float | None, known: dict, prev: list) -> str:
    """发给模型的完整提示词:PROMPT(填上视频总长)+ 命名规则。"""
    return PROMPT.replace("{duration_mmss}", mmss(duration) if duration else "未知") + naming_rules(known, prev)


def drop_unstated_sets(data: dict, log: Log = _stderr) -> None:
    """视频没说组数时,模型有时留空、有时填 1:拿不出原话(sets_source)就一律清空,导入时 app 会提醒确认。"""
    for ex in data.get("exercises", []):
        src = ex.get("sets_source")
        if ex.get("sets") is not None and not (isinstance(src, str) and src.strip()):
            log(f"[sets] {ex.get('name')}: 视频没说组数,{ex['sets']} 组改为未说明")
            ex["sets"] = None


def keep_previous_names(data: dict, prev: list, log: Log = _stderr) -> None:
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
            log(f"[names] {ex['name']} -> {old['name']}(沿用上次的名字)")
        ex["name"], ex["name_zh"] = old["name"], old.get("name_zh") or ex.get("name_zh")


def parse_or_fail(data: dict) -> dict:
    if not isinstance(data, dict) or not isinstance(data.get("exercises"), list):
        raise RuntimeError("返回的不是预期的 JSON 结构")
    return data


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


IMPORT_LOAD_KIND = {"cable": "cable", "dumbbell": "dumbbell", "kettlebell": "dumbbell", "barbell": "barbell",
                    "machine": "machine", "band": "band", "vest": "vest", "bodyweight": "bodyweight"}


def to_import_payload(data: dict, images: dict[str, str | None], url: str, platform: str) -> dict:
    """app 的"从视频导入"读的格式(见 WorkoutApp 仓库 ticket 28)。
    images: 动作 key -> 缩略图 data URL(没有截图就缺省或 None)。"""
    exs = []
    for ex in data.get("exercises", []):
        eid = slug(ex["name"])
        measure = "time" if ex.get("measure") == "time" else "reps"
        lo, hi = ex.get("reps_min"), ex.get("reps_max")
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
            "image": images.get(eid),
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
