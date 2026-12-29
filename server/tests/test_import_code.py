from __future__ import annotations

from pathlib import Path

from helpers import decode_import
from v2r.core import encode_import, to_import_payload

# test/script-import-code.test.ts 用 app 的解码器读同一个文件,两边不会跑偏
FIXTURE = Path(__file__).parent / "fixtures" / "tiny_import.txt"

MADE_UP = {
    "title": "Made-up core",
    "warmup": ["March × 20"],
    "exercises": [
        {"name": "Dead bug", "name_zh": "死虫", "measure": "reps", "sets": 3, "reps_min": 8, "reps_max": 10,
         "equipment": "bodyweight", "primary_muscles": ["abs"], "cues": ["Back flat"], "t_start": 1.0},
        {"name": "Side plank", "name_zh": "侧桥", "measure": "time", "sets": None, "reps_min": 30,
         "equipment": "bodyweight", "primary_muscles": ["obliques"], "t_start": 9.0},
    ],
}


def payload() -> dict:
    return to_import_payload(MADE_UP, {}, "https://example.com/made-up", "youtube")


def test_the_code_decodes_like_the_app_does():
    assert decode_import(encode_import(payload())) == payload()


def test_fixture_matches_the_encoder():
    # 比较解码后的内容,不比较压缩后的字节:不同 Python 的 zlib(例如 zlib-ng)压出来的字节可能不同
    assert decode_import(FIXTURE.read_text(encoding="ascii").strip()) == payload()
