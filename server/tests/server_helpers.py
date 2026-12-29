"""服务器测试用的假时钟、假启动器、假下载/模型/ffmpeg。"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

from v2r.agents import Agent
from v2r.job import Deps, run_job
from v2r.service import Service
from v2r.storage import LocalStorage

INSTAGRAM = "https://www.instagram.com/reel/MadeUp123/"


class Clock:
    def __init__(self):
        self.now = datetime(2026, 12, 29, 12, 0, tzinfo=timezone.utc)

    def __call__(self):
        return self.now

    def advance(self, delta: timedelta):
        self.now += delta


def exercise(name, start, **extra):
    return {"name": name, "name_zh": name + " zh", "measure": "reps", "sets": 3, "sets_source": "3 rounds",
            "reps_min": 8, "reps_max": 10, "equipment": "bodyweight", "t_start": f"00:{start:02d}",
            "t_end": f"00:{start + 10:02d}", "t_best_frame": f"00:{start + 5:02d}", **extra}


class FakeAgent(Agent):
    name = "gemini"

    def __init__(self, names=("Dead bug", "Side plank"), error=None, answer=None):
        self.names, self.error, self.answer = names, error, answer
        self.calls = []  # (url, video, prompt)

    def analyze(self, url, video, prompt):
        self.calls.append((url, video, prompt))
        if self.error:
            raise self.error
        if self.answer is not None:
            return self.answer
        return {"title": "Made-up routine", "warmup": ["March x 20"],
                "exercises": [exercise(n, 15 * i) for i, n in enumerate(self.names)]}


def fake_download(url, workdir: Path):
    video = workdir / "video.mp4"
    video.write_bytes(b"not really a video")
    return video


def fake_grab(video, t, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(b"frame")
    return True


class Env:
    def __init__(self, tmp_path):
        self.clock = Clock()
        self.storage = LocalStorage(tmp_path / "data")
        self.launched = []
        self.service = Service(self.storage, self.clock, self.launched.append)

    def run(self, agent=None, **deps):
        """跑最后一个启动的任务。"""
        agent = agent or FakeAgent()
        fakes = {"make_agent": lambda _name: agent, "download": fake_download, "probe": lambda _v: 40.0,
                 "grab": fake_grab, "thumbnail": lambda _f: b"\xff\xd8tiny\xff\xd9",
                 "resolve_share": lambda url: url}
        fakes.update(deps)
        run_job(self.launched[-1], self.storage, self.clock, Deps(**fakes))
        return self.service.get_import(self.launched[-1])

    def record(self, analysis_id):
        return self.storage.read_json(f"analyses/{analysis_id}.json")
