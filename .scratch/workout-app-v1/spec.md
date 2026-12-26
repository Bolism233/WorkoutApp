# Spec: Workout App v1

**Status:** ready-for-agent
**Tracker:** local markdown (`.scratch/workout-app-v1/`)
**Date:** 2026-12-02

## Problem Statement

I train at home with a plate-loaded cable machine, bands, adjustable dumbbells, a weighted vest and bodyweight, mostly back and functional work. I've trained on and off, never consistently, and I chase bigger weights without a system for when to go up. Generic workout apps assume a gym, fixed weekdays, and small even weight jumps, none of which match my equipment or my schedule. I keep losing track of what I lifted last time, so every session starts with guessing.

## Solution

A private, phone-first web app I open on my OnePlus 13 during workouts. I keep my routines in it as a rotation (A → B → C), and it always shows me the next workout whatever the day. For every exercise it shows what I did last time and today's target. Targets come from double progression, built around my real equipment: which plates to load on the cable, which band, how many vest bars. Logging a set is one tap, a rest timer starts on its own and vibrates when rest is over, and nothing I log is ever lost. History and one progress chart per exercise show I'm getting stronger. It looks calm, dark and low-saturation, with numbers I can read from arm's length, not like an AI template.

## Glossary

- **Exercise**: a movement with a load kind, a rep range (or a time target for holds/carries), a rest time and an optional warm-up role.
- **Load kind**: how an exercise's resistance is measured. One of: *cable* (lb loaded on the plate stack), *dumbbell* (lb per hand), *band* (a band level), *vest* (vest bars, 4 lb each), *barbell* (total lb, bar included), *machine* (lb set on a leg machine), *bodyweight* (no load). Vest and bodyweight exercises may also be reps-only or timed.
- **Equipment profile**: the user's actual gear. Cable plates 4 × 10, 4 × 15 and 4 × 25 lb (200 lb total). Dumbbells adjustable up to 35 lb each. Vest: 10 bars × 4 lb (0–40 lb). Bands, light to heavy: Red (15–35 lb), Black (25–65 lb), Purple (35–85 lb), Green (50–125 lb). This is the home gear. The gym has its own dumbbell range and cable stack (defaults: dumbbells 5–100 lb by 5, stack up to 200 lb by 10, no plates), changed in Setup. Bands and vest are the same in both places. Each place also has a barbell (default 45 lb bar, up to 405 lb in 5 lb steps) and a weight range for each leg machine (leg press up to 500 lb, leg extension and leg curl up to 200 lb, all by 10).
- **Routine**: a named, ordered list of exercises and supersets, e.g. "A · Back & Pull".
- **Rotation**: the ordered cycle of routines. The **next workout** is the routine after the last one finished.
- **Superset**: 2–3 exercises done back to back. Rest starts only after the last one in the group.
- **Workout**: one session of a routine: started, sets logged, then finished, or closed as incomplete.
- **Set**: one logged effort: load, reps or seconds, and a warm-up flag.
- **Target**: what the app suggests for an exercise today (load + rep or time goal).
- **Double progression**: stay at a load until every working set reaches the top of the rep range, then step up to the next load and start again at the bottom of the range.
- **Load ladder**: the ordered list of loads an exercise can step through with the equipment profile: cable sums the plates can make, dumbbell weights up to 35, band levels, vest bar counts.
- **Plate helper**: shows which cable plates make a load (e.g. 65 = 25 + 25 + 15).
- **Ramp-up sets**: warm-up sets suggested before the first heavy exercise of a workout (about 50% × 8, then about 75% × 4, rounded onto the load ladder).
- **Warm-up checklist**: a short, unlogged general warm-up shown at the start of a workout, specific to the routine.
- **Palette**: one of six named colour sets (Warm, Monochrome, Muted, Sage, Harbor, Rosewood), each with a light and a dark version, chosen by a Light / Dark / System switch (System follows the phone). One accent per palette. Both choices kept on the phone only. Replaced the three dark theme presets and the custom accent (ticket 27).
- **Gear**: a piece of equipment a place can have: cable, row machine, bench, dumbbells, bands, vest, pull-up bar, barbell, rack, leg press, leg extension, leg curl. A sturdy box or step counts as a bench. An exercise needs all of its gear, or any one of it.
- **Stretch plan**: three or four stretches for one body area (or the full-body set), each held for the chosen time (20–60 s, 30 by default), on each side where it has sides, with a 5 s get ready before each hold. Not logged.
- **Place**: where you are training, Home or Gym. Each place has its own list of gear; exercises you can do at the current place are listed first when picking one. Every workout records where it was done (none recorded means Home). Cable and machine targets count only workouts at the same place; dumbbell and barbell targets too, carrying on from the other place when there are none here; bands, vest and bodyweight count every workout.

## User Stories

### Routines and rotation
1. As the lifter, I want the app to come with a starter A/B/C rotation (A · Back & Pull, B · Functional Lower & Core, C · Push + Back Accessory), so that I can train today without setting anything up.
2. As the lifter, I want to create, rename, reorder and delete routines, so that the rotation matches how I train.
3. As the lifter, I want to add, remove and reorder exercises in a routine, so that I can tailor each workout.
4. As the lifter, I want to set each exercise's load kind, rep range (or time target), number of sets and rest time, so that targets and timers fit that exercise.
5. As the lifter, I want to group 2–3 exercises into a superset, so that the app follows how I do functional circuits.
6. As the lifter, I want to pick exercises from a starter library built around my equipment, or add my own, so that I'm not limited to a gym's exercise list.
7. As the lifter, I want the home screen to show my next workout in the rotation, so that missing a day never breaks the plan.
8. As the lifter, I want to start a different routine than the suggested one when I choose to, so that I stay in control.

### Targets and progression
9. As the lifter, I want each exercise to show what I did last time, set by set, so that I don't have to remember.
10. As the lifter, I want each exercise to show today's target, so that I know exactly what to attempt.
11. As the lifter, I want the target to move up a step on the load ladder once I hit the top of the rep range on every working set, so that I progress on a clear rule.
12. As the lifter, I want the target to stay the same when I fall short, so that I keep working at that load until I own it.
13. As the lifter, I want cable targets to be only loads my plates can actually make, in 5 lb steps from 10 to 200, so that the suggestion is always loadable.
14. As the lifter, I want a plate helper that shows which plates to load for a cable target, so that I don't do math mid-workout.
15. As the lifter, I want band exercises to progress by band level (Red → Black → Purple → Green), with the lb range shown next to the color, so that I know when to switch bands.
16. As the lifter, I want vest exercises to progress by adding 4 lb bars, up to 10 bars, so that targets match my vest.
17. As the lifter, I want dumbbell exercises to progress up to 35 lb, so that targets match my dumbbells.
18. As the lifter, I want the app to suggest more reps, an extra set, or a harder variation once an exercise is at the top of its load ladder, so that I keep progressing when the equipment runs out.
19. As the lifter, I want timed exercises (holds, carries) to progress by adding seconds, so that they progress too.
20. As the lifter, I want warm-up sets to be left out of progression, so that light sets never count as missed reps.

### Warm-up
21. As the lifter, I want a short warm-up checklist for the routine at the start of each workout, so that I warm up properly without logging it.
22. As the lifter, I want ramp-up sets suggested before the first heavy exercise, rounded to loads I can make, so that I'm ready for my heaviest lift.
23. As the lifter, I want ramp-up sets tagged as warm-ups automatically, so that they don't affect progress.
24. As the lifter, I want to turn the warm-up checklist and ramp-up sets on or off in settings, so that I can skip them when I warmed up another way.

### During a workout
25. As the lifter, I want one exercise in focus at a time, with its target and last time large and readable, so that I can use the app mid-set from arm's length.
26. As the lifter, I want to log a set in one tap when I hit the target exactly, so that logging never slows me down.
27. As the lifter, I want to adjust the load and reps (or seconds) before logging when I didn't hit the target exactly, so that the log is honest.
28. As the lifter, I want the rest timer to start on its own after I log a set (after the last exercise of a superset), so that I don't have to start it.
29. As the lifter, I want the phone to vibrate when rest is over, so that I can put the phone down between sets.
30. As the lifter, I want to add or subtract time from a running rest timer, or skip it, so that I can rest as long as I actually need.
31. As the lifter, I want the screen to stay awake during a workout, so that the timer and log are visible without unlocking.
32. As the lifter, I want to skip an exercise for today, so that pain or setup doesn't block the rest of the workout, and so that the skip never counts against progression.
33. As the lifter, I want to swap an exercise for another one just for today, so that I can adapt without changing my routine.
34. As the lifter, I want to finish a workout and see a summary (sets done, loads moved up, time taken), so that I know how it went.
35. As the lifter, I want every set saved on my phone the moment I log it, so that a weak signal or a dead battery never loses a set.
36. As the lifter, I want a "Resume workout" prompt when I reopen the app mid-workout, so that I can continue where I left off.
37. As the lifter, I want a workout left unfinished for more than 12 hours to be closed as incomplete, keeping its sets, so that a forgotten workout doesn't block the next one.

### History and progress
38. As the lifter, I want a list of past workouts with date, routine and duration, so that I can see my consistency.
39. As the lifter, I want to open a past workout and see every set, so that I can review it.
40. As the lifter, I want to edit or delete any set in a past workout, so that a typo (150 instead of 50) can be fixed.
41. As the lifter, I want targets recalculated after I edit history, so that a typo never pushes my next target up or down.
42. As the lifter, I want a progress chart per exercise (best working load or reps over time, warm-ups excluded), so that I can see I'm getting stronger.

### Look, feel and settings
43. As the lifter, I want a low-saturation look with big numbers and one muted accent, so that the app is calm and readable, and doesn't look AI-generated.
44. As the lifter, I want 6 palettes, each in light and dark (my choice, or following my phone), so that I can pick a look I like (ticket 27; replaced the 3 dark presets).
45. ~~As the lifter, I want to change only the accent color of any preset.~~ Dropped in ticket 27: a self-picked accent can't be kept readable in both light and dark.
46. As the lifter, I want press feedback the instant I touch a button, so that the app feels native, not like a website.
47. As the lifter, I want to add the app to my home screen and open it full screen, so that it feels installed.
48. As the lifter, I want all weights in pounds, so that they match my plates, bars and bands.

### Data
49. As the lifter, I want my routines and history stored online in my private app, so that they survive clearing the browser or switching phones.
50. As the lifter, I want Claude to be able to read my logged data in a future chat, so that a later version can propose and adjust plans from my real history.
51. As the lifter, I want the app to keep working when it can't reach the online database, and sync once it can, so that the gym never depends on the network.

### Stretching
52. As the lifter, I want a Stretch tab where I pick the area that feels tight, on the body diagram or from a list, so that I get stretches for that area without searching.
53. As the lifter, I want each area's plan run as a guided timer, a countdown for each side with a buzz to switch or move on, so that I can stretch without watching a clock.
54. As the lifter, I want a full-body plan for after a workout, so that I can cool down in one go.

## Implementation Decisions

### Architecture
- **One engine module owns all workout logic.** It has a small command and query interface: get the next workout; get today's targets for a routine; start a workout; log, edit or delete a set; skip or swap an exercise; finish a workout; resume or auto-close an unfinished workout; edit routines. The UI only calls this interface and renders what it returns. It never computes targets itself.
- **Progression is a pure function** of (exercise settings, equipment profile, working-set history for that exercise). It is recomputed from history rather than stored, so editing or deleting a past set automatically recalculates targets.
- **The load ladder is derived from the equipment profile.** Cable ladder: every sum the plate set can make (10–200 lb in 5 lb steps, excluding 5 and 195). The plate helper picks the combination with the fewest plates. Dumbbell ladder: increments up to 35 lb; the exact steps of the adjustable dumbbells default to 5 lb and are editable in the equipment profile. Band ladder: Red → Black → Purple → Green. Vest ladder: 0–10 bars.
- **Double progression rule:** a working set "hits" when reps ≥ the top of the range at the target load. All working sets hit → the next target is the next ladder step at the bottom of the range. Otherwise → same load, aiming to beat last time's reps. At the top of the ladder → reps or sets go up, and a "harder variation" hint is shown. Timed exercises add seconds (5 s steps) instead. Warm-up, skipped and swapped-in sets are ignored for progression.
- **Ramp-up sets** apply only to the first exercise in a workout with a load kind other than bodyweight: about 50% × 8 and about 75% × 4 of the target, each rounded down onto the load ladder, collapsing duplicates.
- **Workout lifecycle:** `planned → in-progress → finished`, or `in-progress → incomplete` when the last activity is more than 12 h old. That check runs when the app opens. Only one workout can be in progress at a time.
- **Storage is local-first.** Every command writes to on-device storage immediately, then syncs to the artifact's database in the background. If the database is unavailable (signed out, offline), the app keeps working locally and syncs later. Conflict policy for a single user: last write wins, per record.
- **Online database:** the artifact's `db` capability, under an owner-only path (read and write: owner), so the data stays private while Claude, acting for the owner, can read it in later chats. Records: equipment profile, exercises, routines + rotation order, workouts with their sets, settings (theme and accent, no longer used since ticket 27 but kept as stored; warm-up toggles, rest defaults). The database starts empty; the app seeds the starter rotation and equipment profile on first run if it finds none.
- **Rest defaults:** 90 s for compound exercises, 60 s for accessories, 45 s for carries and holds; editable per exercise. Vibration uses the browser's vibration feature (supported on Android Chrome). Screen-awake uses the browser's wake-lock feature during an in-progress workout.

### Stack and delivery
- TypeScript, with a light component UI library (Preact) for the screens. One self-contained HTML file is built with esbuild and published as a private Claude artifact.
- The source lives in `S:\CodingProject\WorkoutApp`. Node 26 and npm 12 run from the project's own `.tools` folder; nothing is installed on C:.
- PWA-style: manifest and icons so "Add to Home screen" opens full screen; `theme-color` matches the paper colour of the active palette in the current light or dark mode.

### Design
- Before any screen is built, run the Unslop direction step (product, character, world, moments, signature) and get the user's approval, along with the 3 preset palettes (since replaced by six light/dark palettes, ticket 27).
- Apply the design skills in `design-skills/`: the **mobile-native** baseline (viewport-fit, safe areas, 16 px inputs, no tap highlight, `:active` press feedback, `100dvh` shell, gated hover), **animate** and **emil-design-eng** for motion (press scale about 0.97 at 100–160 ms ease-out, rest-ring motion, no animation on high-frequency actions, reduced-motion respected), and **unslop** to audit each screen after it's built.
- Color: see ticket 27 for the palette roles and where each is used. One accent per palette, used sparingly; everything else is ink on paper. Body text, links and danger stay at WCAG AA (4.5:1) on paper. No gradients, glass effects, glows or emoji labels.

### Screens
- **Home:** the next workout card (routine name, exercise preview, Start), a Resume banner when a workout is in progress, and entry points to history and routines.
- **Workout:** the warm-up checklist, then one exercise or superset in focus (target, last time, plate helper or band/vest hint, set rows, a one-tap log button, an adjust control), the rest timer, skip/swap, and Finish.
- **Summary:** after finishing.
- **History:** a list of past workouts → workout detail with editable sets; a per-exercise progress chart.
- **Routines:** rotation order, a routine editor (exercises, supersets, per-exercise settings), and the exercise library.
- **Stretch:** pick an area (body diagram or list, plus Full body) → its plan (stretches, tips, demo links, hold length) → the guided timer. Nothing is saved to History. See ticket 25.
- **Settings:** palette (on this phone only), warm-up toggles, rest defaults, equipment profile.

## Testing Decisions

- **One seam: the engine's command and query interface**, run against an in-memory storage fake. Tests drive it the way the UI does and check only what it returns. They don't check internal state or how targets are computed.
- A good test reads like a training scenario: "12/12/12 at 60 lb cable with an 8–12 range → next target 65 lb × 8, plates 25 + 25 + 15".
- Covered behavior:
  - the progression rule for every load kind
  - top-of-ladder behavior
  - timed progression
  - warm-up, skip and swap exclusion
  - load ladder and plate helper (including the impossible 5 and 195)
  - ramp-up rounding
  - rotation's next workout
  - supersets and when rest starts
  - resume
  - the 12 h auto-close
  - editing or deleting history recalculating targets
  - first-run seeding
  - local-first sync (writes succeed with the database unavailable and sync later)
- UI is not unit-tested. It's checked by rendering the built page in headless Chrome at phone size and reviewing screenshots, and by the user on the OnePlus 13. Mobile-native details (vibration, wake lock, safe areas) can only be confirmed on the phone.
- Test runner: Vitest. There's no prior art in this repo; this spec establishes the pattern.

## Out of Scope

- The app generating or proposing plans (the future "app proposes → user adjusts → app tracks" flow)
- Personal-record badges, streaks and weekly targets
- Bodyweight logging and total-load maths
- Fully custom themes and high-contrast presets (light mode arrived with ticket 27)
- Kilograms
- Cardio distance tracking
- Native app (Expo), app-store release and lock-screen notifications
- Multi-user and sharing

## Further Notes

- The cable machine's pulley ratio is unknown. Loads are logged as loaded on the stack, which keeps them consistent over time.
- On a phone, the app needs the user to be signed in to Claude in the browser for online sync. Local-first storage covers the gaps.
- The design skills' full copies live in `design-skills/`. They're reference material read during implementation, not code.
