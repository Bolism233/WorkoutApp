from __future__ import annotations

import base64
from datetime import timedelta

import pytest

from server_helpers import INSTAGRAM, Env, FakeAgent, fake_download

YT = "https://youtu.be/MadeUp12345"


@pytest.fixture
def env(tmp_path):
    return Env(tmp_path)


def test_done(env):
    env.service.start_import(INSTAGRAM)
    seen = []

    class Watching(FakeAgent):
        def analyze(self, url, video, prompt):
            seen.append(env.service.get_import(env.launched[-1])["status"])
            env.clock.advance(timedelta(minutes=2))
            return super().analyze(url, video, prompt)

    got = env.run(Watching())
    assert seen == ["running"]
    assert got["status"] == "done" and got["error"] is None
    assert got["title"] == "Made-up routine" and got["hasScreenshots"] is True
    assert got["finishedAt"] == "2026-12-29T12:02:00.000Z"
    result = got["result"]
    assert result["app"] == "video2routine" and result["version"] == 1
    assert result["source"] == {"url": INSTAGRAM, "platform": "instagram", "title": "Made-up routine"}
    assert [e["key"] for e in result["exercises"]] == ["dead-bug", "side-plank"]
    assert all("image" not in e for e in result["exercises"])
    image = env.service.get_image(got["id"], "dead-bug")["image"]
    assert image.startswith("data:image/jpeg;base64,") and len(image) < 200_000
    assert base64.b64decode(image.split(",")[1]) == b"\xff\xd8tiny\xff\xd9"


def test_sets_rule(env):
    env.service.start_import(INSTAGRAM)
    answer = {"title": "t", "exercises": [{"name": "Dead bug", "sets": 1, "reps_min": 8}]}
    ex = env.run(FakeAgent(answer=answer))["result"]["exercises"][0]
    assert ex["sets"] is None and ex["needsReview"] is True


def test_youtube_goes_as_a_link_without_screenshots(env):
    env.service.start_import(YT)
    agent = FakeAgent()

    def never(*_args):
        raise AssertionError("YouTube is not downloaded")

    got = env.run(agent, download=never, grab=never)
    assert agent.calls[0][:2] == ("https://www.youtube.com/watch?v=MadeUp12345", None)
    assert got["status"] == "done" and got["hasScreenshots"] is False
    assert env.service.get_image(got["id"], "dead-bug") == {"error": {"code": "not_found"}}


def test_no_screenshot_saved(env):
    env.service.start_import(INSTAGRAM)
    got = env.run(thumbnail=lambda _f: None)
    assert got["status"] == "done" and got["hasScreenshots"] is False


def raising(error):
    def fail(*_args):
        raise error
    return fail


@pytest.mark.parametrize("download", [lambda url, workdir: None, raising(OSError("no yt-dlp"))])
def test_download_failed(env, download):
    env.service.start_import(INSTAGRAM)
    agent = FakeAgent()
    got = env.run(agent, download=download)
    assert got["status"] == "failed" and got["error"] == {"code": "download_failed"}
    assert got["finishedAt"] and "result" not in got
    assert agent.calls == []


def test_too_long(env):
    env.service.start_import(INSTAGRAM)
    agent = FakeAgent()
    got = env.run(agent, probe=lambda _v: 20 * 60 + 1)
    assert got["error"] == {"code": "too_long", "minutes": 21}
    assert agent.calls == []


def test_exactly_twenty_minutes_is_fine(env):
    env.service.start_import(INSTAGRAM)
    assert env.run(probe=lambda _v: 1200.0)["status"] == "done"


@pytest.mark.parametrize("agent", [
    FakeAgent(error=RuntimeError("busy")),
    FakeAgent(error=SystemExit("no key")),
    FakeAgent(answer={"nonsense": 1}),
    FakeAgent(answer={"exercises": [{"sets": 1}]}),
])
def test_analysis_failed(env, agent):
    env.service.start_import(INSTAGRAM)
    got = env.run(agent)
    assert got["status"] == "failed" and got["error"] == {"code": "analysis_failed"}


@pytest.mark.parametrize("deps", [
    {"make_agent": raising(SystemExit("no key"))},
    {"grab": raising(OSError("no ffmpeg"))},
])
def test_unexpected_errors_never_stay_running(env, deps):
    env.service.start_import(INSTAGRAM)
    assert env.run(**deps)["error"] == {"code": "analysis_failed"}


def test_no_exercises(env):
    env.service.start_import(INSTAGRAM)
    got = env.run(FakeAgent(answer={"exercises": []}))
    assert got["status"] == "failed" and got["error"] == {"code": "no_exercises"}


def test_finished_job_is_not_run_again(env):
    env.service.start_import(INSTAGRAM)
    env.run()
    agent = FakeAgent()
    env.run(agent, download=fake_download)
    assert agent.calls == []


def test_names_are_merged(env):
    env.storage.write_json("names.json", {"Glute bridge": "bridge zh"})
    env.service.start_import(INSTAGRAM)
    agent = FakeAgent()
    env.run(agent)
    assert "Glute bridge" in agent.calls[0][2]
    assert env.storage.read_json("names.json") == {
        "Glute bridge": "bridge zh", "Dead bug": "Dead bug zh", "Side plank": "Side plank zh"}


def test_again_locks_the_previous_names(env):
    first = env.service.start_import(INSTAGRAM)["id"]
    env.run(FakeAgent(("Dead bug", "Side plank")))
    env.clock.advance(timedelta(minutes=1))
    env.service.start_import(INSTAGRAM, again=True)
    agent = FakeAgent(("Lying march", "Side bridge"))
    got = env.run(agent)
    assert got["id"] != first
    assert "00:00-00:10 Dead bug" in agent.calls[0][2]
    assert [e["name"] for e in got["result"]["exercises"]] == ["Dead bug", "Side plank"]


def test_youtube_shorts_reach_gemini_as_a_watch_link(env):
    env.service.start_import("https://youtube.com/shorts/MadeUp12345?si=x")
    agent = FakeAgent()
    env.run(agent=agent)
    assert agent.calls[0][0] == "https://www.youtube.com/watch?v=MadeUp12345"


def test_instagram_share_link_is_resolved_before_download(env):
    env.service.start_import("https://www.instagram.com/share/MadeUpShare")
    seen = []

    def download(url, workdir):
        seen.append(url)
        return fake_download(url, workdir)

    got = env.run(download=download, resolve_share=lambda url: "https://www.instagram.com/reel/MadeUp9/")
    assert seen == ["https://www.instagram.com/reel/MadeUp9/"]
    assert got["status"] == "done" and got["url"] == "https://www.instagram.com/share/MadeUpShare"
