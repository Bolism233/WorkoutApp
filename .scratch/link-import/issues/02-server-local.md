# 02: Analysis server running locally

**What to build:** The server side of the spec, running on one machine with a local folder as storage: an MCP server over Streamable HTTP with the four tools (`start_import`, `get_import`, `list_imports`, `get_image`), and the job entry point that runs one analysis. Starting an analysis returns within seconds; the analysis itself runs as a separate process (locally) or Cloud Run job (later). Every rule in the spec's "MCP tools" and "Server rules" sections works: link checks and refusals, reuse of the same link within 7 days and `again`, 20 a day, 20-minute limit, YouTube through the link with no screenshots, error codes, screenshots fetched one at a time, the server's own name list, and the secret header.

**Blocked by:** 01 (Move the video2routine script into the repository)

**Status:** ready-for-agent

- [ ] The four tools return exactly the shapes in the spec; `get_import`'s result holds no images; `get_image` returns a JPEG data URL under 200 000 characters
- [ ] Storage is behind one interface with a local-folder implementation; a Cloud Storage implementation exists but is only exercised in ticket 03
- [ ] Status goes queued → running → done or failed, with the spec's error codes (`too_long` carries the minutes)
- [ ] Same link within 7 days is reused (normalised as the spec says), `again: true` runs it again with the previous names locked, reused analyses don't count toward the daily 20
- [ ] Douyin and unknown links are refused before any analysis is created
- [ ] A request without the right `Authorization: Bearer` secret gets 401
- [ ] pytest drives the tools and the job with local storage, a fake downloader, a fake Gemini and a fixed clock, covering every rule above
- [ ] The server runs locally from one documented command, and a real local run on the Instagram test link (real Gemini) finishes with four exercises and four screenshots
