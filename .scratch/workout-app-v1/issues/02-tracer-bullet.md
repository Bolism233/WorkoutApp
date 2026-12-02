# 02: Tracer bullet: start a workout, log a set, finish

**What to build:** The first usable version on the phone. On first run the app seeds the equipment profile and the starter A/B/C rotation. The home screen shows the next workout; the user starts it, logs sets by entering load and reps, and finishes; the rotation advances to the next routine. Everything is saved locally on the device. Sets up the project build (one self-contained HTML file), the test runner, the engine's command/query interface with an in-memory storage fake, the mobile-native baseline, and publishing as a private artifact.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Toolchain runs from the project's .tools folder; nothing is installed to C:
- [ ] Engine interface exists: next workout, start workout, log set, finish workout; the UI calls only this interface
- [ ] First run seeds the equipment profile and the A/B/C rotation; a second run does not re-seed
- [ ] Finishing workout A makes B the next workout; tests cover the rotation, including wrap-around C → A
- [ ] Logged sets survive a page reload (local storage)
- [ ] Mobile-native baseline applied (viewport-fit, safe areas, 16 px inputs, no tap highlight, :active feedback, 100dvh shell)
- [ ] Built page published as a private artifact and opened on the OnePlus 13

Spec: `.scratch/workout-app-v1/spec.md`
