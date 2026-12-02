# 12: Final polish pass

**What to build:** Every screen gets an Unslop audit and a mobile-native review, with fixes applied, so the app reads as designed rather than generated. The user gets a short on-phone checklist for the things only hardware can confirm.

**Blocked by:** 03, 04, 05, 06, 07, 08, 09, 10, 11

**Status:** in-progress

- [ ] Unslop audit for each screen, with findings fixed
- [ ] mobile-native Never Ship table checked
- [ ] emil-design-eng review of press states, durations and easing
- [ ] Phone checklist handed to the user: vibration, wake lock, notch and safe areas, keyboard, home-screen install
- [ ] Full test suite green; final artifact published

Spec: `.scratch/workout-app-v1/spec.md`

**Notes:** Review fixes applied (code-review, both axes). Remaining: phone checklist with the user; Repeated Switches on load kind noted as a refactor candidate.
