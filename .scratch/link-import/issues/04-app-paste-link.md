# 04: Paste a link in the app

**What to build:** In New routine → Import from video, the link route from the spec's "App" section: a link box and Analyse button, the list of recent analyses that refreshes itself while one is running, Analyse again, and tapping a ready analysis opens the existing import preview with its screenshots. The link box is greyed out with the spec's message when the connector can't be reached; pasting an import code works as before. The artifact declares the `mcp` capability for the "Video import" connector before the code that uses it is published. Released to the live app under the release rule, with a phone checklist.

**Blocked by:** 03 (Server live on Google Cloud, added as a claude.ai connector)

**Status:** ready-for-agent

- [ ] Read the design skills before the UI work
- [ ] `previewImport` / `applyImport`, stored data and backups unchanged; `test/video-import.test.ts` passes untouched
- [ ] A small pure function turns the server's result plus fetched screenshots into the import data, leaving a failed screenshot out; tested with Vitest
- [ ] Analyse answers in seconds with "Analysing…"; Douyin and unknown links show their message; the daily limit and too-long errors show their messages
- [ ] Recent analyses: title or link, when started, status; polls every 5 seconds only while something is queued or running and the sheet is open
- [ ] Ready → fetches result and screenshots with visible progress → existing preview → Add works as with a pasted code, screenshots reach the how-to sheet
- [ ] Failed shows its reason; Analyse again on failed and ready ones
- [ ] Greyed-out state when `claude.use("mcp")` is null or the connector or its tools are missing
- [ ] Every new string in `t()` with Chinese in `ZH`; error codes translated
- [ ] Checked in a headless browser with a fake connector (greyed out, start, polling, ready → preview, failed)
- [ ] `npm run check` passes; capability declared, then published; user told it's live with a phone checklist; CLAUDE.md "Start here" updated

## Note (2026-12-30)

- The server can now answer `instagram_unsupported` (Instagram goes through the PC script; spec, "Decision 2026-12-30"). Map it to "Instagram isn't supported here; use the PC script" (translated), like `douyin_unsupported`.
