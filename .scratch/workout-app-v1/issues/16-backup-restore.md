# 16: Backup and restore

**What to build:** A "Backup" card in Setup. "Copy backup" puts all the app's data on the clipboard as text (or shows it in a text box to copy by hand if the sandbox refuses). "Restore from backup" takes pasted text, shows what is in it, asks to confirm, then merges it in: routines, exercises and settings are replaced by the backup's, workouts in the backup come back, workouts added since are kept. No files, no pop-ups (the artifact sandbox blocks both).

**Blocked by:** 10

**Status:** done

- [x] Export then restore on a fresh engine gives the same history and targets (tested)
- [x] Restore keeps a workout added after the backup (tested)
- [x] Restored workouts beat a stale online copy in a sync merge (tested)
- [x] Junk text is rejected with a plain message; restore refuses while a workout is in progress (tested)
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
