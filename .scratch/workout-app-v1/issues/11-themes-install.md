# 11: Themes and home-screen install

**What to build:** The user picks one of the 3 presets in settings and can change just its accent color. The app can be added to the home screen and opens full screen, with the status bar color matching the active theme.

**Blocked by:** 01, 02

**Status:** done

- [x] Theme switcher with 3 presets plus an accent picker; the choice persists
- [x] Accent picker keeps contrast readable (rejects or adjusts colors that fail AA on the surfaces)
- [ ] Manifest and icons; standalone display (not possible inside an artifact, see notes); theme-color follows the active preset
- [ ] Verified on the OnePlus 13: Add to Home screen opens full screen

Spec: `.scratch/workout-app-v1/spec.md`

**Notes:** Limitation: the app runs inside Claude's artifact frame, so a web-app manifest can't be applied. Chrome's Add to Home screen gives a shortcut that opens the artifact page; it is not a standalone install. Confirm on the phone.
