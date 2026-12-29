"""yt-dlp / ffprobe / ffmpeg 的封装。"""
from __future__ import annotations

import base64
import os
import subprocess
import sys
from pathlib import Path


def find_ytdlp() -> str:
    """优先用 YTDLP 环境变量,其次 winget 装的独立版 yt-dlp.exe(自带新版 Python),最后 PATH 里的。"""
    if os.environ.get("YTDLP"):
        return os.environ["YTDLP"]
    local = os.environ.get("LOCALAPPDATA")
    if local:
        links = Path(local) / "Microsoft" / "WinGet" / "Links" / "yt-dlp.exe"
        if links.exists():
            return str(links)
    return "yt-dlp"


def download_video(url: str, workdir: Path) -> Path | None:
    """用 yt-dlp 下载。失败返回 None(YouTube 仍可让 Gemini 直接看链接,只是没有截图)。"""
    out = workdir / "video.%(ext)s"
    ytdlp = find_ytdlp()
    cmd = [ytdlp, "-f", "mp4/best", "--no-playlist", "-o", str(out), url]
    cookies = os.environ.get("YTDLP_COOKIES")  # 抖音/IG 常需要登录 cookie:cookies.txt 文件路径
    browser = os.environ.get("YTDLP_BROWSER")  # 或者直接读浏览器的登录状态,例如 firefox / edge / chrome
    if cookies:
        cmd[1:1] = ["--cookies", cookies]
    elif browser:
        cmd[1:1] = ["--cookies-from-browser", browser]
    print(f"[download] using {ytdlp}", file=sys.stderr)
    r = subprocess.run(cmd, check=False)
    found = sorted(workdir.glob("video.*"))
    if r.returncode != 0 or not found:
        print("[download] 下载失败", file=sys.stderr)
        return None
    return found[0]


def video_duration(video: Path) -> float | None:
    """用 ffprobe 读视频总长(秒)。"""
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(video)],
        capture_output=True, text=True, check=False,
    )
    try:
        return float(r.stdout.strip())
    except ValueError:
        return None


def grab_frame(video: Path, t_sec: float, dest: Path) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    # 新版 ffmpeg 的 JPEG 编码器拒绝 limited-range 视频:先转成 full-range (yuvj420p)
    r = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(t_sec, 0):.2f}",
         "-i", str(video), "-frames:v", "1",
         "-vf", "scale=out_range=full,format=yuvj420p", "-strict", "unofficial",
         "-q:v", "2", str(dest)],
        check=False,
    )
    return r.returncode == 0 and dest.exists() and dest.stat().st_size > 0


def thumbnail_jpeg(frame: Path, width: int = 360) -> bytes | None:
    """把截图缩成小图(约 15KB),返回 JPEG 字节。"""
    tmp = frame.with_suffix(".thumb.jpg")
    r = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(frame),
         "-vf", f"scale={width}:-2:out_range=full,format=yuvj420p", "-strict", "unofficial",
         "-q:v", "6", str(tmp)],
        check=False,
    )
    if r.returncode != 0 or not tmp.exists():
        return None
    data = tmp.read_bytes()
    tmp.unlink(missing_ok=True)
    return data


def jpeg_data_url(data: bytes) -> str:
    return "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")


def thumbnail_data_url(frame: Path, width: int = 360) -> str | None:
    """thumbnail_jpeg 的 data URL 版本,打包进导入码。"""
    data = thumbnail_jpeg(frame, width)
    return None if data is None else jpeg_data_url(data)


def shrink_video(video: Path, max_mb: float = 30) -> Path:
    """把视频压小再用 base64 发送(360p、单声道)。已经够小就原样返回。"""
    if video.stat().st_size <= max_mb * 1024 * 1024:
        return video
    small = video.with_name("small.mp4")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(video),
         "-vf", "scale=-2:360", "-c:v", "libx264", "-preset", "veryfast", "-crf", "32",
         "-c:a", "aac", "-ac", "1", "-b:a", "48k", str(small)],
        check=True,
    )
    print(f"[video] 压缩到 {small.stat().st_size // 1024} KB 再发送", file=sys.stderr)
    return small


def resolve_instagram_share(url: str, hops: int = 5) -> str:
    """把 instagram.com/share/... 换成它跳转到的 /reel/<id>/(不跟到登录页)。认不出就原样返回。"""
    import urllib.error
    import urllib.request
    from urllib.parse import urljoin

    from .core import instagram_post_from_redirect

    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):
            return None

    opener = urllib.request.build_opener(NoRedirect)
    current = url
    for _ in range(hops):
        req = urllib.request.Request(current, headers={"User-Agent": "Mozilla/5.0"})
        try:
            with opener.open(req, timeout=20):
                return url  # 没有跳转
        except urllib.error.HTTPError as e:
            location = e.headers.get("Location")
            if e.code not in (301, 302, 303, 307, 308) or not location:
                return url
        except OSError:
            return url
        current = urljoin(current, location)
        post = instagram_post_from_redirect(current)
        if post:
            return post
    return url
