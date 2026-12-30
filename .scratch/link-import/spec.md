# Spec: paste a link to import a routine from a video

**Status:** ready-for-agent

Agreed with the user 2026-12-29 in a grilling session (17 decisions). Builds on ticket 28 of `workout-app-v1` (Import from video by pasting a `WKIM1:` code).

## Problem Statement

Turning a workout video into a routine today takes the PC: the user runs the `video2routine` script in a terminal, opens the import code it writes, copies about 140 KB of text and pastes it into the app in a desktop browser (the Claude Android app cuts off long copies). On the phone, where the user finds videos and trains, they can't do it at all. They want to paste a link in the app and get the routine.

## Solution

In the app, New routine → Import from video gets a link box. The user pastes an Instagram, YouTube or TikTok link and taps Analyse. The app hands the link to the user's own small cloud server through a claude.ai connector ("Video import"). The server downloads the video, has Gemini watch it, grabs a screenshot of each exercise and keeps the result for 7 days. The analysis runs in the background: the user can leave the app and come back. A list of recent analyses shows each one as "Analysing…", "Ready" or "Failed: reason". Opening a ready one shows the existing import preview (matches, sets and reps, routine name), unchanged. Pasting an import code stays as a fallback, and so does the PC script.

The app can't call the server itself: the artifact page may not contact other hosts. It can call the viewer's claude.ai connectors, which Claude relays from Anthropic's cloud. That is why the server is an MCP server added as a custom connector.

## Glossary

- **Analysis**: one run of the server on one link: a background job with an id, a status and, when done, a result. Kept 7 days.
- **Result**: the decoded import JSON of ticket 28 (`app: "video2routine"`, `version: 1`, `source`, `routine`, `exercises`), with every `image` left out; screenshots are fetched one at a time.
- **Connector**: the "Video import" custom connector in the user's claude.ai settings, pointing at the server, protected by a long secret sent as a request header.
- **Server**: the Cloud Run service that answers the connector, plus the Cloud Run job that does the analysing.

## User Stories

### Starting an analysis

1. As the user, I want to paste a video link in Import from video and tap Analyse, so that I get a routine without the PC.
2. As the user, I want Instagram links (reels and share links) to work fully, with a screenshot per exercise, so that the how-to sheet shows what the move looks like.
3. As the user, I want YouTube links (watch, youtu.be, shorts) to work, so that I can use the many YouTube workouts; I accept they have no screenshots.
4. As the user, I want TikTok links to be tried, so that I can use them when the download works.
5. As the user, I want a Douyin link to be refused straight away with "Douyin isn't supported here; use the PC script", so that I don't wait for a run that will fail.
6. As the user, I want any other link refused straight away with a clear message, so that I know what links work.
7. As the user, I want Analyse to answer within a few seconds with "Analysing…", so that I know it started.
8. As the user, I want to leave the app or lock the phone while it analyses, so that I don't have to watch a spinner for minutes.
9. As the user, I want the same link pasted again within 7 days to show the earlier analysis instead of running again, so that I don't pay twice and the names and numbers stay the same.
10. As the user, I want an "Analyse again" button on a finished analysis, so that I can force a new run when the first one was poor.
11. As the user, I want a video longer than 20 minutes refused with its length and a pointer to the PC script, so that long talks don't waste time and money.
12. As the user, I want at most 20 analyses a day, refused after that with a message, so that a mistake or a stranger can't run up a bill.

### Following analyses

13. As the user, I want a list of my recent analyses (last 7 days, newest first), so that I can come back to one I started earlier.
14. As the user, I want each entry to show the video's title once known (the link before that), when it was started, and its status, so that I can tell them apart.
15. As the user, I want the list to refresh by itself every few seconds while something is analysing, so that I see it finish without tapping.
16. As the user, I want a failed analysis to say why in plain words (download failed, video too long, no exercises found, Gemini failed, daily limit), so that I know whether to retry or use the PC.
17. As the user, I want to see how the analysis was done (screenshots or not), so that a YouTube result without pictures doesn't look broken.

### Importing the result

18. As the user, I want tapping a ready analysis to open the same preview as a pasted code, so that matching, editing sets and reps, and naming the routine work as before.
19. As the user, I want the screenshots to appear in the preview and then in each exercise's how-to sheet, so that the link route gives the same result as the code route.
20. As the user, I want the preview to open even if some screenshots fail to load, without those pictures, so that one bad picture doesn't block the import.
21. As the user, I want exercise names to stay the same between analyses (the script's naming rules), so that a second import of the same move matches instead of making a duplicate.
22. As the user, I want sets left empty when the video doesn't state them, so that the preview asks me to check them.

### When the link route isn't available

23. As the user, I want the link box greyed out with "Open the app in Claude and add the Video import connector" when the app can't reach the connector, so that I know what to fix.
24. As the user, I want pasting an import code to keep working in every case, so that I always have a way in.
25. As the user, I want the PC script to keep working from the WorkoutApp folder, so that Douyin, long videos and server outages still have a route.

### Owner, cost and safety

26. As the owner, I want the server to refuse any call without the secret, so that only my connector can use my Gemini key.
27. As the owner, I want the Gemini key and the secret kept out of the public repository, so that nobody can read them.
28. As the owner, I want results and screenshots deleted after 7 days, so that nothing piles up or costs money.
29. As the owner, I want a monthly budget alert (5 US dollars) on the Google account, so that I hear about unexpected costs.
30. As the owner, I want server updates deployed by Claude from my PC after a one-time Google sign-in, so that I don't click through the Google console for each change.
31. As the owner, I want the script's code in the WorkoutApp repository, shared by the server and the PC, so that a fix lands in both.
32. As the owner, I want the connector usable from my Claude chats too ("analyse this link"), so that I can also use it without the app.

## Implementation Decisions

### Where things run

- **Google Cloud Run, region `us-central1`** (free tier), in a new Google Cloud project owned by the user. One container image, two uses:
  - a **service** that speaks MCP over Streamable HTTP (port 443, the URL the connector points at) and answers quickly;
  - a **job** that runs one analysis per execution (timeout 30 minutes), started by the service through the Cloud Run Admin API with the analysis id as its argument. A background thread in the service was rejected: Cloud Run may stop an instance with no request in flight.
- **Cloud Storage bucket** for analyses, screenshots, the daily counter and the server's name list, with a lifecycle rule deleting analysis objects after 7 days.
- **Secret Manager** holds the Gemini key and the connector secret; the service and job read them as environment variables.
- **Budget alert** at 5 US dollars a month on the billing account.
- **Gemini only** on the server (default model as in the script). Muse and Doubao stay PC-only options.

### The code (one Python package in the repository)

- The script moves into the repository as a Python package (a `server` folder) with three layers:
  - **core**: link → platform, download, video length, prompt and naming rules, Gemini call, timestamp fixes, sets rule (`sets_source`), previous-name lock, frame grab, thumbnail, result building. No storage and no MCP; downloader, Gemini and clock are passed in so tests can fake them.
  - **CLI**: today's `video2routine.py` behaviour on the PC (writes `out/<platform>-<id>/` locally, local `names.json`, Muse/Doubao agents, `--fresh`, WKIM1 code). Must keep running on the PC's Python 3.9.
  - **server**: the MCP tools and the job entry point, over a storage interface with two implementations (Cloud Storage; a local folder for tests and local runs).
- Python 3.12 in the container, with ffmpeg and a current yt-dlp. yt-dlp goes stale as sites change: rebuilding the image is the fix, and the build installs the latest yt-dlp.
- The repository is public: no keys, no real import codes, no real video screenshots, ever. Tests use tiny generated images and made-up results; `out/` folders are ignored.

### MCP tools (the connector's contract)

All take and return JSON. Errors come back as a code (English, stable) that the app translates; the server never sends UI text.

- `start_import({ url, again?: boolean })` → `{ id, status, reused: boolean }`. Checks the link (platform; Douyin and unknown refused at once), then looks for an analysis of the same link in the last 7 days: if found and `again` is not true, returns it with `reused: true`; otherwise checks the daily limit, creates an analysis with status `queued`, starts the job and returns.
- `get_import({ id })` → `{ id, url, platform, status, title, startedAt, finishedAt, error, hasScreenshots, result }`. `result` is present only when `status` is `done`, and holds no images.
- `list_imports({})` → the last 7 days' analyses, newest first, each without `result`.
- `get_image({ id, key })` → `{ image }`: one screenshot as a `data:image/jpeg;base64,…` URL, 360 px wide, well under the app's 200 000-character limit.
- Statuses: `queued`, `running`, `done`, `failed`.
- Error codes: `unsupported_link`, `douyin_unsupported`, `instagram_unsupported` (see the decision of 2026-12-30 below), `daily_limit`, `too_long` (with `minutes`), `download_failed`, `analysis_failed`, `no_exercises`, `not_found`.
- Why screenshots are separate: a claude.ai tool result is capped at about 150 000 characters, and the Instagram test's full import code was already 138 000.
- A claude.ai tool call times out after 240 seconds, which is why analysis is a background job and every tool answers in seconds.

### Server rules

- **Same link**: links are compared after normalising: lowercase host, `www.`/`m.` dropped, query and fragment dropped except YouTube's `v`, trailing slash dropped, YouTube `youtu.be/<id>`, `shorts/<id>` and `watch?v=<id>` all become one key. An Instagram share link and the reel it redirects to may count as two links; accepted.
- **Daily limit**: 20 started analyses per UTC day, counted in storage; reused analyses don't count.
- **Length limit**: 20 minutes, checked on the downloaded file before calling Gemini. YouTube isn't downloaded, so its length isn't checked; the job's 30-minute timeout caps the run.
- **YouTube**: Gemini gets the link directly (as the script already does when the download fails); no screenshots, `hasScreenshots: false`. A test on a GitHub cloud machine on 2026-12-29 showed YouTube blocks downloads from cloud servers ("Sign in to confirm you're not a bot") while Instagram downloaded without a login.
- **Names**: the script's naming rules, with the server's own name list in storage (not synced with the PC's `names.json`). "Analyse again" passes the previous result's names to the previous-name lock.
- **Access**: every request must carry the connector secret in the `Authorization: Bearer` header (a claude.ai static header); anything else gets 401. The secret is long and random, made at setup, stored in Secret Manager and in the user's connector settings only.

### App

- **Engine**: no change to `previewImport` / `applyImport` or to stored data and backups. The link route builds the same `data` object the code route decodes: the server's `result` with each exercise's `image` filled in from `get_image` (null when it fails), then calls the same engine methods.
- **Connector access**: the artifact declares the `mcp` capability for the "Video import" connector and its four tools. The UI gets the connector with `claude.use("mcp")`; `null`, a missing connector or missing tools greys out the link box with the message in story 23. Declaring happens before publishing the code that uses it.
- **Import from video sheet**: link box and Analyse button on top; recent analyses below (from `list_imports`, polled every 5 seconds while any is `queued` or `running`, stopped when the sheet closes); "or paste an import code" below that, as today. Tapping a ready entry fetches the result and screenshots (showing progress), then opens the existing preview. A failed entry shows its reason and an "Analyse again" button; a ready one shows "Analyse again" too.
- **Text**: every new string in English wrapped in `t()`, Chinese in the `ZH` table; error codes map to translated messages.
- **No new stored data in the app**: the list lives on the server.

### Setup (done once, with the user)

- Google Cloud SDK installed on the PC's S: drive (never C:). The user signs in once; Claude runs the rest from the PC: project, billing link, APIs (Run, Storage, Secret Manager, Artifact Registry, Cloud Build), bucket with the 7-day rule, secrets, image build, service and job deploy, budget alert.
- The user adds the custom connector in claude.ai: name "Video import", the service's MCP URL, the secret as the `authorization` static header.
- Documented in the repository's CLAUDE.md "Start here" (how to redeploy, where the secret lives, the connector name).

## Testing Decisions

- A good test drives the outside of a part and checks what comes out, never its insides.
- **Seams** (one per side):
  - **Server**: the four MCP tool functions plus the job entry point, called in-process with a local-folder storage, a fake downloader (copies a tiny test video or fails), a fake Gemini (returns a canned answer or raises) and a fixed clock. Covers: link checks and refusals, reuse within 7 days and `again`, daily limit and its reset, status flow queued → running → done/failed, every error code, too-long refusal, YouTube without screenshots, `get_image` size, results without images, the sets rule, the previous-name lock, and that a request without the secret is refused (at the HTTP layer, one test).
  - **Core** is tested through the server seam and through the CLI's existing behaviour; one CLI test runs it on a fake downloader and checks the output folder and the WKIM1 code decodes.
  - **App**: the engine seam is unchanged and its tests (`test/video-import.test.ts`) must pass untouched. The link-to-`data` step (fill images, tolerate a failed one) is a small pure function tested with Vitest. The sheet is checked in a headless browser with a fake `mcp` connector: greyed-out state, start, list polling, ready → preview, failed → reason.
- Python tests use pytest and run in GitHub's check workflow as their own job (Python 3.9 for the CLI-compatible code and 3.12), alongside `npm run check`. A red Python job blocks merging like the existing check.
- Prior art: `test/video-import.test.ts` (engine import), `test/backup.test.ts` (codec), the script's manual runs recorded in its CLAUDE.md.

## Decision 2026-12-30: Instagram goes through the PC script

Instagram refuses anonymous downloads from Google's machines (ticket 03's notes). The user chose to analyse Instagram videos with the PC script and keep the server for YouTube and TikTok. The cloud server refuses Instagram links at once with `instagram_unsupported` (set by `V2R_REFUSE=instagram` in `deploy.ps1`; removing it switches Instagram back on without code changes). The app shows "Instagram isn't supported here; use the PC script" for that code, like Douyin. This replaces user story 2 for the server; the PC script and its import code keep working for Instagram as before.

## Out of Scope

- Douyin and Doubao on the server; Muse anywhere on the server.
- Screenshots for YouTube (would need the user's YouTube login on the server).
- A length check for YouTube links.
- Phone notifications when an analysis finishes (the page can't send them).
- Marking which analyses were already imported.
- Syncing the server's and the PC's name lists.
- Sharing the connector with anyone else.

## Further Notes

- The connector also appears in the user's Claude chats; it can be switched off per chat.
- Costs, as far as known on 2026-12-29: Cloud Run, Cloud Storage and Secret Manager inside free tiers for this use; the container registry may cost a few cents a month; Gemini as today. Google needs a card on file. The budget alert is the safety net.
- Free claude.ai plans allow one custom connector.
- If Instagram starts blocking cloud downloads too, the fallback is the same as YouTube's (no screenshots) or the PC script; decide then.
