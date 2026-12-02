# 10: Online sync

**What to build:** The user's data is stored in the artifact's private database under an owner-only path, so it survives clearing the browser or changing phones, and Claude can read it in later chats. The app stays local-first: every write lands on the device first and syncs in the background, and the app works fully when signed out or offline, then catches up.

**Blocked by:** 02

**Status:** done

- [x] db capability declared with an owner-only rule; data readable by the owner via the db tools
- [x] Local-first: writes succeed with the database unavailable, then sync (tested with a fake remote)
- [x] Last-write-wins per record
- [x] First-run seeding goes to the database when it's empty, so a second device gets the same data
- [x] Loading is time-limited (10 s), with no stuck spinner

Spec: `.scratch/workout-app-v1/spec.md`

**Notes:** Owner-only rule declared on the published artifact (read and write: owner).
