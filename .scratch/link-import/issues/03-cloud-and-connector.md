# 03: Server live on Google Cloud, added as a claude.ai connector

**What to build:** The server from ticket 02 running on Google Cloud as the spec's "Where things run" and "Setup" sections describe, and added to the user's claude.ai as the "Video import" custom connector. Done when, in an ordinary Claude chat, asking to analyse `https://www.instagram.com/share/GKdMvECTQ` starts an analysis, and a few minutes later the result and a screenshot come back through the connector.

Needs the user twice: signing in to Google once (on the PC, after Claude installs the Google Cloud SDK on S:), and adding the connector in claude.ai settings with the URL and secret Claude gives them (the secret through a channel that never puts it in the chat log or the repository; settle how at the start of the ticket). Claude runs every other command from the PC.

**Blocked by:** 02 (Analysis server running locally)

**Status:** ready-for-agent

- [ ] Google Cloud SDK on the PC's S: drive; nothing installed on C:
- [ ] Project in `us-central1` with billing, the needed APIs, the bucket with a 7-day delete rule, the Gemini key and connector secret in Secret Manager
- [ ] Container image with ffmpeg and current yt-dlp; Cloud Run service and Cloud Run job deployed; the service starts the job per analysis
- [ ] Budget alert at 5 US dollars a month
- [ ] Calls without the secret are refused (checked from outside)
- [ ] Connector "Video import" added by the user; from a Claude chat the Instagram test link gives four exercises and a screenshot can be fetched
- [ ] A YouTube link gives a result without screenshots; a Douyin link is refused at once
- [ ] Redeploy is one documented command run from the PC
- [ ] CLAUDE.md "Start here" records: the connector name, the service URL's whereabouts (not the secret), how to redeploy, where the secrets live, the budget alert

## Notes from ticket 02 (2026-12-29)

- Deploy the service with at most one instance (`--max-instances 1`): the daily count and the same-link check are only safe within one process.
