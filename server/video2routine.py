#!/usr/bin/env python3
"""video2routine: 视频链接 -> 对应 agent 分析 -> 训练 routine JSON (+ 每个动作的截图)

用法:
    export GEMINI_API_KEY=...
    python video2routine.py "https://www.youtube.com/watch?v=xxxx"
    python video2routine.py "https://v.douyin.com/xxxx/" --out ./out
    python video2routine.py "https://www.instagram.com/reel/xxxx/" --agent gemini

依赖: pip install -r requirements.txt ; 系统需要 ffmpeg
实现在 v2r/ 包里,这个文件只是入口。
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # 从别的目录运行也能找到 v2r

from v2r.cli import main  # noqa: E402

if __name__ == "__main__":
    main()
