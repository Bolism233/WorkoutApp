from __future__ import annotations

from datetime import timedelta

import pytest

from server_helpers import INSTAGRAM, Env

YT = "https://www.youtube.com/watch?v=MadeUp12345"


@pytest.fixture
def env(tmp_path):
    return Env(tmp_path)


@pytest.mark.parametrize("url, code", [
    ("https://v.douyin.com/abc/", "douyin_unsupported"),
    ("https://www.iesdouyin.com/share/video/1", "douyin_unsupported"),
    ("https://example.com/v", "unsupported_link"),
    ("https://notinstagram.com/reel/x", "unsupported_link"),
    ("ftp://instagram.com/reel/x", "unsupported_link"),
    ("instagram", "unsupported_link"),
    ("", "unsupported_link"),
    ("http://[", "unsupported_link"),
])
def test_refused_links_create_nothing(env, url, code):
    assert env.service.start_import(url) == {"error": {"code": code}}
    assert env.storage.list("") == []
    assert env.launched == []


def test_start_answers_queued_and_launches(env):
    answer = env.service.start_import(INSTAGRAM)
    assert answer == {"id": env.launched[0], "status": "queued", "reused": False}
    got = env.service.get_import(answer["id"])
    assert got == {"id": answer["id"], "url": INSTAGRAM, "platform": "instagram", "status": "queued",
                   "title": None, "startedAt": "2026-12-29T12:00:00.000Z", "finishedAt": None, "error": None,
                   "hasScreenshots": True}


def test_youtube_forms_are_the_same_link(env):
    first = env.service.start_import(YT)
    for url in ("https://youtu.be/MadeUp12345?si=abc", "https://m.youtube.com/shorts/MadeUp12345/",
                "http://youtube.com/watch?feature=share&v=MadeUp12345#t=3"):
        assert env.service.start_import(url) == {"id": first["id"], "status": "queued", "reused": True}
    assert len(env.launched) == 1


def test_reused_for_seven_days(env):
    first = env.service.start_import(INSTAGRAM)
    env.clock.advance(timedelta(days=7))
    assert env.service.start_import(INSTAGRAM)["id"] == first["id"]
    env.clock.advance(timedelta(seconds=1))
    assert env.service.get_import(first["id"]) == {"error": {"code": "not_found"}}
    assert env.service.list_imports() == {"imports": []}
    second = env.service.start_import(INSTAGRAM)
    assert second["reused"] is False and second["id"] != first["id"]


def test_failed_analysis_is_reused_until_again(env):
    first = env.service.start_import(INSTAGRAM)["id"]
    env.run(download=lambda url, workdir: None)
    env.clock.advance(timedelta(minutes=1))
    assert env.service.start_import(INSTAGRAM) == {"id": first, "status": "failed", "reused": True}
    second = env.service.start_import(INSTAGRAM, again=True)
    assert second["reused"] is False and second["id"] != first
    assert env.record(second["id"])["previousId"] == first


@pytest.mark.parametrize("status", ["queued", "running"])
def test_again_never_runs_twice_at_once(env, status):
    first = env.service.start_import(INSTAGRAM)["id"]
    record = env.record(first)
    record["status"] = status
    env.storage.write_json(f"analyses/{first}.json", record)
    assert env.service.start_import(INSTAGRAM, again=True) == {"id": first, "status": status, "reused": True}
    assert env.launched == [first]


def test_daily_limit(env):
    urls = [f"https://www.instagram.com/reel/n{i}/" for i in range(21)]
    for url in urls[:20]:
        assert env.service.start_import(url)["reused"] is False
        assert env.service.start_import(url)["reused"] is True  # doesn't count
    assert env.service.start_import(urls[20]) == {"error": {"code": "daily_limit"}}
    assert len(env.launched) == 20
    assert len(env.service.list_imports()["imports"]) == 20
    env.clock.advance(timedelta(hours=11, minutes=59))  # 23:59 UTC
    assert env.service.start_import(urls[20]) == {"error": {"code": "daily_limit"}}
    env.clock.advance(timedelta(minutes=2))
    assert env.service.start_import(urls[20])["status"] == "queued"


def test_launcher_failure(env):
    def broken(_id):
        raise OSError("no")

    env.service.launch = broken
    answer = env.service.start_import(INSTAGRAM)
    assert answer["status"] == "failed"
    assert env.service.get_import(answer["id"])["error"] == {"code": "analysis_failed"}


def test_list_newest_first_without_results(env):
    a = env.service.start_import(INSTAGRAM)["id"]
    env.run()
    env.clock.advance(timedelta(minutes=5))
    b = env.service.start_import(YT)["id"]
    imports = env.service.list_imports()["imports"]
    assert [i["id"] for i in imports] == [b, a]
    assert all("result" not in i for i in imports)
    assert set(imports[0]) == {"id", "url", "platform", "status", "title", "startedAt", "finishedAt", "error",
                               "hasScreenshots"}


def test_not_found(env):
    a = env.service.start_import(INSTAGRAM)["id"]
    env.run()
    missing = {"error": {"code": "not_found"}}
    for bad in ("", "../names", "0" * 16, a.upper() + "x"):
        assert env.service.get_import(bad) == missing
        assert env.service.get_image(bad, "dead-bug") == missing
    for key in ("", "../x", "Dead bug", "nope", "a" * 500):
        assert env.service.get_image(a, key) == missing
    assert "image" in env.service.get_image(a, "dead-bug")
    env.clock.advance(timedelta(days=8))
    assert env.service.get_image(a, "dead-bug") == missing


def test_stuck_analysis_counts_as_failed_and_can_run_again(env):
    first = env.service.start_import(INSTAGRAM)
    env.clock.advance(timedelta(minutes=34))
    assert env.service.get_import(first["id"])["status"] == "queued"
    env.clock.advance(timedelta(minutes=2))
    got = env.service.get_import(first["id"])
    assert got["status"] == "failed" and got["error"] == {"code": "analysis_failed"}
    assert env.service.list_imports()["imports"][0]["status"] == "failed"
    again = env.service.start_import(INSTAGRAM, again=True)
    assert again["reused"] is False and again["id"] != first["id"]


def test_platforms_can_be_refused_at_once(tmp_path):
    from server_helpers import Clock
    from v2r.service import Service
    from v2r.storage import LocalStorage
    launched = []
    service = Service(LocalStorage(tmp_path / "d"), Clock(), launched.append, refuse=("instagram",))
    assert service.start_import(INSTAGRAM) == {"error": {"code": "instagram_unsupported"}}
    assert service.start_import("https://v.douyin.com/abc/") == {"error": {"code": "douyin_unsupported"}}
    assert service.start_import("https://youtu.be/MadeUp12345")["status"] == "queued"
    assert len(launched) == 1
