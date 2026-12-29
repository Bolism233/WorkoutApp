# 02: Analysis server running locally

**What to build:** The server side of the spec, running on one machine with a local folder as storage: an MCP server over Streamable HTTP with the four tools (`start_import`, `get_import`, `list_imports`, `get_image`), and the job entry point that runs one analysis. Starting an analysis returns within seconds; the analysis itself runs as a separate process (locally) or Cloud Run job (later). Every rule in the spec's "MCP tools" and "Server rules" sections works: link checks and refusals, reuse of the same link within 7 days and `again`, 20 a day, 20-minute limit, YouTube through the link with no screenshots, error codes, screenshots fetched one at a time, the server's own name list, and the secret header.

**Blocked by:** 01 (Move the video2routine script into the repository)

**Status:** done

- [x] The four tools return exactly the shapes in the spec; `get_import`'s result holds no images; `get_image` returns a JPEG data URL under 200 000 characters
- [x] Storage is behind one interface with a local-folder implementation; a Cloud Storage implementation exists but is only exercised in ticket 03
- [x] Status goes queued → running → done or failed, with the spec's error codes (`too_long` carries the minutes)
- [x] Same link within 7 days is reused (normalised as the spec says), `again: true` runs it again with the previous names locked, reused analyses don't count toward the daily 20
- [x] Douyin and unknown links are refused before any analysis is created
- [x] A request without the right `Authorization: Bearer` secret gets 401
- [x] pytest drives the tools and the job with local storage, a fake downloader, a fake Gemini and a fixed clock, covering every rule above
- [x] The server runs locally from one documented command, and a real local run on the Instagram test link (real Gemini) finishes with four exercises and four screenshots

## Implementation details (settled 2026-12-29)

Choices the spec leaves open, made before handing over. They don't change any agreed decision.

**Files** (all under `server/`):
- `v2r/core.py` gains `normalize_link(url) -> str` (the spec's "Same link" rules; pure).
- `v2r/media.py` gains `thumbnail_jpeg(frame, width=360) -> bytes | None`; `thumbnail_data_url` is rebuilt on it (CLI unchanged).
- `v2r/storage.py`: one small interface, `read(key) -> bytes | None`, `write(key, data, content_type)`, `list(prefix) -> list[str]`, plus `read_json`/`write_json` helpers. `LocalStorage(root)` (a folder) and `GcsStorage(bucket)` (imports `google.cloud.storage` only when built; not tested until ticket 03). `storage_from_env()` reads `V2R_STORAGE`: `gs://<bucket>` or a folder path, default `server/data` (ignored by git).
- `v2r/service.py`: the four tools as plain methods on `Service(storage, clock, launch)`. `clock()` returns a timezone-aware UTC `datetime`; `launch(id)` starts the job. No MCP imports.
- `v2r/job.py`: `run_job(id, storage, clock, deps)` runs one analysis; `python -m v2r.job <id>` is the job's command line (storage from the environment).
- `v2r/launch.py`: `local_launcher` starts `python -m v2r.job <id>` as a separate background process with the same Python. The Cloud Run launcher comes in ticket 03.
- `v2r/serve.py`: the MCP layer, `python -m v2r.serve`. Official `mcp` Python SDK (FastMCP), Streamable HTTP at `/mcp`, stateless, JSON responses, served by uvicorn on `PORT` (default 8080), host `0.0.0.0`. The SDK's host check is switched off: the secret is the protection, and Cloud Run's host name isn't known in advance. A Starlette middleware refuses every request whose `Authorization` header isn't exactly `Bearer <V2R_SECRET>` (constant-time compare) with 401. The server won't start without `V2R_SECRET`.
- `requirements-server.txt`: `-r requirements.txt`, `mcp`, `uvicorn`, `google-cloud-storage`. `mcp` needs Python 3.10+, so only `serve.py` needs it; everything else stays 3.9-compatible and is tested on 3.9 too. `requirements-dev.txt` adds `mcp` and `httpx` with `; python_version >= "3.10"`, and the HTTP test skips without `mcp`.

**Storage keys:** `analyses/<id>.json` (the record), `raw/<id>.json` (the model's fixed-up answer, for the previous-name lock; never returned), `images/<id>/<exercise key>.jpg` (360 px JPEG), `daily/<YYYY-MM-DD>.json` (`{"count": n}`, UTC day), `names.json` (the server's name list).

**Record:** `{id, url, key, platform, status, title, startedAt, finishedAt, error, hasScreenshots, previousId, result}`. Times are ISO 8601 UTC strings ending in `Z`. `id` is 16 random hex characters. `error` is null or `{"code": "...", "minutes": n}` (`minutes` only for `too_long`, rounded up). `hasScreenshots` starts as `platform != "youtube"` and becomes "at least one screenshot saved" when done. `result` is the import payload of `to_import_payload` with every exercise's `image` key removed.

**Tool answers:** every tool returns a JSON object. A refusal comes back as an ordinary answer `{"error": {"code": ...}}` (not an MCP error), so the app reads it the same way as a success. `list_imports` returns `{"imports": [...]}` (an object, as MCP requires). Ids and image keys are checked against `[0-9a-f]{16}` and `[a-z0-9-]+` before touching storage; anything else is `not_found`. An analysis older than 7 days counts as gone (`not_found`, not listed, not reused) whatever storage still holds.

**Reuse and "again":** the newest analysis of the same normalised link within 7 days is returned with `reused: true`, whatever its status. With `again: true` a new analysis is made with `previousId` set, unless the newest one is still `queued` or `running`, which is returned as it is (no double runs). Reused answers don't count toward the daily 20. If starting the job fails, the analysis is marked failed with `analysis_failed`.

**The job:** marks `running`; YouTube skips the download and goes to Gemini as a link; other links download, then the length is checked before Gemini (over 20 minutes: `too_long`). No video and not YouTube: `download_failed`. Model error, bad answer or missing key: `analysis_failed`. Zero exercises: `no_exercises`. The previous-name lock uses `raw/<previousId>.json`; the name list is read from and merged back into `names.json`. Gemini only, no fallback agent. Any unexpected error still ends as `failed` with `analysis_failed`, so nothing stays `running`. An analysis still `queued` or `running` 35 minutes after it started (the job was killed or never started; the job's limit is 30 minutes) is marked `failed` with `analysis_failed` the next time it's read, so "Analyse again" works. YouTube links reach Gemini as `https://www.youtube.com/watch?v=<id>` whatever form was pasted (shorts, youtu.be).

**Local run (documented in `server/CLAUDE.md`):** on the PC with the Miniconda Python 3.12 on S: in a virtual environment at `server/.venv` (ignored by git), `pip install --no-cache-dir -r requirements-server.txt`, then `python -m v2r.serve` from `server/` with `V2R_SECRET` set.

## Notes (2026-12-29)

- Built by a subagent, reviewed; tests pass on Python 3.12 (73) and 3.9 (66, the HTTP test skipped: `mcp` needs 3.10+). `mcp` is pinned to `>=1.10,<2`. Links not starting with `http://` or `https://` are refused as `unsupported_link`. Surrounding spaces in `V2R_SECRET` are trimmed.
- For ticket 03: the daily count and the same-link check are safe only within one server process, so the Cloud Run service must run with at most one instance.
- Known limits, accepted: "Analyse again" locks names only from the run just before (if that one failed, only the name list keeps names steady); a downloaded video whose length can't be read goes ahead.
- Real local run 2026-12-29 on the PC (venv `server\.venv` with the Miniconda Python 3.12, `python -m v2r.serve` on port 8765 with a throwaway secret, an MCP client calling the tools): `start_import` on `https://www.instagram.com/share/GKdMvECTQ` answered `queued` at once; the job ran as its own process and was `done` after about 40 s with 4 exercises (Isometric hold, Knee raises, Glute bridge hold, Leg raises), sets null, 4 screenshots of 32 000–36 000 characters each from `get_image`, no `image` in the result; `list_imports` showed it; the same link again came back `reused: true`. The 73 tests also pass on the PC.
- The server named one move "Glute bridge hold" where the PC script says "Glute bridge": its name list started empty and isn't shared with the PC's `names.json` (as the spec says). Importing both would make two exercises; accepted for now.
