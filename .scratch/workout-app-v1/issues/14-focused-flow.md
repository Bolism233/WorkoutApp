# 14: Focused workout flow and interface motion

**What to build:** The workout becomes a series of stages shown one at a time: warm-up, each exercise or superset, then finish, with a progress bar on top. Rest between sets takes the whole screen and previews the next set and any equipment change. After an exercise's last set the app moves on by itself. An Upcoming sheet lists every stage, and tapping one jumps there; a back arrow returns to earlier stages to fix sets. Ramp-up sets are the first steps of the first heavy exercise. The interface animates: sheets slide in and out, stages slide in the direction you move, logged sets pop in, and a light haptic confirms each log.

**Blocked by:** 05, 06, 07

**Status:** done

- [x] Warm-up stage with Start lifting and Skip warm-up
- [x] One exercise per stage; supersets as one stage with A/B tabs and round count
- [x] Full-screen rest with up-next set and setup hint (plates, band, vest, dumbbells, or "Same setup")
- [x] Auto-advance after an exercise's last set; jump from the Upcoming sheet; back arrow
- [x] Set dots; tap a logged set to edit it
- [x] Motion follows the animate skill (transform and opacity, strong ease-out, drawer curve for sheets, reduced-motion fallback)
- [ ] Feel-check on the OnePlus 13

**Notes:** Requested by the user after v1. Decisions: full-screen rest, auto-advance, out-of-order jumps, back arrow, skip warm-up.
