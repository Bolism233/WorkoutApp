# 03: Server live on Google Cloud, added as a claude.ai connector

**What to build:** The server from ticket 02 running on Google Cloud as the spec's "Where things run" and "Setup" sections describe, and added to the user's claude.ai as the "Video import" custom connector. Done when, in an ordinary Claude chat, asking to analyse `https://www.instagram.com/share/GKdMvECTQ` starts an analysis, and a few minutes later the result and a screenshot come back through the connector.

Needs the user twice: signing in to Google once (on the PC, after Claude installs the Google Cloud SDK on S:), and adding the connector in claude.ai settings with the URL and secret Claude gives them (the secret through a channel that never puts it in the chat log or the repository; settle how at the start of the ticket). Claude runs every other command from the PC.

**Blocked by:** 02 (Analysis server running locally)

**Status:** done

- [x] Google Cloud SDK on the PC's S: drive; nothing installed on C:
- [x] Project in `us-central1` with billing, the needed APIs, the bucket with a 7-day delete rule, the Gemini key and connector secret in Secret Manager
- [x] Container image with ffmpeg and current yt-dlp; Cloud Run service and Cloud Run job deployed; the service starts the job per analysis
- [x] Budget alert at 5 US dollars a month
- [x] Calls without the secret are refused (checked from outside)
- [x] Connector "Video import" added by the user; from a Claude chat the Instagram test link gives four exercises and a screenshot can be fetched
- [x] A YouTube link gives a result without screenshots; a Douyin link is refused at once
- [x] Redeploy is one documented command run from the PC
- [x] CLAUDE.md "Start here" records: the connector name, the service URL's whereabouts (not the secret), how to redeploy, where the secrets live, the budget alert

## Notes from ticket 02 (2026-12-29)

- Deploy the service with at most one instance (`--max-instances 1`): the daily count and the same-link check are only safe within one process.

## Implementation details (settled 2026-12-29)

- **Google Cloud SDK** unpacked (no installer) into `S:\CodingProject\WorkoutApp\.tools\google-cloud-sdk` (ignored by git), its settings and sign-in kept in `.tools\gcloud-config` through `CLOUDSDK_CONFIG`, so nothing lands on C:. Every gcloud command sets `CLOUDSDK_CONFIG` first.
- **Names:** project id `video-import-<6 digits>` (picked at creation, must be unique worldwide), region `us-central1`; service `video-import`; job `video-import-job`; bucket `<project id>-data`; Artifact Registry repository `video-import`, image `us-central1-docker.pkg.dev/<project>/video-import/server`; secrets `gemini-api-key` and `connector-secret`; one service account `video-import@<project>.iam.gserviceaccount.com` used by both the service and the job.
- **Permissions of that account:** object admin on the bucket only, secret accessor on the two secrets only, Cloud Run developer on the job and service-account user on itself (so the service can run the job with its own arguments). Nothing project-wide.
- **Service:** `--allow-unauthenticated` at the Cloud Run level (the claude.ai connector can't sign Google requests; our `Authorization: Bearer` check is the lock), `--max-instances 1`, 512 MiB; environment `V2R_STORAGE=gs://<bucket>`, `V2R_LAUNCHER=cloudrun`, `V2R_JOB=projects/<project>/locations/us-central1/jobs/video-import-job`; `V2R_SECRET` from `connector-secret`.
- **Job:** same image, command `python`, 2 GiB, 1 CPU, task timeout 30 minutes, no retries; `GEMINI_API_KEY` from `gemini-api-key`, `V2R_STORAGE` as above. The service starts one execution per analysis through the Cloud Run Admin API (`POST https://run.googleapis.com/v2/<job>:run`), overriding the container's arguments with `-m v2r.job <id>`.
- **Code:** `server/Dockerfile` (Python 3.12 slim, ffmpeg from the system packages, the server requirements, then the newest yt-dlp), `server/.gcloudignore` and `.dockerignore` (no tests, `out`, `data`, `.venv`, `names.json`); `launch.py` gains `cloudrun_launcher` and `launcher_from_env()` (Google's default credentials through `google-auth`, already pulled in by `google-cloud-storage`); `serve.py` uses `launcher_from_env()`. `server/deploy.ps1` (ASCII only) rebuilds the image with Cloud Build and redeploys the service and the job: the one redeploy command.
- **Bucket rule:** delete objects under `analyses/`, `raw/` and `images/` 8 days after creation (a day past the app's 7-day cut-off, which the code applies itself); `daily/` after 2 days; `names.json` kept.
- **Secrets channel:** the Gemini key goes from the PC's environment variable straight into Secret Manager without being printed. The connector secret is generated on the PC and written to `server\data\connector-secret.txt` (ignored by git) for the user to copy into claude.ai, then delete. It never appears in the chat or the repository.
- **Budget:** 5 US dollars a month on the billing account, email alerts at 50%, 90% and 100%.

## Notes (2026-12-29)

- Set up from the PC with the user's go-ahead: project `video-import-482917` ("Video import") on the user's billing account (free trial credit), APIs switched on, bucket `gs://video-import-482917-data` with the delete rules, Artifact Registry repository, service account with the permissions above, secrets `gemini-api-key` (from the PC's environment variable, never printed) and `connector-secret` (copy for the user in `server\data\connector-secret.txt`), budget "Video import 5 USD" on the billing account limited to this project (alerts at 50%, 90%, 100%). The auto-mode safety check stopped the project creation and billing link until the user said yes.
- First `deploy.ps1` run: Cloud Build image built (ffmpeg installed fine), job and service deployed. The service URL is shown by `deploy.ps1` at the end (or `gcloud run services describe video-import --region us-central1`); it isn't secret, but it's kept out of this public repo anyway.
- Checked from the PC: a request with no `Authorization` header or a wrong secret gets 401 (a body is needed, or Google's front end answers 411 first).
- Real runs through the cloud server (MCP client on the PC, the right secret):
  - `https://www.instagram.com/reel/DhMIL9VBPTn/`: done in about 70 s (about 50 s of it waiting for the job to start), 4 exercises, 4 screenshots of about 35 000 characters; same link again reused.
  - `https://www.instagram.com/share/GKdMvECTQ`: `download_failed`. From Google's machines Instagram redirects the share link to its login page, which yt-dlp can't use. The login page's `next` parameter still holds the reel's address, so the job now finds the reel itself before downloading (`instagram_post_from_redirect` in `core.py`, `resolve_instagram_share` in `media.py`). Needs a redeploy and a retest.
  - `https://www.youtube.com/watch?v=FP4X1C3a_qI` (13 min): done in about 2 minutes, 8 exercises, no screenshots, `hasScreenshots: false`.
  - A Douyin link: `douyin_unsupported` in 0.2 s; `https://example.com/video`: `unsupported_link`.
- Share link after the fix: the job found the reel (`share link -> .../reel/DhMIL9VBPTn/`), but Instagram then refused the anonymous download from Google's machines ("exceeded the rate-limit for accessing posts anonymously"), after several test runs in a short time. To retry later; if it keeps happening, it's the spec's "Instagram starts blocking cloud downloads" case and needs the user's decision.
- Adding the connector: claude.ai's form has "API key" with a "send as" choice ("Authorization (no prefix)" and others) and extra headers. Every request it made got 401, so the server now accepts the secret with or without `Bearer ` (any case) in `Authorization`, `X-API-Key` or `X-Auth-Token`, and logs the shape of a refused key (which header, whether it had `Bearer`, its length; never the value).
- The connector's first form attempts sent a 60-character key (the secret is 64): a copy that missed a few characters. Putting the secret straight on the PC's clipboard (`Get-Content -Raw ... | Set-Clipboard`, cleared afterwards) fixed it. The connector uses "API key" with the Bearer option.
- 2026-12-30: from an ordinary Claude chat, "analyse this video with Video import" on the YouTube test link returned the 8 exercises (the 2026-12-29 analysis, reused). The Instagram checkbox is met by the reel link run above (4 exercises, screenshots fetched with `get_image`).
- Still open, needs the user's decision (spec, Further Notes): Instagram blocks anonymous downloads from Google's machines ("exceeded the rate-limit for accessing posts anonymously"), still on 2026-12-30 about 18 hours after the last tries. The reel link worked once on 2026-12-29, then every Instagram try failed. Choices: give the server an Instagram login (cookies; risk to that account), use the PC script for Instagram, or wait and see. YouTube is unaffected.
- Decided 2026-12-30 by the user: Instagram goes through the PC script. The cloud service refuses Instagram links at once (`V2R_REFUSE=instagram` in `deploy.ps1`, code `instagram_unsupported`).
