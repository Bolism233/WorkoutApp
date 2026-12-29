from __future__ import annotations

import base64
import json
import zlib

from v2r.core import fnv1a


def decode_import(code: str) -> dict:
    """和 app 一样的解法(src/engine/backup.ts 的 decodeImport)。"""
    prefix, length, b64, checksum = code.split(":")
    assert prefix == "WKIM1"
    assert int(length) == len(b64)
    assert checksum == fnv1a(b64)
    inflate = zlib.decompressobj(-15)
    raw = inflate.decompress(base64.b64decode(b64)) + inflate.flush()
    return json.loads(raw.decode("utf-8"))
