"""PC 命令行:参数解析 + 写结果文件。"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from . import media
from .agents import AGENT_KEYS, AGENTS, DEFAULT_AGENT, Agent, has_key
from .core import (UnsupportedLink, detect_platform, encode_import, merge_known_names, to_app_schema,
                   to_import_payload, video_key)
from .pipeline import DownloadFailed, run_analysis

# server/:结果和名字表放在这里(脚本旁边),不随当前目录变
BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_OUT = BASE_DIR / "out"
# 以前跑出来的名字(英文 -> 中文),每次成功后追加。名字不满意可以直接改这个文件。
NAMES_FILE = BASE_DIR / "names.json"


@dataclass
class Deps:
    """外部依赖,测试时换成假的。"""
    make_agent: Callable[[str], Agent] = lambda name: AGENTS[name]()
    download: Callable = media.download_video
    probe: Callable = media.video_duration
    grab: Callable = media.grab_frame
    thumbnail: Callable = media.thumbnail_data_url
    names_file: Path = NAMES_FILE


def load_known_names(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def save_known_names(path: Path, known: dict, data: dict) -> None:
    merge_known_names(known, data)
    path.write_text(json.dumps(known, ensure_ascii=False, indent=2, sort_keys=True), encoding="utf-8")


def main(argv: list[str] | None = None, deps: Deps | None = None) -> None:
    deps = deps or Deps()
    ap = argparse.ArgumentParser(description="视频链接 -> 训练 routine")
    ap.add_argument("url")
    ap.add_argument("--agent", choices=AGENTS, help="强制指定 agent(默认按平台路由)")
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--keep-video", action="store_true")
    ap.add_argument("--model", help="指定 Gemini 型号,例如 gemini-3.5-flash")
    ap.add_argument("--fresh", action="store_true", help="不沿用这个视频上次的动作名字(上次的名字不好时用)")
    args = ap.parse_args(argv)

    try:
        platform = detect_platform(args.url)
    except UnsupportedLink:
        raise SystemExit(f"不认识的链接: {args.url}")
    agent_name = args.agent or DEFAULT_AGENT[platform]
    if agent_name != "gemini" and not has_key(agent_name):
        print(f"[router] {platform} -> {agent_name},但没有设置 {AGENT_KEYS[agent_name][0]},改用 gemini", file=sys.stderr)
        agent_name = "gemini"
    print(f"[router] {platform} -> {agent_name}", file=sys.stderr)
    if args.model:
        os.environ["GEMINI_MODEL"] = args.model
    agent = deps.make_agent(agent_name)

    out = Path(args.out) / video_key(args.url, platform)  # 每个视频单独一个文件夹
    out.mkdir(parents=True, exist_ok=True)
    print(f"[out] {out}", file=sys.stderr)
    known = load_known_names(deps.names_file)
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
        try:
            analysis = run_analysis(
                args.url, platform, agent=agent, agent_name=agent_name, workdir=Path(td),
                frames_dir=out / "frames", known=known, prev=prev, download=deps.download,
                probe=deps.probe, grab=deps.grab, fallback=lambda: deps.make_agent("gemini"))
        except DownloadFailed:
            raise SystemExit("视频下载失败,无法分析(抖音/Instagram 可能需要 YTDLP_COOKIES)")
        video = analysis.video
        if video and args.keep_video:
            # 临时文件夹(C:)和 out(S:)可能不在同一个盘,直接 replace 会失败
            shutil.move(str(video), str(out / video.name))

    data = analysis.data
    frames = {eid: f"frames/{path.name}" for eid, path in analysis.frames.items()}
    (out / "raw_analysis.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    result = to_app_schema(data, frames)
    (out / "routine.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    images = {eid: deps.thumbnail(path) for eid, path in analysis.frames.items()}
    code = encode_import(to_import_payload(data, images, args.url, platform))
    (out / "import.txt").write_text(code, encoding="ascii")
    save_known_names(deps.names_file, known, data)
    print(f"[done] {len(result['exercises'])} 个动作, {len(frames)} 张截图 -> {out}", file=sys.stderr)
    print(f"[import] 导入码 {len(code) // 1024} KB -> {out / 'import.txt'}"
          "(在电脑浏览器打开 Workout App → Routines → Import from video,粘贴)", file=sys.stderr)
