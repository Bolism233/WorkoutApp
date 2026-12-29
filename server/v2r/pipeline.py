"""下载 -> 分析 -> 修正 -> 截图。外部依赖(下载、ffmpeg、模型)全部由调用方传入,结果文件由调用方写。"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from . import media
from .agents import Agent, GeminiAgent
from .core import (Log, _stderr, build_prompt, drop_unstated_sets, keep_previous_names, mmss,
                   normalize_timestamps, parse_or_fail, slug)


@dataclass
class Analysis:
    data: dict  # 模型结果,已修正时间戳/名字/组数,带 analyzed_by
    frames: dict[str, Path]  # 动作 key -> frames_dir 里的原尺寸截图
    duration: float | None
    used_link: bool  # True = 直接让模型看 YouTube 链接(没有截图)
    video: Path | None  # workdir 里下载好的文件


class DownloadFailed(Exception):
    """没下载到视频,又不能退回给模型看链接。"""


def run_analysis(url: str, platform: str, *, agent: Agent, agent_name: str, workdir: Path, frames_dir: Path,
                 known: dict, prev: list,
                 download: Callable = media.download_video, probe: Callable = media.video_duration,
                 grab: Callable = media.grab_frame, fallback: Callable[[], Agent] | None = None,
                 log: Log = _stderr) -> Analysis:
    video = download(url, workdir)
    # 有视频文件就上传文件,保证 Gemini 的时间轴和截图用的是同一个视频;
    # 只有下载失败的 YouTube 才退回直接传链接
    use_link = video is None and platform == "youtube" and agent_name == "gemini"
    duration = probe(video) if video else None
    if video:
        dur_txt = f"{duration:.0f} 秒" if duration else "未知"
        log(f"[video] {video.name} ({video.stat().st_size // 1024} KB, 时长 {dur_txt})")
    elif use_link:
        log("[video] 没有视频文件:继续让 Gemini 直接看 YouTube 链接,但这次不会有截图")
    else:
        raise DownloadFailed(url)

    prompt = build_prompt(duration, known, prev)
    log(f"[{agent_name}] 分析中,可能需要一两分钟...")
    try:
        data = parse_or_fail(agent.analyze(url, None if use_link else video, prompt))
    except (Exception, SystemExit) as e:  # noqa: BLE001
        if agent_name == "gemini":
            raise
        log(f"[router] {agent_name} 失败({e}),退回 gemini")
        agent_name = "gemini"
        data = parse_or_fail((fallback or GeminiAgent)().analyze(url, video, prompt))
    data["analyzed_by"] = agent_name
    normalize_timestamps(data, duration, log=log)
    keep_previous_names(data, prev, log=log)
    drop_unstated_sets(data, log=log)

    # 分析成功后才清掉这个视频上次的截图(动作改名会留下旧文件);分析失败时旧截图保留
    old = sorted(frames_dir.glob("*.jpg"))
    for f in old:
        f.unlink(missing_ok=True)
    if old:
        log(f"[frames] 清理了上次的 {len(old)} 张截图")

    frames: dict[str, Path] = {}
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
        elif grab(video, float(t), frames_dir / f"{eid}.jpg"):
            frames[eid] = frames_dir / f"{eid}.jpg"
        else:
            reason = "ffmpeg 截图失败"
        status = f"截图 @ {mmss(float(t))}" if eid in frames else f"无截图: {reason}"
        sr = f"{ex.get('sets')}x{ex.get('reps_min')}-{ex.get('reps_max')}" if ex.get("sets") else "组数未说明"
        log(f"  - {ex['name']}: {sr} | {status}")
    return Analysis(data=data, frames=frames, duration=duration, used_link=use_link, video=video)
