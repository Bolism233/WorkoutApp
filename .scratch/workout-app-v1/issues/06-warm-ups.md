# 06: Warm-ups

**What to build:** Each workout opens with a short, unlogged warm-up checklist specific to the routine. Before the first exercise with a load (anything other than bodyweight), the app suggests ramp-up sets of about 50% × 8 and about 75% × 4, rounded down onto the load ladder. Ramp-up sets are tagged as warm-ups automatically and never affect progression. Both can be turned off in settings.

**Blocked by:** 03

**Status:** done

- [x] Checklists for A, B and C as agreed (back, lower, push)
- [x] Ramp-up tests: rounding onto the cable ladder, duplicates collapsed, only the first loaded exercise
- [x] Warm-up sets excluded from progression (tested)
- [x] Settings toggles for the checklist and ramp-up sets

Spec: `.scratch/workout-app-v1/spec.md`

**Notes:** Ramp-up goes to the first exercise that has something to ramp up to: in C the vest push-up starts at 0 bars, so the cable chest press gets it.
