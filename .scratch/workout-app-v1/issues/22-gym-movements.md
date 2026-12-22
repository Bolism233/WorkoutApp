# 22: Common gym movements

**What to build:** Sixteen more built-in exercises that use the bench, dumbbells, cable and row machine, offered in every exercise picker. Each has form cues, muscles, an equipment label, a movement animation and Chinese text.

**Blocked by:** 20, 21

**Status:** done

## Decisions

- They go in `catalogExercises()`: offered in the pickers, not added to anyone's library or routines until picked.
- Only equipment the app already knows. Barbell and leg machines need their own weight type and labels, so they are not in this ticket.
- Gear is written in the built-in table in `gear.ts` where the load kind isn't enough.
- Starting loads exist both on home's loads and on the gym's defaults.

| id | Name | Load | Needs | Reps | Role | Start (lb) | Primary | Secondary |
|---|---|---|---|---|---|---|---|---|
| machine-row | Chest-supported machine row | cable | row | 8–12 | compound | 50 | lats, upper-back | biceps, rear-delts, forearms |
| chest-supported-row | Chest-supported dumbbell row | dumbbell | dumbbell + bench | 8–12 | compound | 20 | upper-back, lats | rear-delts, biceps, forearms |
| single-arm-cable-row | Single-arm cable row | cable | cable | 10–12 | accessory | 20 | lats, upper-back | biceps, rear-delts, obliques |
| close-grip-pulldown | Close-grip pulldown | cable | cable | 8–12 | compound | 50 | lats | biceps, upper-back, forearms |
| db-pullover | Dumbbell pullover | dumbbell | dumbbell + bench | 10–12 | accessory | 20 | lats | chest, triceps |
| db-bench-press | Dumbbell bench press | dumbbell | dumbbell + bench | 8–12 | compound | 25 | chest | triceps, front-delts |
| incline-db-press | Incline dumbbell press | dumbbell | dumbbell + bench | 8–12 | compound | 20 | chest, front-delts | triceps |
| seated-db-press | Seated dumbbell press | dumbbell | dumbbell + bench | 8–12 | compound | 20 | front-delts, side-delts | triceps |
| cable-fly | Cable fly | cable | cable | 12–15 | accessory | 10 | chest | front-delts |
| cable-triceps-extension | Overhead cable triceps extension | cable | cable | 10–15 | accessory | 20 | triceps | abs |
| db-curl | Dumbbell curl | dumbbell | dumbbell | 8–12 | accessory | 15 | biceps | forearms |
| hammer-curl | Hammer curl | dumbbell | dumbbell | 8–12 | accessory | 15 | biceps, forearms | |
| bulgarian-split-squat | Bulgarian split squat | dumbbell | dumbbell + bench | 8–12 | compound | 15 | quads, glutes | hamstrings, adductors |
| db-hip-thrust | Dumbbell hip thrust | dumbbell | dumbbell + bench | 10–15 | compound | 30 | glutes | hamstrings, abs |
| pallof-press | Pallof press | cable | cable | 10–12 | accessory | 10 | obliques, abs | front-delts |
| cable-crunch | Kneeling cable crunch | cable | cable | 12–15 | accessory | 30 | abs | obliques |

All are 3 sets, measured in reps, with the default rest for their role.

## Acceptance criteria

- [x] All sixteen are offered in the picker with the right labels; the machine row is in the "needs equipment" group at home and first-class at the gym
- [x] Picking one adds it to the library and it can be logged at both places
- [x] Each has three correct, safe form cues, in English and Chinese
- [x] Each has an animation that clearly shows the movement and its equipment, checked by eye at the start and end of the rep, in the full and compact sizes
- [x] No existing library or routine changes on opening the app
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
