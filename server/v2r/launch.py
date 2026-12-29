"""启动分析任务。本机:另起一个后台进程(Cloud Run 的版本在 ticket 03)。"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent


def local_launcher(analysis_id: str) -> None:
    env = dict(os.environ)
    # 不改当前目录(V2R_STORAGE 可能是相对路径),用 PYTHONPATH 让子进程找到 v2r
    env["PYTHONPATH"] = os.pathsep.join(p for p in (str(SERVER_DIR), env.get("PYTHONPATH")) if p)
    subprocess.Popen([sys.executable, "-m", "v2r.job", analysis_id], env=env,
                     stdin=subprocess.DEVNULL, stdout=2)  # yt-dlp 的输出也进 stderr
