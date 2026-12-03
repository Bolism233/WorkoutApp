# 16: Backup and restore

**What to build:** A "Backup" card in Setup. "Copy backup" puts all the app's data on the clipboard as text (or shows it in a text box to copy by hand if the sandbox refuses). "Restore from backup" takes pasted text, shows what is in it, asks to confirm, then merges it in: routines, exercises and settings are replaced by the backup's, workouts in the backup come back, workouts added since are kept. No files, no pop-ups (the artifact sandbox blocks both).

**Blocked by:** 10

**Status:** done

- [x] Export then restore on a fresh engine gives the same history and targets (tested)
- [x] Restore keeps a workout added after the backup (tested)
- [x] Restored workouts beat a stale online copy in a sync merge (tested)
- [x] Junk text is rejected with a plain message; restore refuses while a workout is in progress (tested)
- [ ] Phone check

**Format change (2026-12-03):** a phone test failed with "That doesn't look like a backup" after Copy then Paste. Copy may not have reached the clipboard in the Claude app frame, or the paste was changed (cut short, curly quotes, line breaks). Backups are now `WKBK1:` + base64 of the JSON + `:` + an 8-character checksum, so quotes and line breaks cannot damage them and a cut-off paste is detected ("Only part of the backup was pasted"). Restore ignores whitespace and any text around the backup, and still accepts the old raw-JSON format. "Copy backup" now always shows the text in a box to select and copy by hand, and says whether the automatic copy worked.

**Format change 2 (2026-12-03):** in the Claude Android app "Copy backup" copied only the first part of the text (clipboard limit unknown), so the backup is now `WKBK2:<length>:<base64 of deflate-compressed JSON>:<checksum>`, about a third of the size or less. The length up front lets a cut-off paste say "Only {got} of {total} characters were pasted", which tells us the real limit. The text is built when the card opens so the tap can copy at once. Restore still reads WKBK1 and raw JSON. The codec lives in `src/engine/backup.ts`.

Spec: `.scratch/workout-app-v1/spec.md`
