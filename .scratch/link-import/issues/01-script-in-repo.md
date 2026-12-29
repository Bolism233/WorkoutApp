# 01: Move the video2routine script into the repository

**What to build:** The `video2routine` script, today only in the user's PC folder `PycharmProjects\video2routine` and not in git, becomes a Python package in this repository, split into a shared core and the PC command line (see the spec, "The code"). On the PC the user runs it from the WorkoutApp folder on S: and gets exactly what they get today: the same output folder, screenshots, `raw_analysis.json`, `routine.json`, the `WKIM1:` import code, the local `names.json`, `--agent`, `--model`, `--out`, `--keep-video` and `--fresh`. Python tests with a fake downloader and a fake Gemini run in GitHub's check workflow. This is the prefactor the server builds on.

Source of truth for the behaviour: the script and its CLAUDE.md in the PC folder as of 2026-12-29 (Instagram routes to Gemini; naming rules with the previous-name lock and `names.json`; the sets rule with `sets_source`; old screenshots cleared after a successful analysis; an empty Gemini answer retried). Copy the code from the PC (needs the PC connected); don't rewrite it from memory.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Core has no storage and no command-line code; downloader, Gemini and clock are passed in
- [x] The command line behaves as the PC script does today, including all options and the Muse/Doubao agents
- [x] Runs on Python 3.9 (the PC) and 3.12 (the server's container)
- [x] pytest covers: link → platform, the sets rule, the previous-name lock, timestamp fixes, the import code decodes with the app's rules (same layout as WKBK2), and one full command-line run on a fake downloader and fake Gemini
- [x] GitHub's check workflow runs the Python tests as their own job; red blocks merging
- [x] No keys, real import codes or real video screenshots in the repository; output folders are ignored by git
- [x] On the PC, one real run from S: on `https://www.instagram.com/share/GKdMvECTQ` gives four exercises with screenshots (the user's or Claude's check, recorded in the ticket)
- [x] CLAUDE.md "Start here" says where the script now lives and how to run it on the PC

## Notes (2026-12-29)

- Done in the cloud session: the PC script was copied byte for byte (same SHA-256) in commit "Copy the video2routine script into the repo as is", then split into the `v2r` package. pytest passes on Python 3.9 and 3.13 locally; 3.12 runs in the GitHub check.
- Behaviour changes from the PC script, all on purpose: `--out` defaults to `server/out` (not the current folder); `names.json` sits at `server/names.json` (still next to the script); an unknown link raises `UnsupportedLink` inside the code but prints the same message; `--keep-video` moves the file with `shutil.move`, because on the PC the temp folder is on C: and the output is on S:, where a plain rename fails.
- Still open, needs the PC: before the first real run from `S:\CodingProject\WorkoutApp\server`, copy `names.json` (and, if wanted, the `out` folder) from `C:\Users\sjjay\PycharmProjects\video2routine` into `S:\CodingProject\WorkoutApp\server`, so earlier exercise names are reused and imports don't make duplicates. Then run the Instagram test link and record the result here.
- Done 2026-12-29 on the PC: the S: working copy was fast-forwarded to the branch, `names.json` and `out` copied from the old folder into `server\`, then `python video2routine.py "https://www.instagram.com/share/GKdMvECTQ"` from `server\` downloaded the reel without a login and gave 4 exercises (Isometric hold, Knee raises, Glute bridge, Leg raises; the last run's names reused), 4 screenshots (checked: each shows its move), sets not stated, and a 138 KB import code.
