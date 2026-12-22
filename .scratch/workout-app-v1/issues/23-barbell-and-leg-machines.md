# 23: Barbell lifts and leg machines

**What to build:** Nine built-in exercises for a barbell and leg machines, with two new weight types. The barbell shows which plates go on each side. Each leg machine has its own weight range.

**Blocked by:** 20, 21, 22

**Status:** done

## Decisions

- **New load kinds:** `barbell` (total weight, bar included) and `machine` (weight set on the machine).
- **New gear**, after `bar`: `barbell` Barbell, `rack` Rack, `legpress` Leg press, `legext` Leg extension, `legcurl` Leg curl. The gym has all five by default, home none. A gear list the user already saved is not changed: the new ones show as not owned until tapped.
- **Barbell loads:** `Equipment.barbell?: { bar; max; step }`, default 45 / 405 / 5 when unset. Steps run from the empty bar up. Plates per side, heaviest first, fewest plates, from 45, 25, 10, 5, 2.5 (1.25 only if the step needs it).
- **Machine loads:** `Equipment.machines?: Partial<Record<"legpress" | "legext" | "legcurl", { max; step }>>`. Defaults: leg press 500 by 10, the other two 200 by 10. An exercise uses the range of the first leg machine it needs; a machine exercise that names none uses 200 by 10. So the ladder depends on the exercise, not only its load kind.
- **Stored** per place: home in `state.equipment`, gym in `settings.gymWeights`. Defaults are never written on load.
- **Which past workouts count:** barbell works like dumbbell (own history per place, continuing from the other place the first time). Machine works like cable (same place only, with the "first time" line).
- **Setup** shows barbell and leg machine rows only when the selected place has that equipment.

| id | Name | Load | Needs (all) | Reps | Role | Start (lb) | Primary | Secondary |
|---|---|---|---|---|---|---|---|---|
| barbell-bench-press | Barbell bench press | barbell | bench, barbell, rack | 6–10 | compound | 65 | chest | triceps, front-delts |
| barbell-squat | Barbell back squat | barbell | barbell, rack | 6–10 | compound | 65 | quads, glutes | hamstrings, adductors, lower-back, abs |
| barbell-deadlift | Barbell deadlift | barbell | barbell | 5–8 | compound | 95 | glutes, hamstrings, lower-back | quads, traps, upper-back, forearms |
| barbell-row | Bent-over barbell row | barbell | barbell | 8–12 | compound | 65 | upper-back, lats | biceps, rear-delts, lower-back, forearms |
| barbell-ohp | Barbell overhead press | barbell | barbell, rack | 6–10 | compound | 45 | front-delts, side-delts | triceps, traps, abs |
| leg-press | Leg press | machine | legpress | 8–12 | compound | 90 | quads, glutes | hamstrings, adductors |
| leg-extension | Leg extension | machine | legext | 10–15 | accessory | 40 | quads | |
| leg-curl | Seated leg curl | machine | legcurl | 10–15 | accessory | 40 | hamstrings | calves |
| leg-press-calf-raise | Leg press calf raise | machine | legpress | 10–15 | accessory | 90 | calves | |

All are 3 sets, measured in reps, with the default rest for their role, in `catalogExercises()`.

## Acceptance criteria

- [x] All nine offered with the right labels: first at the gym, in the "needs equipment" group at home
- [x] Targets, stepping up, warm-up sets, last time, progress chart and past sets work for both new load kinds, at both places; tested through the engine
- [x] The barbell shows plates per side (or an empty bar) in the workout and on the rest screen
- [x] Each leg machine steps through its own range
- [x] Your own exercises can use both new weight types
- [x] Opening older data writes nothing new; saved gear lists and gym weights are kept
- [x] Three correct, safe form cues each, in English and Chinese, including safety arms or a spotter for bench press and squat
- [x] Animations clear at start and end of the rep, full and compact; existing figures render exactly as before
- [x] No horizontal scroll at 360 px in English and Chinese
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
