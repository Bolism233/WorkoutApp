"""连接器的四个工具(start_import / get_import / list_imports / get_image),不依赖 MCP。
拒绝也是普通的返回值:{"error": {"code": ...}},界面文字由 app 决定。"""
from __future__ import annotations

import re
import secrets
import sys
import threading
from datetime import datetime, timedelta, timezone
from typing import Callable
from urllib.parse import urlparse

from .core import UnsupportedLink, detect_platform, normalize_link
from .media import jpeg_data_url
from .storage import Storage

Clock = Callable[[], datetime]  # 带时区的 UTC 时间

KEEP = timedelta(days=7)
DAILY_LIMIT = 20
# 任务最多跑 30 分钟(Cloud Run job 的上限);超过 35 分钟还没结束,说明任务进程没起来或被杀了
STUCK = timedelta(minutes=35)
TIME_FORMAT = "%Y-%m-%dT%H:%M:%S.%fZ"
# app 能看到的字段(result 另外只在 done 时给)
PUBLIC = ("id", "url", "platform", "status", "title", "startedAt", "finishedAt", "error", "hasScreenshots")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def stamp(t: datetime) -> str:
    """固定长度的 ISO 8601(毫秒),按字符串排序就是按时间排序。"""
    return t.astimezone(timezone.utc).strftime(TIME_FORMAT)[:-4] + "Z"


def parse_stamp(s: str) -> datetime:
    return datetime.strptime(s, TIME_FORMAT).replace(tzinfo=timezone.utc)


def record_key(analysis_id: str) -> str:
    return f"analyses/{analysis_id}.json"


def raw_key(analysis_id: str) -> str:
    return f"raw/{analysis_id}.json"


def image_key(analysis_id: str, key: str) -> str:
    return f"images/{analysis_id}/{key}.jpg"


def _refuse(code: str) -> dict:
    return {"error": {"code": code}}


class Service:
    def __init__(self, storage: Storage, clock: Clock, launch: Callable[[str], None],
                 refuse: tuple = ()) -> None:
        """refuse:除抖音外,还要马上拒绝的平台(例如 "instagram",云上下载被封时)。"""
        self.storage, self.clock, self.launch = storage, clock, launch
        self.refuse = {"douyin", *refuse}
        self._lock = threading.Lock()  # 同一个进程里:重复检查和每日计数不能交错

    def _fresh(self, record: dict) -> bool:
        return self.clock() - parse_stamp(record["startedAt"]) <= KEEP

    def _settle(self, record: dict) -> dict:
        """卡住的分析(排队或运行超过 35 分钟)记为失败,这样能"再分析一次"。"""
        if record["status"] in ("queued", "running") and self.clock() - parse_stamp(record["startedAt"]) > STUCK:
            record.update(status="failed", finishedAt=stamp(self.clock()), error={"code": "analysis_failed"})
            self.storage.write_json(record_key(record["id"]), record)
        return record

    def _record(self, analysis_id) -> dict | None:
        if not isinstance(analysis_id, str) or not re.fullmatch(r"[0-9a-f]{16}", analysis_id):
            return None
        record = self.storage.read_json(record_key(analysis_id))
        return self._settle(record) if record and self._fresh(record) else None

    def _recent(self) -> list[dict]:
        """7 天内的分析,最新的在前。"""
        records = (self.storage.read_json(k) for k in self.storage.list("analyses/") if k.endswith(".json"))
        return sorted((self._settle(r) for r in records if r and self._fresh(r)),
                      key=lambda r: (r["startedAt"], r["id"]), reverse=True)

    def start_import(self, url: str, again: bool = False) -> dict:
        url = url.strip()
        try:
            if urlparse(url).scheme.lower() not in ("http", "https"):
                return _refuse("unsupported_link")
            platform = detect_platform(url)
            key = normalize_link(url)
        except (UnsupportedLink, ValueError):
            return _refuse("unsupported_link")
        if platform in self.refuse:
            return _refuse(f"{platform}_unsupported")

        with self._lock:
            old = next((r for r in self._recent() if r["key"] == key), None)
            if old and (not again or old["status"] in ("queued", "running")):
                return {"id": old["id"], "status": old["status"], "reused": True}

            now = self.clock()
            counter = f"daily/{now.astimezone(timezone.utc):%Y-%m-%d}.json"
            count = (self.storage.read_json(counter) or {}).get("count", 0)
            if count >= DAILY_LIMIT:
                return _refuse("daily_limit")
            record = {
                "id": secrets.token_hex(8), "url": url, "key": key, "platform": platform, "status": "queued",
                "title": None, "startedAt": stamp(now), "finishedAt": None, "error": None,
                "hasScreenshots": platform != "youtube", "previousId": old["id"] if old else None, "result": None,
            }
            self.storage.write_json(record_key(record["id"]), record)
            self.storage.write_json(counter, {"count": count + 1})

        try:
            self.launch(record["id"])
        except Exception as e:  # noqa: BLE001
            print(f"[service] could not start the job: {type(e).__name__}: {e}", file=sys.stderr)
            record.update(status="failed", finishedAt=stamp(self.clock()), error={"code": "analysis_failed"})
            self.storage.write_json(record_key(record["id"]), record)
        return {"id": record["id"], "status": record["status"], "reused": False}

    def get_import(self, id: str) -> dict:
        record = self._record(id)
        if record is None:
            return _refuse("not_found")
        answer = {k: record[k] for k in PUBLIC}
        if record["status"] == "done":
            answer["result"] = record["result"]
        return answer

    def list_imports(self) -> dict:
        return {"imports": [{k: r[k] for k in PUBLIC} for r in self._recent()]}

    def get_image(self, id: str, key: str) -> dict:
        if self._record(id) is None or not isinstance(key, str) or not re.fullmatch(r"[a-z0-9-]{1,200}", key):
            return _refuse("not_found")
        data = self.storage.read(image_key(id, key))
        return _refuse("not_found") if data is None else {"image": jpeg_data_url(data)}
