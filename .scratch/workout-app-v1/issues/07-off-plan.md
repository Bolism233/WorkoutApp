# 07: When a workout doesn't go to plan

**What to build:** The user can skip an exercise or swap it for another just for today; neither counts toward progression, and the routine is unchanged. If the app is closed mid-workout, reopening it shows Resume workout with every logged set. A workout with no activity for 12 hours is closed as incomplete with its sets kept. Finishing shows a summary.

**Blocked by:** 03

**Status:** done

- [x] Engine tests: skip and swap ignored by progression; swap does not change the routine
- [x] Resume after reload restores the in-progress workout exactly (tested)
- [x] 12 h auto-close on app open → incomplete, sets kept, next workout unblocked (tested)
- [x] Only one workout can be in progress at a time
- [x] Summary screen: sets done, loads moved up, duration

Spec: `.scratch/workout-app-v1/spec.md`

**Notes:** An incomplete workout also moves the rotation on, so a forgotten workout never blocks the next one.
