# 21: Separate weights for home and gym

**What to build:** The gym has its own dumbbell range and cable stack, and cable and dumbbell exercises keep separate targets and progress for each place. Every workout knows where it was done.

**Blocked by:** 20

**Status:** done

## Decisions

- **Where a workout was done:** optional `place` on `Workout`, set when it starts. Missing means home (everything logged before this ticket).
- **`place()`** is the place of the workout in progress if there is one, else the setting. `setPlace` changes the setting and also moves the workout in progress. It writes only what actually differs.
- **Gym weights:** optional `settings.gymWeights: { dumbbell?, cableStack? }`. Defaults, never written on load: dumbbells 5–100 lb by 5, cable stack up to 200 lb by 10. Home keeps `state.equipment`. Bands and vest are the same gear in both places, so they stay shared.
- **Cable stack:** `Equipment.cableStack?: { max; step }`. When set, the cable ladder is step, 2 × step, … up to max, and there are no plates to show.
- **Which past workouts count for a target:**
  - cable: only those at the same place (50 lb on one machine isn't 50 lb on another). With none there yet, start from the exercise's starting load and say it is the first time here.
  - dumbbell: those at the same place; with none there yet, continue from the other place (a 25 lb dumbbell weighs the same anywhere).
  - band, vest, bodyweight: all of them.
- **Progress chart:** cable and dumbbell exercises with workouts in both places get a Home/Gym switch.
- **Not in this ticket:** new gym exercises, custom places.

## Acceptance criteria

- [x] Targets, last time, warm-up sets, "moving up" and adding past sets all use the workout's own place; tested through the engine
- [x] Alternating home and gym never pulls either one's targets back
- [x] Opening older data writes nothing new to the settings; an older backup keeps the gym weights already set
- [x] Today has the Home/Gym switch above Start workout, and the workout's More menu has it too
- [x] Setup shows the weights of the selected place, right under "Where you train"
- [x] A past workout shows its place and it can be corrected; logging a past workout asks for the place
- [x] The picker inside a past workout uses that workout's place and doesn't change where you are now
- [x] Changing place in the middle of an exercise updates the suggested load
- [x] Chinese for all new text; no horizontal scroll at 360 px
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
