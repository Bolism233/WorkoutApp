from __future__ import annotations

import pytest

from v2r import launch

JOB = "projects/p/locations/us-central1/jobs/video-import-job"


class FakeResponse:
    def __init__(self, status_code: int) -> None:
        self.status_code = status_code


class FakeSession:
    def __init__(self, status_code: int = 200) -> None:
        self.status_code, self.calls = status_code, []

    def post(self, url, json=None, timeout=None):
        self.calls.append((url, json, timeout))
        return FakeResponse(self.status_code)


def test_cloudrun_launcher_runs_the_job_with_the_id():
    session = FakeSession()
    launch.cloudrun_launcher(JOB, session=session)("0123456789abcdef")
    [(url, body, timeout)] = session.calls
    assert url == f"https://run.googleapis.com/v2/{JOB}:run"
    assert body == {"overrides": {"containerOverrides": [{"args": ["-m", "v2r.job", "0123456789abcdef"]}]}}
    assert timeout == 30


def test_cloudrun_launcher_raises_on_an_error_answer():
    with pytest.raises(RuntimeError, match="500"):
        launch.cloudrun_launcher(JOB, session=FakeSession(500))("0123456789abcdef")


@pytest.mark.parametrize("kind", [None, "", "local"])
def test_launcher_from_env_is_local_by_default(monkeypatch, kind):
    if kind is None:
        monkeypatch.delenv("V2R_LAUNCHER", raising=False)
    else:
        monkeypatch.setenv("V2R_LAUNCHER", kind)
    assert launch.launcher_from_env() is launch.local_launcher


def test_launcher_from_env_cloudrun_uses_the_job(monkeypatch):
    session = FakeSession()
    monkeypatch.setenv("V2R_LAUNCHER", "cloudrun")
    monkeypatch.setenv("V2R_JOB", JOB)
    monkeypatch.setattr(launch, "_google_session", lambda: session)
    start = launch.launcher_from_env()
    start("a")
    start("b")
    assert [c[0] for c in session.calls] == [f"https://run.googleapis.com/v2/{JOB}:run"] * 2


@pytest.mark.parametrize("env, message", [
    ({"V2R_LAUNCHER": "cloudrun"}, "V2R_JOB"),
    ({"V2R_LAUNCHER": "elsewhere"}, "V2R_LAUNCHER"),
])
def test_launcher_from_env_refuses_bad_settings(monkeypatch, env, message):
    monkeypatch.delenv("V2R_JOB", raising=False)
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    with pytest.raises(SystemExit, match=message):
        launch.launcher_from_env()
