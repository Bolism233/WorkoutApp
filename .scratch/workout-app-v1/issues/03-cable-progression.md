# 03: Targets, double progression and plate helper (cable)

**What to build:** Each cable exercise shows what the user did last time and today's target. A one-tap log records a set that hit the target exactly; an adjust control handles the rest. Once every working set reaches the top of the rep range, the next target moves one step up the cable load ladder and back to the bottom of the range. The plate helper shows which plates to load.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The cable load ladder is derived from the plate set: 10–200 lb in 5 lb steps, excluding 5 and 195 (tested)
- [ ] The plate helper picks the fewest-plates combination, e.g. 65 = 25 + 25 + 15 (tested)
- [ ] Double progression tested: all sets hit the top of the range → next step at the bottom of the range; a miss → same load
- [ ] Targets are recomputed from history, not stored
- [ ] The workout screen shows last time, target and plate helper in large readable type; one-tap log works

Spec: `.scratch/workout-app-v1/spec.md`
