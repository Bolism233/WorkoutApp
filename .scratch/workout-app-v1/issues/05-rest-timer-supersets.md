# 05: Rest timer and supersets

**What to build:** After a set is logged, the rest timer starts on its own using that exercise's rest time. In a superset, it starts only after the last exercise in the group. The user can add or subtract time or skip. When rest ends the phone vibrates. The screen stays awake while a workout is in progress.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Engine tests: the rest-start rule for single exercises and for supersets of 2–3
- [ ] Rest defaults: 90 s compound, 60 s accessory, 45 s carries/holds
- [ ] Timer controls: +15 s / −15 s / skip
- [ ] Vibration at rest end (browser vibration API); screen wake lock during a workout, released at finish
- [ ] Rest ring motion follows the animate skill (no motion when reduced motion is set)
- [ ] Verified on the OnePlus 13: vibration and wake lock

Spec: `.scratch/workout-app-v1/spec.md`
