# 05: Retire the old script folder on the PC

**What to build:** Once the server works (ticket 03), the old copy of the script in the PC folder `PycharmProjects\video2routine` is removed so only the repository's copy is left. The analysis results in its `out` folder stay on the PC and are never committed. Its notes that still matter (keys, machine notes, test history) are carried into the repository's docs first.

**Blocked by:** 03 (Server live on Google Cloud, added as a claude.ai connector)

**Status:** done

- [x] Anything in the old folder's CLAUDE.md that the repository's docs lack is moved over first (no key values)
- [x] The old script, setup files and CLAUDE.md are deleted from the PC folder, with the user's go-ahead at the time; `out` stays
- [x] The PC's Remote Control folder list no longer needs the old folder (tell the user they can remove it there)
- [x] CLAUDE.md "Start here" no longer mentions the old folder as the script's home

## Notes (2026-12-31)

- Compared first: `names.json` identical to `server/names.json`; `setup.ps1` differs only in line endings; the old CLAUDE.md's remaining facts (Doubao Work app, Python 3.12 note, the "Leg raises" mislabel) moved into `server/CLAUDE.md`. `setup.bat` was a one-line launcher for `setup.ps1`, not kept.
- Deleted from `C:\Users\sjjay\PycharmProjects\video2routine`, with the user's go-ahead: `video2routine.py`, `setup.ps1`, `setup.bat`, `names.json`, `CLAUDE.md`. Kept: `out\` (old runs; `server\out` has a newer run of the Instagram test), `shared-notes.md` and `shared-notes-assets\` (the user asked to keep the notes shared with Muse). Added `MOVED.md` pointing to `S:\CodingProject\WorkoutApp\server`.
- The Remote Control folder `video2routine` is still useful for the shared notes, so the user can keep it.
