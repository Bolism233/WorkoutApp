# Workout Tracker

A phone-first workout tracker for home training. It tells you what to lift today based on what you did last time, using the weight steps your own equipment can actually make.

**Live app:** [Workout App](https://claude.ai/artifact/UT6oPZuoUynhxGG9VRqDHd)

I use it every day on an Android phone with a plate-loaded cable machine, adjustable dumbbells, a weighted vest, resistance bands and bodyweight.

## Features

- **Smart targets.** Double progression: stay at a weight until every set reaches the top of the rep range, then step up. Steps match the real equipment (cable plate combinations, band levels, vest bars, dumbbell increments), and a plate helper shows what to load.
- **Routine rotation.** A → B → C, always showing the next workout whatever the day. Routines are editable, with supersets and starter presets; edits stay a draft until saved.
- **Workout flow.** One exercise at a time, one-tap set logging, an automatic rest timer with vibration, warm-ups, ramp-up sets, and skipping or swapping an exercise for the day.
- **History and progress.** Past workouts, editing and back-filling sets, and a progress chart per exercise.
- **Muscle map.** An interactive body diagram shows which muscles today's workout trains; tapping a muscle highlights the exercises that work it.
- **How-to.** Stick-figure animations of each movement.
- **Offline-first sync.** Works without a connection and syncs to an online store, merging two devices without losing data. Backups use a compressed format with a length check and checksum, so a cut-off paste is detected instead of silently losing data.
- **Polish.** Three dark themes with a custom accent colour, and an English or Simplified Chinese interface.

## How it was built

I designed and directed the product, and built it with Claude Code as an AI coding partner. My part:

- writing the spec, user stories and tickets (see [`.scratch/workout-app-v1/`](.scratch/workout-app-v1/)), following a structured process: idea, interview, spec, tickets, build, review
- making the design and feature decisions
- testing every release on a real phone and reporting bugs

## Architecture

- **Stack:** TypeScript, Preact, esbuild, Vitest. The build produces one self-contained HTML file.
- **Engine:** all workout logic lives in a pure module behind one interface, `createEngine(store, clock)`, in [`src/engine/`](src/engine/). The UI in [`src/ui/`](src/ui/) only talks to that interface.
- **Sync:** local-first storage, merged per record with last-write-wins; deleted records keep a marker so deletions also sync between devices.
- **Tests:** 130 tests in [`test/`](test/) drive the engine the way a user would, against an in-memory store.
- **Guardrail:** a pre-commit hook runs type checking, the full test suite and the build, and blocks the commit if any of them fail.

About 4,500 lines of app code and 1,500 lines of tests.

## Run it locally

Requires Node 26 or newer.

```sh
npm ci
npm run check   # type check, tests, build
```

Then open `dist/index.html` in a browser. Outside the live app, data is saved in the browser's local storage.

## Third-party material

The design guidance in `design-skills/` and `.claude/skills/` comes from [emilkowalski/skills](https://github.com/emilkowalski/skills) (MIT) and [heydamir/unslop](https://github.com/heydamir/unslop) (CC BY 4.0); each folder keeps its license. The TDD references in `docs/agents/skills/` come from [mattpocock/skills](https://github.com/mattpocock/skills).
