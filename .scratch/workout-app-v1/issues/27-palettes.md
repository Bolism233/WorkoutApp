# 27: Six palettes, light and dark

**What to build:** A palette picker in Setup with six palettes (Warm, Monochrome, Muted, Sage, Harbor, Rosewood), modelled on the user's other app. Each palette has a light and a dark version; a Light / Dark / System switch picks which, and System follows the phone's setting. It replaces the three dark-only theme presets and the custom accent colour.

**Blocked by:** none

**Status:** done

## Decisions (agreed with the user 2026-12-26)

- **Follows the phone.** At first there was no Light/Dark/System switch: the app had none, so each palette followed the system setting and changed the moment the phone did. The status bar colour follows too.
- **Light / Dark / System switch added (2026-12-26, the user asked).** In the Palette card, above the palettes. Default System. Kept on the phone only, in localStorage `wk.mode.v1`. Light or Dark fixes the colours whatever the phone says; the previews show the chosen mode.
- **Saved on the phone only**, in localStorage `wk.palette.v1` (default `warm`). Not synced, not in backups. The old `settings.theme` and `settings.accent` stay in stored data untouched and are no longer read, so stored data and backups keep their shape.
- **Custom accent colour dropped**: a self-picked colour can't be kept readable in both modes and would undo the one-accent rule.
- **Warm light keeps paper-coloured text on its amber button** (2.6:1), the one known exception the user accepted. The amber is also 2.6:1 against light paper, so the timer ring and progress dots are a little faint there.

### Design rules (from the user)

- One accent per palette, used sparingly: primary button, the single most important highlight, progress meters. Everything else is ink on paper. No gradients, no glass effects.
- Where the accent shares a hue with another role, that role moves to another hue (Sage's secondary is ochre, Harbor's links teal, Rosewood's danger orange-red).
- Danger is always a red, Monochrome included.
- Ink, links and danger are at least 4.5:1 on paper; paper-coloured text on the accent at least 4.5:1 (except Warm light); the two calendar fills at least 3:1 against paper and each other. `test/palettes.test.ts` checks all of it.

### Where each role is used

| Role | CSS variable | Where |
|---|---|---|
| paper | `--bg` | Page background, status bar |
| paperDeep | `--raised` | Normal buttons, segmented switches, steppers, inputs |
| card | `--card`, `--deep` | Cards; floating bars (tabs, rest bar, toasts, save bar, chart tooltip) |
| ink | `--t1` | Main text, set numbers, equipment drawings |
| inkSoft | `--t2` | Secondary text, section labels, helper notes, tab names |
| inkFaint | `--t3` | Dates, chart axis, finished items, decorative marks only (2.4:1 on light paper) |
| rule | `--rule`, `--line` (`--line2` is rule mixed toward inkFaint) | Borders, dividers |
| manna | `--acc` | Primary button, rest rings, workout progress dots, progress chart line, toggles when on, warm-up checkboxes, primary muscles on an exercise diagram, the "feel it here" glow on stretch figures |
| mannaSoft | `--acc-soft` | Selected chips, secondary muscles (mixed with the accent), equipment tags that are on, the selected routine, the Resume card, the mat under stretch figures |
| olive | `--olive` | Cable and band lines in exercise drawings |
| calendarSome / calendarAll | `--cal-some`, `--cal-all` | Home's weekly-load body map: level 2 and level 4, with levels 1 and 3 blended |
| sky | `--link` | The Undo action on toasts |
| danger | `--bad` | Delete buttons, errors, the offline dot |
| success | `--ok` | Target hit, the "up" note, rest-over time, the synced dot |
| (paper) | `--on-acc` | Text and toggle knobs on the accent |

The illustrated man on stretch figures keeps his own skin and clothes colours in every palette, and the darker far-side limbs. His tie, formerly the accent, now matches his collar.

### The picker

- Setup, where the Theme card was. Label "Palette". Three per row at phone width.
- Each palette is shown as a tiny preview in its own colours for the current mode: paper ground, an ink line, a softer line, an accent pill, a secondary dot; the name underneath. The selected card has a border in the current accent.
- Above the palettes, an "Appearance" switch: Light, Dark, System.
- A note under the palettes: "System follows your phone's light or dark setting."

### Code

- `src/ui/theme.ts`: `PALETTES` (the role tables), `paletteCss()`, `applyPalette()`, `loadPalette()`, `savePalette()`, `loadMode()`, `saveMode()`, `contrast()`, `hue()`.
- `src/ui/styles.css`: Warm light as the fallback before the script runs; `color-scheme: light dark`; the old preset blocks and `backdrop-filter` blur are gone.

## Acceptance criteria

- [x] Six palettes, light and dark, follow the phone's setting
- [x] Light / Dark / System switch, remembered on the phone
- [x] Picker in Setup with previews in each palette's own colours, three per row, selected card outlined in the current accent
- [x] Choice kept on the phone across reloads; stored data and backups unchanged
- [x] Contrast and danger-is-red rules checked by tests
- [x] Every screen checked in a browser in light and dark
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
