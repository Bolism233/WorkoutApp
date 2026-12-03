# 15: Add sets afterwards, and log a past workout

**What to build:** The user can add sets to a finished or incomplete workout from its History detail view (per exercise, plus any routine exercise with no sets yet, plus any exercise from the library). A "Log a past workout" button in History creates an empty finished workout for a chosen routine, date, start time and length, then opens it to fill in. Targets and "last time" recalculate.

**Blocked by:** 08

**Status:** done

- [x] `addSet` works only on finished or incomplete workouts (tested, including refusals)
- [x] `logPastWorkout` inserts at its sorted place: a backdated workout leaves the rotation and "last time" alone, a newer one moves them (tested)
- [x] A past workout and an added set survive a sync merge (tested)
- [x] "Add set" sheet prefilled from the workout's last set, else the target; warm-up toggle
- [x] Date and time are built in local time; a future moment shows a message instead of saving
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
