"""跑一次分析:python -m v2r.job <id>(本机由服务器另起进程,以后是 Cloud Run job)。"""
from __future__ import annotations

import math
import os
import sys
import tempfile
import traceback
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from . import media
from .agents import AGENTS, Agent
from .core import merge_known_names, to_import_payload
from .pipeline import DownloadFailed, run_analysis
from .service import Clock, image_key, raw_key, record_key, stamp, utc_now
from .storage import Storage, storage_from_env

MAX_SECONDS = 20 * 60
NAMES_KEY = "names.json"


class TooLong(Exception):
    def __init__(self, minutes: int) -> None:
        super().__init__(minutes)
        self.minutes = minutes


@dataclass
class Deps:
    """外部依赖,测试时换成假的。"""
    make_agent: Callable[[str], Agent] = lambda name: AGENTS[name]()
    download: Callable = media.download_video
    probe: Callable = media.video_duration
    grab: Callable = media.grab_frame
    thumbnail: Callable = media.thumbnail_jpeg
    resolve_share: Callable[[str], str] = media.resolve_instagram_share


def _log(msg: str) -> None:
    for name in ("GEMINI_API_KEY", "GOOGLE_API_KEY", "V2R_SECRET"):
        if os.environ.get(name):
            msg = msg.replace(os.environ[name], "***")
    print(msg, file=sys.stderr)


def _known_names(storage: Storage) -> dict:
    data = storage.read_json(NAMES_KEY)
    return data if isinstance(data, dict) else {}


def _analyse(record: dict, storage: Storage, deps: Deps) -> dict:
    """返回成功时要写进记录的字段。"""
    platform = record["platform"]

    def download(url: str, workdir: Path):
        if platform == "youtube":  # 云服务器下不了 YouTube,直接让 Gemini 看链接
            return None
        if platform == "instagram" and "/share/" in url:
            # 云服务器上 yt-dlp 跟着 share 链接会被带到登录页;先自己找出真正的 reel 链接
            url = deps.resolve_share(url)
            _log(f"[download] share link -> {url}")
        try:
            video = deps.download(url, workdir)
        except Exception as e:
            raise DownloadFailed(url) from e
        if video:  # 在调用模型之前检查长度
            seconds = deps.probe(video)
            if seconds and seconds > MAX_SECONDS:
                raise TooLong(math.ceil(seconds / 60))
        return video

    prev: list = []
    if record.get("previousId"):
        old = storage.read_json(raw_key(record["previousId"])) or {}
        prev = [e for e in old.get("exercises", []) if isinstance(e, dict) and e.get("name")]

    # YouTube 的各种写法(shorts、youtu.be)统一成 watch?v= 再交给 Gemini
    url = "https://www." + record["key"] if record["key"].startswith("youtube.com/watch?v=") else record["url"]
    with tempfile.TemporaryDirectory() as td:
        analysis = run_analysis(
            url, platform, agent=deps.make_agent("gemini"), agent_name="gemini", workdir=Path(td),
            frames_dir=Path(td) / "frames", known=_known_names(storage), prev=prev, download=download,
            probe=deps.probe, grab=deps.grab, log=_log)
        data = analysis.data
        result = to_import_payload(data, {}, record["url"], platform)
        for ex in result["exercises"]:
            del ex["image"]  # 截图单独用 get_image 取
        if not result["exercises"]:
            return {"status": "failed", "error": {"code": "no_exercises"}}

        saved = 0
        for key, frame in analysis.frames.items():
            jpeg = deps.thumbnail(frame)
            if jpeg:
                storage.write(image_key(record["id"], key), jpeg, "image/jpeg")
                saved += 1

    storage.write_json(raw_key(record["id"]), data)
    # 分析要几分钟,名字表重新读一次再并进去
    storage.write_json(NAMES_KEY, merge_known_names(_known_names(storage), data))
    return {"status": "done", "title": data.get("title"), "hasScreenshots": saved > 0, "result": result}


def run_job(analysis_id: str, storage: Storage, clock: Clock, deps: Deps | None = None) -> None:
    deps = deps or Deps()
    record = storage.read_json(record_key(analysis_id))
    if record is None or record["status"] in ("done", "failed"):
        _log(f"[job] nothing to do for {analysis_id}")
        return
    record["status"] = "running"
    storage.write_json(record_key(analysis_id), record)
    try:
        outcome = _analyse(record, storage, deps)
    except TooLong as e:
        outcome = {"status": "failed", "error": {"code": "too_long", "minutes": e.minutes}}
    except DownloadFailed:
        outcome = {"status": "failed", "error": {"code": "download_failed"}}
    except (Exception, SystemExit):  # noqa: BLE001  GeminiAgent 缺 key 时抛 SystemExit
        _log(traceback.format_exc())
        outcome = {"status": "failed", "error": {"code": "analysis_failed"}}
    record.update(outcome, finishedAt=stamp(clock()))
    storage.write_json(record_key(analysis_id), record)
    _log(f"[job] {analysis_id}: {record['status']}")


def main(argv: list[str] | None = None) -> None:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        raise SystemExit("usage: python -m v2r.job <id>")
    run_job(args[0], storage_from_env(), utc_now)


if __name__ == "__main__":
    main()
