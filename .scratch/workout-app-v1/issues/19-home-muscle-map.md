# 19: Muscle map on Today

**What to build:** The "Next in your rotation" card shows a body diagram beside the exercise list. Muscles are shaded in 4 steps of the accent by how many sets the routine gives them (a primary muscle counts 1 per set, a secondary one 0.5). The body starts on the side (front or back) with more load; a Front/Back switch sits under it. Tap a muscle: it is outlined, named under the body, and the exercises that work it are highlighted (the rest dim). Tap an exercise: the body shows only its muscles (primary strong, secondary light) and turns to the side with its primary muscles. Tap the same thing again or empty space in the card to clear. Starting a workout ignores the selection. Also fixes dates showing in the phone's language when the app is set to English.

**Blocked by:** 03

**Status:** done

- [x] `home().next` lists `exercises` (id, name, sets, primary, secondary) in order and `muscleLoad`, tested through the engine
- [x] Muscle map refactored so the body takes a per-muscle class, a selected muscle and a tap handler; the How-to map looks the same
- [x] Enlarged invisible tap areas for small muscles; muscle shapes are keyboard focusable
- [x] Exercise rows are buttons with `aria-pressed`; no hover-only states; fades are 150-200 ms and off under reduced motion
- [x] No horizontal scroll at 360 px
- [x] `locale()` returns `en-US` for English so dates follow the app language
- [x] Chinese for all new text
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
