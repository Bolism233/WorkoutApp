# Handoff: link-import (paste a link to import from a video)

Written 2026-12-29 at the end of the session that designed this feature, for the next session. Read this, then `spec.md`, then the ticket you're picking up.

## Where things stand

- **Design: settled.** 17 decisions agreed with the user in a grilling session, written up in `spec.md`. Don't reopen them without the user.
- **Tickets:** `issues/01`–`05`. Order: 01 → 02 → 03 → 04; 05 after 03.
- **Ticket 01: code done, one step open.** The PC script now lives in `server/` as the `v2r` package with pytest tests and a `python` job in GitHub's check workflow. Open: the real run on the PC (see the ticket's Notes: copy `names.json` across first).
- **Branch:** all of this is on `claude/practical-dirac-txee4g`, pushed, **not merged** into `main`. No pull request yet. The live app is unchanged (nothing under `src/` changed).
- **Nothing exists on Google Cloud yet.** No project, no connector.

## Next steps, in order

1. Check the GitHub check run for the branch (started by hand with workflow_dispatch). Both jobs must be green, including Python 3.12.
2. Finish ticket 01 on the PC: attach JayPC (see "The user's PC" below), `git pull` the branch in `S:\CodingProject\WorkoutApp` (ask the user first: it's their working copy), copy `names.json` from the old folder into `server\`, run `python video2routine.py "https://www.instagram.com/share/GKdMvECTQ"` from `server\`, expect 4 exercises with 4 screenshots, record it in the ticket, set it to done.
3. Release ticket 01 under the release rule in CLAUDE.md (pull request with the template, squash merge). No app publish needed: `dist/index.html` doesn't change. Phone checklist: nothing to check on the phone.
4. Ticket 02 (server running locally). Settle the details, then hand a precise brief to a Sonnet subagent (project rule).

## Facts learned that aren't obvious from the code

- **The artifact page can't call other hosts** (browser blocks every fetch to another host). It *can* call the viewer's claude.ai connectors through the `mcp` capability (`claude.use("mcp")`). That's why the server is an MCP server behind a custom connector.
- **claude.ai custom connector limits** (official docs, read 2026-12-29): tool call timeout 240 s; tool result about 150 000 characters; Streamable HTTP preferred; authless, OAuth, or static headers (`authorization`, `x-api-key`, `x-auth-token`) supported on all plans; Free plan allows one custom connector; mobile apps supported; Claude connects from Anthropic's cloud, server must be public on port 443. Sources: support.claude.com article 11175166, claude.com/docs/connectors/building and .../authentication.md.
- **Downloads from a cloud machine** (GitHub Actions test, 2026-12-29): Instagram worked without a login; YouTube refused ("Sign in to confirm you're not a bot"). Hence YouTube goes to Gemini as a link, with no screenshots.
- **Naming:** offering the app's built-in exercise names to Gemini made it force them onto different moves; don't do that (details in `server/CLAUDE.md`).
- **Muse:** the Meta developer API needs billing (402); the user declined. The consumer Muse website can't be scripted. Instagram uses Gemini.
- **Costs** as told to the user: Google free tiers cover this; maybe a few cents a month for the container registry; Gemini as today. A card is required on the Google account.

## The user's PC (JayPC)

- Reached through Remote Control: `list_computer_folders`, then `request_computer_folder`. Folders offered: `video2routine` (old script folder) and `WorkoutApp` (S:). One folder per session.
- Blocked until 2026-12-29 because Windows User Account Control was off; the user turned it on and rebooted. If "elevated" comes back, that's why.
- After a cloud worker restart, request the folder again.
- Commands on the PC are cut off at 10 minutes.
- Keys on the PC: `GEMINI_API_KEY` and `MODEL_API_KEY` are set as user environment variables. Never print them.

## How the user works

- Short, plain replies with no jargon (root CLAUDE.md). They follow talk → grill-me → to-spec → to-tickets → implement → retro.
- Release rule, phone checklists and the rest are in the root CLAUDE.md.
