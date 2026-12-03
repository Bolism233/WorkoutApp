# 18: Routine edits wait for Save

**What to build:** In the routine editor, changes no longer apply on the instant tap (accidental taps on a phone). Remove, move, superset/split, add exercise, rename and the warm-up checklist change a draft; a bar "Unsaved changes" with Discard / Save appears above the bottom tabs. Leaving with unsaved changes (back arrow, bottom tabs, Android back gesture) asks "Save changes?" (Save / Discard / Keep editing). Deleting a routine asks "Delete this routine?" first. Exercise settings and rotation reordering stay instant.

**Blocked by:** 09

**Status:** done

- [x] Pure routine edits in `src/engine/routineEdit.ts`; the engine methods delegate to them (existing tests unchanged)
- [x] `saveRoutine(id, draft)` replaces name, blocks and warm-up in one save and refuses unknown routines, empty names, unknown exercises, empty blocks and blocks over 3 (tested)
- [x] Editor holds a draft, shows the save bar only when it differs from the saved routine, Discard resets it
- [x] Leave guard for back arrow, bottom tabs and browser/Android back (no `window.confirm`)
- [x] Delete routine asks first; a clean draft follows a routine changed by sync, a dirty one is kept
- [x] Chinese for all new text
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
