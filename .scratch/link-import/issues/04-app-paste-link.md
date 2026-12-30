# 04: Paste a link in the app

**What to build:** In New routine → Import from video, the link route from the spec's "App" section: a link box and Analyse button, the list of recent analyses that refreshes itself while one is running, Analyse again, and tapping a ready analysis opens the existing import preview with its screenshots. The link box is greyed out with the spec's message when the connector can't be reached; pasting an import code works as before. The artifact declares the `mcp` capability for the "Video import" connector before the code that uses it is published. Released to the live app under the release rule, with a phone checklist.

**Blocked by:** 03 (Server live on Google Cloud, added as a claude.ai connector)

**Status:** done (waiting on the user's phone check)

- [x] Read the design skills before the UI work
- [x] `previewImport` / `applyImport`, stored data and backups unchanged; `test/video-import.test.ts` passes untouched
- [x] A small pure function turns the server's result plus fetched screenshots into the import data, leaving a failed screenshot out; tested with Vitest
- [x] Analyse answers in seconds with "Analysing…"; Douyin and unknown links show their message; the daily limit and too-long errors show their messages
- [x] Recent analyses: title or link, when started, status; polls every 5 seconds only while something is queued or running and the sheet is open
- [x] Ready → fetches result and screenshots with visible progress → existing preview → Add works as with a pasted code, screenshots reach the how-to sheet
- [x] Failed shows its reason; Analyse again on failed and ready ones
- [x] Greyed-out state when `claude.use("mcp")` is null or the connector or its tools are missing
- [x] Every new string in `t()` with Chinese in `ZH`; error codes translated
- [x] Checked in a headless browser with a fake connector (greyed out, start, polling, ready → preview, failed)
- [x] `npm run check` passes; capability declared, then published; user told it's live with a phone checklist; CLAUDE.md "Start here" updated

## Note (2026-12-30)

- The server can now answer `instagram_unsupported` (Instagram goes through the PC script; spec, "Decision 2026-12-30"). Map it to "Instagram isn't supported here; use the PC script" (translated), like `douyin_unsupported`.

## Implementation details (settled 2026-12-30)

- **Pure step** in `src/engine/videoImport.ts`: `fromServerResult(result: unknown, images: Record<string, string | null>): unknown` copies the server's `result` and sets each exercise's `image` to `images[key]` (null when missing or not a string), leaving every other field as it is; anything that isn't an object with an `exercises` array is returned as is, so `previewImport` reports it as it would a bad code. Tested in `test/video-link.test.ts`.
- **Connector** in `src/ui/connector.ts`: `connectVideoImport()` waits for `window.claude.use("mcp")` (10 s limit), then `listTools("Video import")`; it gives `null` when the namespace is null, the server isn't listed, or any of the four tools is missing. The handle has `start(url, again)`, `get(id)`, `list()`, `image(id, key)`, each `callTool("Video import", tool, input, {cache: false})` returning `result.payload`. A payload `{error: {code, minutes?}}` throws `LinkError(code, minutes)`; a rejected call throws `LinkError` with the runtime's code (`server_not_connected`, `needs_reauth`, `not_in_manifest`, …).
- **Messages** (English in `t()`, Chinese in `ZH`): `unsupported_link` "Paste a YouTube or TikTok link."; `douyin_unsupported` "Douyin isn't supported here; use the PC script."; `instagram_unsupported` "Instagram isn't supported here; use the PC script."; `daily_limit` "That's 20 analyses today. Try again tomorrow."; `too_long` "The video is {minutes} minutes long; the limit is 20. Use the PC script."; `download_failed` "Couldn't download the video."; `analysis_failed` "The analysis failed (Gemini)."; `no_exercises` "No exercises found in the video."; `not_found` "That analysis is gone (they're kept for 7 days)."; `needs_reauth` "Reconnect Video import in claude.ai Settings → Connectors."; `server_not_connected` / `not_in_manifest` / no connector: the greyed-out "Open the app in Claude and add the Video import connector."; anything else "Couldn't reach Video import ({code}). Try again."
- **Sheet** (`src/ui/videoImport.tsx`): link box (`type="url"`, `inputmode="url"`, `enterkeyhint="go"`) with Analyse; "Analysing…" while the start call runs and the answer refreshes the list. Recent analyses: title (else the link), start time (local date and time), status ("Analysing…", "Ready", "Ready · no screenshots" when `hasScreenshots` is false, or the failure message); tap a ready row to open it; "Analyse again" on ready and failed rows. The list loads when the sheet opens and polls every 5 s only while an entry is queued or running; the timer stops when the sheet closes. Opening: `get` → screenshots one at a time with "Getting screenshots {n} of {total}…" (skipped when `hasScreenshots` is false; a failed one becomes null) → `fromServerResult` → the existing preview and Add. The code route stays below, under "or paste an import code".
- **Server**: `start_import`'s description now says Instagram is refused on the cloud, so chats don't try it first.
- **Capability**: declare `mcp: {servers: [{server: "Video import", tools: [start_import, get_import, list_imports, get_image]}]}` beside `db` and `user`, then publish.

## Notes (2026-12-30)

- Built by a subagent from the details above, reviewed. `npm run check`: 261 tests pass. Headless browser check with a fake connector (412 px wide, English and Chinese): greyed-out state, list with analysing / ready / ready without screenshots / failed (too long), Douyin refused, start → Analysing… → polling → Ready (polling stops when nothing runs and when the sheet closes), opening with "Getting screenshots 1 of 2…", preview with one thumbnail and one without, Add creates the routine, a bad code still shows its error. Not exercised in the browser: Analyse again, dark mode.
- A connector listed as needing a new sign-in shows "Reconnect Video import…" instead of the greyed-out message.
- The real connector was first tried from the live app after publishing (see below).
- 2026-12-30, first try on the phone: the app asked to add a connector "Video import" although it was added. claude.ai shows the connector as "Video-import-lpk47huaaq-uc MCP" (named after its address), and a page finds connectors by that exact display name. The declaration and `SERVER` in `src/ui/connector.ts` now use that name.
