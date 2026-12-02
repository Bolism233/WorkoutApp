# WorkoutApp

Personal phone-first workout tracker, published as a private Claude artifact.

## Agent skills

### Issue tracker

Local markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context. The glossary currently lives in `.scratch/workout-app-v1/spec.md` (Glossary section).

## Pointers

- Toolchain: run `. .tools/env.sh` first (Node 26 and npm 12, stored on S:). Never install anything to C:.
- Design rules: `design-skills/README.md`. Read the relevant skill before building or changing UI.
