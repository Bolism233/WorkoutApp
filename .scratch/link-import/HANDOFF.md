# Handoff: link-import (paste a link to import from a video)

Written 2026-12-29 at the end of the session that designed this feature, for the next session. Read this, then `spec.md`, then the ticket you're picking up.

## Where things stand

- **Design: settled.** 17 decisions agreed with the user in a grilling session, written up in `spec.md`. Don't reopen them without the user.
- **Tickets:** `issues/01`–`05`. Order: 01 → 02 → 03 → 04; 05 after 03.
- **Ticket 01: done** (2026-12-29). The PC script lives in `server/` as the `v2r` package with pytest tests and a `python` job in GitHub's check workflow. The real run on the PC from S: worked (recorded in the ticket).
- **Branch:** ticket 01 and the link-import docs were merged into `main` with a pull request on 2026-12-29. The live app is unchanged (nothing under `src/` changed). Start ticket 02 on a fresh branch from `main`.
- **Google Cloud:** project `video-import-482917`, service and job running, connector "Video import" added in the user's claude.ai (see ticket 03 and CLAUDE.md "Start here").
- **The PC copy (S:)** is on branch `claude/practical-dirac-txee4g` at ticket 02's commit, with the server's virtual environment in `server\.venv`; its local `main` matches GitHub's after ticket 01. Local server data (one test analysis) is in `server\data`.

## Next steps, in order

1. Done: the GitHub check run on the branch (started by hand) is green: app check, Python 3.9 and 3.12.
2. Done: ticket 01's real run on the PC (S: fast-forwarded to the branch with the user's OK; `names.json` and `out` copied into `server\`).
3. Done: ticket 01 released (pull request, squash merge). No app publish was needed.
4. Done: ticket 02 (server running locally), released 2026-12-29; real local run on the PC recorded in the ticket.
5. Done: ticket 03 (Google Cloud and the connector), 2026-12-30. Details and test runs in the ticket.
6. Decided 2026-12-30: Instagram goes through the PC script; the cloud server refuses Instagram links at once (spec, "Decision 2026-12-30").
7. Done: ticket 04 (the app's link box), 2026-12-30; waiting on the user's phone check.
8. Done: ticket 05 (old PC folder emptied, shared notes with Muse kept), 2026-12-31. All five tickets are done; the feature waits on the user's phone check of ticket 04.

## Facts learned that aren't obvious from the code

- **The artifact page can't call other hosts** (browser blocks every fetch to another host). It *can* call the viewer's claude.ai connectors through the `mcp` capability (`claude.use("mcp")`). That's why the server is an MCP server behind a custom connector.
- **claude.ai custom connector limits** (official docs, read 2026-12-29): tool call timeout 240 s; tool result about 150 000 characters; Streamable HTTP preferred; authless, OAuth, or static headers (`authorization`, `x-api-key`, `x-auth-token`) supported on all plans; Free plan allows one custom connector; mobile apps supported; Claude connects from Anthropic's cloud, server must be public on port 443. Sources: support.claude.com article 11175166, claude.com/docs/connectors/building and .../authentication.md.
- **Downloads from a cloud machine** (GitHub Actions test, 2026-12-29): Instagram worked without a login; YouTube refused ("Sign in to confirm you're not a bot"). Hence YouTube goes to Gemini as a link, with no screenshots.
- **Naming:** offering the app's built-in exercise names to Gemini made it force them onto different moves; don't do that (details in `server/CLAUDE.md`).
- **Muse:** the Meta developer API needs billing (402); the user declined. The consumer Muse website can't be scripted. Instagram uses Gemini.
- **Costs** as told to the user: Google free tiers cover this; maybe a few cents a month for the container registry; Gemini as today. A card is required on the Google account.

## The user's PC (JayPC)

- Reached through Remote Control: `list_computer_folders`, then `request_computer_folder`. Folders offered: `video2routine` (old script folder, now only old results and the notes shared with Muse) and `WorkoutApp` (S:). One folder per session.
- Blocked until 2026-12-29 because Windows User Account Control was off; the user turned it on and rebooted. If "elevated" comes back, that's why.
- After a cloud worker restart, request the folder again.
- Git on the PC refuses the S: repo ("dubious ownership": the folder belongs to the Administrators group). Without changing the user's settings, pass `-c safe.directory=S:/CodingProject/WorkoutApp` to each git command. The S: copy is on `main`; bring it up to date by fetching and fast-forwarding to a reviewed commit id, after asking the user.
- Commands on the PC are cut off at 10 minutes.
- Keys on the PC: `GEMINI_API_KEY` and `MODEL_API_KEY` are set as user environment variables. Never print them.

## How the user works

- Short, plain replies with no jargon (root CLAUDE.md). They follow talk → grill-me → to-spec → to-tickets → implement → retro.
- Release rule, phone checklists and the rest are in the root CLAUDE.md.
