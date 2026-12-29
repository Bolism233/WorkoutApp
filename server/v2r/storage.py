"""服务器的存储:一个小接口,本地文件夹(本机运行和测试)和 Cloud Storage 两种实现。
key 是用 / 分隔的相对路径,例如 analyses/<id>.json。"""
from __future__ import annotations

import json
import os
import tempfile
import time
from pathlib import Path

# server/data:本机运行时的默认数据文件夹(不进 git)
DEFAULT_DIR = Path(__file__).resolve().parent.parent / "data"


class Storage:
    def read(self, key: str) -> bytes | None:
        """没有这个 key 返回 None。"""
        raise NotImplementedError

    def write(self, key: str, data: bytes, content_type: str) -> None:
        raise NotImplementedError

    def list(self, prefix: str) -> list[str]:
        raise NotImplementedError

    def read_json(self, key: str):
        data = self.read(key)
        return None if data is None else json.loads(data.decode("utf-8"))

    def write_json(self, key: str, obj) -> None:
        self.write(key, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json")


class LocalStorage(Storage):
    def __init__(self, root) -> None:
        self.root = Path(root)

    def read(self, key: str) -> bytes | None:
        try:
            return (self.root / key).read_bytes()
        except FileNotFoundError:
            return None

    def write(self, key: str, data: bytes, content_type: str) -> None:
        path = self.root / key
        path.parent.mkdir(parents=True, exist_ok=True)
        # 先写临时文件再换名:服务器和分析进程同时读写时,不会读到半个文件
        fd, tmp = tempfile.mkstemp(dir=str(path.parent), suffix=".tmp")
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        for attempt in range(20):
            try:
                os.replace(tmp, path)
                return
            except PermissionError:  # Windows:目标文件正被另一个进程读着
                if attempt == 19:
                    os.unlink(tmp)
                    raise
                time.sleep(0.05)

    def list(self, prefix: str) -> list[str]:
        keys = (p.relative_to(self.root).as_posix() for p in self.root.rglob("*") if p.is_file())
        return sorted(k for k in keys if k.startswith(prefix) and not k.endswith(".tmp"))


class GcsStorage(Storage):
    def __init__(self, bucket: str) -> None:
        from google.cloud import storage  # lazy import
        self.client = storage.Client()
        self.bucket = self.client.bucket(bucket)

    def read(self, key: str) -> bytes | None:
        from google.cloud.exceptions import NotFound
        try:
            return self.bucket.blob(key).download_as_bytes()
        except NotFound:
            return None

    def write(self, key: str, data: bytes, content_type: str) -> None:
        self.bucket.blob(key).upload_from_string(data, content_type=content_type)

    def list(self, prefix: str) -> list[str]:
        return sorted(b.name for b in self.client.list_blobs(self.bucket, prefix=prefix))


def storage_from_env() -> Storage:
    """V2R_STORAGE:gs://<bucket> 或一个文件夹;不设就是 server/data。"""
    where = os.environ.get("V2R_STORAGE", "").strip()
    if where.startswith("gs://"):
        return GcsStorage(where[len("gs://"):].strip("/"))
    return LocalStorage(where or DEFAULT_DIR)
