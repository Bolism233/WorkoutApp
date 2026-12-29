# 01: Move the video2routine script into the repository

**What to build:** The `video2routine` script, today only in the user's PC folder `PycharmProjects\video2routine` and not in git, becomes a Python package in this repository, split into a shared core and the PC command line (see the spec, "The code"). On the PC the user runs it from the WorkoutApp folder on S: and gets exactly what they get today: the same output folder, screenshots, `raw_analysis.json`, `routine.json`, the `WKIM1:` import code, the local `names.json`, `--agent`, `--model`, `--out`, `--keep-video` and `--fresh`. Python tests with a fake downloader and a fake Gemini run in GitHub's check workflow. This is the prefactor the server builds on.

Source of truth for the behaviour: the script and its CLAUDE.md in the PC folder as of 2026-12-29 (Instagram routes to Gemini; naming rules with the previous-name lock and `names.json`; the sets rule with `sets_source`; old screenshots cleared after a successful analysis; an empty Gemini answer retried). Copy the code from the PC (needs the PC connected); don't rewrite it from memory.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Core has no storage and no command-line code; downloader, Gemini and clock are passed in
- [ ] The command line behaves as the PC script does today, including all options and the Muse/Doubao agents
- [ ] Runs on Python 3.9 (the PC) and 3.12 (the server's container)
- [ ] pytest covers: link → platform, the sets rule, the previous-name lock, timestamp fixes, the import code decodes with the app's rules (same layout as WKBK2), and one full command-line run on a fake downloader and fake Gemini
- [ ] GitHub's check workflow runs the Python tests as their own job; red blocks merging
- [ ] No keys, real import codes or real video screenshots in the repository; output folders are ignored by git
- [ ] On the PC, one real run from S: on `https://www.instagram.com/share/GKdMvECTQ` gives four exercises with screenshots (the user's or Claude's check, recorded in the ticket)
- [ ] CLAUDE.md "Start here" says where the script now lives and how to run it on the PC
