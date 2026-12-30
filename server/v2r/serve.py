"""MCP 服务器(Streamable HTTP,路径 /mcp):python -m v2r.serve。需要 Python 3.10+ 和 requirements-server.txt。
每个请求都必须带 Authorization: Bearer <V2R_SECRET>。"""
from __future__ import annotations

import hmac
import os
import sys
from typing import Any

import uvicorn
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings

from .launch import launcher_from_env
from .service import Service, utc_now
from .storage import storage_from_env


# claude.ai 的连接器设置能用这几个请求头发送密钥
KEY_HEADERS = (b"authorization", b"x-api-key", b"x-auth-token")


def _key_from(value: bytes) -> bytes:
    """"Bearer <密钥>"(Bearer 不分大小写)或直接是密钥,两种都认。"""
    value = value.strip()
    if value[:7].lower() == b"bearer ":
        value = value[7:].strip()
    return value


class BearerAuth:
    """没带对密钥的请求一律 401。"""

    def __init__(self, app, secret: str) -> None:
        self.app = app
        self.expected = secret.encode("utf-8")

    def _allowed(self, headers) -> bool:
        given = [v for k, v in headers if k in KEY_HEADERS]
        return any(hmac.compare_digest(_key_from(v), self.expected) for v in given)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "lifespan":
            headers = scope.get("headers", [])
            if not self._allowed(headers):
                # 只记录形状(哪个请求头、有没有 Bearer、多长),不记录密钥本身
                shape = [(k.decode(), v[:7].lower() == b"bearer ", len(_key_from(v)))
                         for k, v in headers if k in KEY_HEADERS]
                print(f"[auth] refused {scope.get('method')} {scope.get('path')}: {shape or 'no key header'}",
                      file=sys.stderr, flush=True)
                await send({"type": "http.response.start", "status": 401,
                            "headers": [(b"www-authenticate", b"Bearer"), (b"content-length", b"0")]})
                await send({"type": "http.response.body", "body": b""})
                return
        await self.app(scope, receive, send)


def create_app(service: Service, secret: str):
    """ASGI 应用。"""
    if not secret:
        raise ValueError("a secret is required")
    mcp = FastMCP(
        "Video import", stateless_http=True, json_response=True, streamable_http_path="/mcp",
        # 保护靠密钥;Cloud Run 的主机名事先不知道,所以关掉 SDK 的 Host 检查
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False))

    @mcp.tool()
    def start_import(url: str, again: bool = False) -> dict[str, Any]:
        """Analyse a workout video link (YouTube or TikTok; Instagram only where the server allows it,
        otherwise refused with instagram_unsupported: use the PC script). Returns at once with an id;
        the analysis runs in the background (a few minutes): poll get_import. The same link within
        7 days is reused unless again is true."""
        return service.start_import(url, again)

    @mcp.tool()
    def get_import(id: str) -> dict[str, Any]:
        """One analysis: its status (queued, running, done, failed) and, when done, the result."""
        return service.get_import(id)

    @mcp.tool()
    def list_imports() -> dict[str, Any]:
        """The analyses of the last 7 days, newest first, without results."""
        return service.list_imports()

    @mcp.tool()
    def get_image(id: str, key: str) -> dict[str, Any]:
        """The screenshot of one exercise (by its key in the result) as a JPEG data URL."""
        return service.get_image(id, key)

    app = mcp.streamable_http_app()
    app.add_middleware(BearerAuth, secret=secret)
    return app


def main() -> None:
    secret = os.environ.get("V2R_SECRET", "").strip()
    if not secret:
        raise SystemExit("V2R_SECRET is not set; the server won't start without it")
    # V2R_REFUSE:逗号分隔,要马上拒绝的平台(云上设为 instagram:Instagram 不让谷歌的机器下载)
    refuse = tuple(p.strip() for p in os.environ.get("V2R_REFUSE", "").split(",") if p.strip())
    service = Service(storage_from_env(), utc_now, launcher_from_env(), refuse)
    uvicorn.run(create_app(service, secret), host="0.0.0.0", port=int(os.environ.get("PORT") or 8080))


if __name__ == "__main__":
    main()
