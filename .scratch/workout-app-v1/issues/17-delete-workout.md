# 17: Delete a workout from History

**What to build:** The workout detail view in History has a "Delete workout" button with a confirmation sheet ("Delete this workout?" / "Keep it"). A deleted workout disappears from History and the progress charts; "last time", targets and the rotation fall back to the remaining workouts. An in-progress workout can't be deleted.

**Blocked by:** 08, 10

**Status:** done

- [x] `deleteWorkout` keeps a tombstone (`deleted: true`, sets cleared, `updatedAt` now), so the deletion syncs (tested)
- [x] A stale online copy or an offline phone can't bring a deleted workout back; on a timestamp tie the deletion wins (tested)
- [x] History, progress, targets and rotation skip deleted workouts (tested)
- [x] Refuses in-progress and unknown workouts (tested)
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
