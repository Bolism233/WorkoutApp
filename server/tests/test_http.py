from __future__ import annotations

import json

import pytest

pytest.importorskip("mcp")

from starlette.testclient import TestClient  # noqa: E402

from server_helpers import Env  # noqa: E402
from v2r.serve import create_app  # noqa: E402

SECRET = "made-up-secret"
HEADERS = {"Accept": "application/json, text/event-stream", "Authorization": f"Bearer {SECRET}"}


def rpc(client, method, params=None, headers=HEADERS):
    return client.post("/mcp", headers=headers,
                       json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})


INIT = {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "test", "version": "1"}}


@pytest.fixture
def env(tmp_path):
    return Env(tmp_path)


@pytest.fixture
def client(env):
    with TestClient(create_app(env.service, SECRET)) as c:
        yield c


@pytest.mark.parametrize("auth", [None, "Bearer wrong", "wrong", f"Bearer {SECRET}x", f"Basic {SECRET}"])
def test_wrong_secret_is_401(client, auth):
    headers = {"Accept": HEADERS["Accept"]}
    if auth is not None:
        headers["Authorization"] = auth
    assert rpc(client, "initialize", INIT, headers).status_code == 401
    assert client.get("/", headers=headers).status_code == 401


def test_mcp_exchange(client, env):
    init = rpc(client, "initialize", INIT)
    assert init.status_code == 200
    assert init.json()["result"]["serverInfo"]["name"] == "Video import"

    tools = rpc(client, "tools/list").json()["result"]["tools"]
    assert sorted(t["name"] for t in tools) == ["get_image", "get_import", "list_imports", "start_import"]

    def call(name, **arguments):
        result = rpc(client, "tools/call", {"name": name, "arguments": arguments}).json()["result"]
        assert not result.get("isError")
        answer = json.loads(result["content"][0]["text"])
        assert result["structuredContent"] == answer
        return answer

    assert call("start_import", url="https://v.douyin.com/abc/") == {"error": {"code": "douyin_unsupported"}}
    assert call("list_imports") == {"imports": []}
    started = call("start_import", url="https://www.instagram.com/reel/MadeUp123/")
    assert env.launched == [started["id"]]
    assert call("get_import", id=started["id"])["status"] == "queued"
    assert call("get_image", id=started["id"], key="none") == {"error": {"code": "not_found"}}


def test_no_secret_no_app(env):
    with pytest.raises(ValueError):
        create_app(env.service, "")


@pytest.mark.parametrize("name, value", [
    ("Authorization", f"Bearer {SECRET}"), ("Authorization", f"bearer {SECRET}"), ("Authorization", SECRET),
    ("X-API-Key", SECRET), ("X-Auth-Token", f"Bearer {SECRET}"),
])
def test_secret_forms_claude_ai_can_send(client, name, value):
    headers = {"Accept": "application/json, text/event-stream", name: value}
    assert rpc(client, "initialize", INIT, headers).status_code == 200
