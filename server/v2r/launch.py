"""启动分析任务。本机:另起一个后台进程;云上:启动一次 Cloud Run job(V2R_LAUNCHER=cloudrun)。"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path
from typing import Callable

SERVER_DIR = Path(__file__).resolve().parent.parent
RUN_TIMEOUT = 30  # 秒:调用 Cloud Run Admin API


def local_launcher(analysis_id: str) -> None:
    env = dict(os.environ)
    # 不改当前目录(V2R_STORAGE 可能是相对路径),用 PYTHONPATH 让子进程找到 v2r
    env["PYTHONPATH"] = os.pathsep.join(p for p in (str(SERVER_DIR), env.get("PYTHONPATH")) if p)
    subprocess.Popen([sys.executable, "-m", "v2r.job", analysis_id], env=env,
                     stdin=subprocess.DEVNULL, stdout=2)  # yt-dlp 的输出也进 stderr


def _google_session():
    """带服务账号身份的 HTTP 会话。google-auth 只在云上需要,所以这里才导入。"""
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    return AuthorizedSession(credentials)


def cloudrun_launcher(job: str, session=None) -> Callable[[str], None]:
    """job:projects/<project>/locations/<region>/jobs/<name>。session 给测试用。"""
    url = f"https://run.googleapis.com/v2/{job}:run"

    def launch(analysis_id: str) -> None:
        nonlocal session
        if session is None:
            session = _google_session()  # 第一次用时创建,之后重复使用
        body = {"overrides": {"containerOverrides": [{"args": ["-m", "v2r.job", analysis_id]}]}}
        response = session.post(url, json=body, timeout=RUN_TIMEOUT)
        if not 200 <= response.status_code < 300:
            raise RuntimeError(f"Cloud Run did not start the job: HTTP {response.status_code}")

    return launch


def launcher_from_env() -> Callable[[str], None]:
    """V2R_LAUNCHER:不设或 local 是本机进程;cloudrun 需要 V2R_JOB。"""
    kind = os.environ.get("V2R_LAUNCHER", "").strip()
    if kind in ("", "local"):
        return local_launcher
    if kind == "cloudrun":
        job = os.environ.get("V2R_JOB", "").strip()
        if not job:
            raise SystemExit("V2R_JOB is not set (projects/<project>/locations/<region>/jobs/<name>)")
        return cloudrun_launcher(job)
    raise SystemExit(f"V2R_LAUNCHER must be local or cloudrun, not {kind!r}")
