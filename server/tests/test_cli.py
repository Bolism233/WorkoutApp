from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from helpers import decode_import
from v2r import cli
from v2r.agents import Agent

URL = "https://www.instagram.com/reel/MadeUp123/"


class FakeAgent(Agent):
    name = "gemini"

    def __init__(self, names):
        self.names = names

    def analyze(self, url, video, prompt):
        assert video is not None and video.exists()
        first, second = self.names
        return {"title": "Made-up routine", "warmup": [], "exercises": [
            {"name": first, "name_zh": first + " zh", "measure": "reps", "sets": 3, "sets_source": "3 rounds",
             "reps_min": 8, "reps_max": 10, "equipment": "bodyweight",
             "t_start": "00:00", "t_end": "00:02", "t_best_frame": "00:01"},
            {"name": second, "name_zh": second + " zh", "measure": "time", "sets": 1,
             "reps_min": 30, "reps_max": 30, "equipment": "bodyweight",
             "t_start": "00:03", "t_end": "00:05", "t_best_frame": "00:04"},
        ]}


@pytest.mark.skipif(shutil.which("ffmpeg") is None or shutil.which("ffprobe") is None,
                    reason="needs ffmpeg and ffprobe")
def test_full_run_and_rerun(tmp_path):
    clip = tmp_path / "clip.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=10",
                    "-t", "6", "-pix_fmt", "yuv420p", str(clip)], check=True)

    def download(url: str, workdir: Path):
        return Path(shutil.copy(clip, workdir / "video.mp4"))

    names_file = tmp_path / "names.json"

    def run(names, *extra):
        deps = cli.Deps(make_agent=lambda _name: FakeAgent(names), download=download, names_file=names_file)
        cli.main([URL, "--out", str(tmp_path), *extra], deps)

    run(("Dead bug", "Side plank"))
    out = tmp_path / "instagram-MadeUp123"
    raw = json.loads((out / "raw_analysis.json").read_text(encoding="utf-8"))
    assert raw["analyzed_by"] == "gemini"
    assert [e["sets"] for e in raw["exercises"]] == [3, None]
    assert (out / "routine.json").exists()
    assert not (out / "video.mp4").exists()
    frames = ["dead-bug.jpg", "side-plank.jpg"]
    assert sorted(f.name for f in (out / "frames").iterdir()) == frames
    exercises = decode_import((out / "import.txt").read_text(encoding="ascii"))["exercises"]
    assert len(exercises) == 2
    for e in exercises:
        assert e["image"].startswith("data:image/jpeg;base64,")
        assert len(e["image"]) < 200_000
    assert set(json.loads(names_file.read_text(encoding="utf-8"))) == {"Dead bug", "Side plank"}

    (out / "frames" / "stale.jpg").write_bytes(b"old")
    run(("Lying march", "Side bridge"), "--keep-video")
    raw = json.loads((out / "raw_analysis.json").read_text(encoding="utf-8"))
    assert [e["name"] for e in raw["exercises"]] == ["Dead bug", "Side plank"]
    assert sorted(f.name for f in (out / "frames").iterdir()) == frames
    assert (out / "video.mp4").exists()


def test_unknown_link_message(tmp_path):
    with pytest.raises(SystemExit) as e:
        cli.main(["https://example.com/v", "--out", str(tmp_path)])
    assert str(e.value) == "不认识的链接: https://example.com/v"


def test_importing_does_not_load_gemini():
    server = Path(__file__).resolve().parents[1]
    code = ("import sys; import v2r.core, v2r.pipeline, v2r.cli; "
            "sys.exit('google.genai' in sys.modules)")
    subprocess.run([sys.executable, "-c", code], cwd=server, check=True)
