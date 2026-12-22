# 20: Home or gym, and what each has

**What to build:** Say where you are (Home or Gym) and which equipment each place has. Every exercise carries labels for the equipment it uses; a label is lit when the current place has it and dark when it doesn't. When picking an exercise, the ones you can do here come first.

**Blocked by:** 09, 18

**Status:** done

## Decisions

- **Gear** (`GEAR` in `types.ts`, in this order): `cable` Cable, `row` Row machine, `bench` Bench, `dumbbell` Dumbbells, `band` Bands, `vest` Vest, `bar` Pull-up bar. A sturdy box or step counts as a bench.
- **Place**: `home` or `gym`, exactly these two. Stored in `Settings` as optional `place` and `gear` (per place). Unset means the default, and defaults are **never written on load**: a write on load changes the config fingerprint and stamps it as newer, so a stale phone could overwrite the online copy.
- **Defaults:** Home has everything except the row machine (routines B and C already use a step and a bar). Gym has cable, row machine, bench, dumbbells, pull-up bar.
- **What an exercise needs:** optional `gear: { items: Gear[]; match: "all" | "any" }`. `gearOf(ex)` resolves it: the exercise's own `gear`; else the built-in table by id, if its load kind is still the built-in one; else from the load kind (bodyweight needs nothing). Stored exercises are not rewritten.
- **Built-in table** (only where the load kind isn't enough): seated cable row = any of cable, row machine. Vest step-up = all of vest, bench. Incline and decline push-up = bench. Pull-up, chin-up, dead hang = pull-up bar. Push-up, wide, diamond and archer push-up, plank = nothing (the vest is optional). Deficit push-up = dumbbells.
- **Order in the picker:** exercises you can do here, in the usual groups, then one last group for the rest.
- **Not in this ticket:** separate weights per place (the dumbbell limit and cable plates stay shared), new gym exercises, custom places.

## Acceptance criteria

- [x] Engine: `place()`, `gearAt(place)`, `setPlace`, `toggleGear(place, gear)`, `pickList()`; tested through the engine
- [x] Opening the app with older data doesn't change the stored settings; a backup from before this feature keeps the places already set
- [x] Setup has a "Where you train" card: Home/Gym switch and equipment chips for that place
- [x] Picker (routine editor, swap for today, past workout) has the Home/Gym switch, labels on each exercise, and the order above
- [x] Routine editor rows show the labels
- [x] Exercise form can set the equipment, and "all needed" or "any one" when there are two or more
- [x] Lit or dark is also said to screen readers, not only shown by color
- [x] Search finds exercises by equipment name in either language
- [x] No horizontal scroll at 360 px, in English and Chinese
- [x] Chinese for all new text
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
