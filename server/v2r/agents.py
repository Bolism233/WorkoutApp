"""看视频的几个模型接口。google-genai / httpx 用到时才 import。"""
from __future__ import annotations

import base64
import json
import os
import re
import sys
import time
from pathlib import Path

from .media import shrink_video


# 平台 -> 默认 agent:抖音交给豆包,其余 Gemini。
# Instagram 原本交给 Meta Muse,但 Muse 开发者接口要付费(2026-12-29 测试返回 402 billing_not_configured),
# 网页版 Muse 没法自动调用,所以改回 Gemini。想试 Muse 用 --agent muse。
# 对应的 key 没设置、或者那个 agent 出错时,自动退回 Gemini。
DEFAULT_AGENT = {"youtube": "gemini", "douyin": "doubao", "instagram": "gemini", "tiktok": "gemini"}
AGENT_KEYS = {"gemini": ("GEMINI_API_KEY", "GOOGLE_API_KEY"), "doubao": ("ARK_API_KEY",), "muse": ("MODEL_API_KEY",)}


def has_key(agent_name: str) -> bool:
    return any(os.environ.get(k) for k in AGENT_KEYS.get(agent_name, ()))


# --------------------------------------------------------------- agents ---

def parse_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    return json.loads(text)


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
