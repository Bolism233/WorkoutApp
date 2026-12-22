# WorkoutApp

Personal phone-first workout tracker (OnePlus 13, Android). Home training: plate-loaded cable, adjustable dumbbells, weighted vest, bands, bodyweight. Focus: back and functional training. Pounds only.

## Start here (updated 2026-12-03)

The app is built and in daily use. Everything below is the current state.

- **Live app:** a public Claude artifact, "Workout App" (https://claude.ai/artifact/UT6oPZuoUynhxGG9VRqDHd). Slug `de4ba7f6-3923-4f9b-a8ad-3ec7cccafc74`, shared `public`, single file `index.html`; its data lives in the artifact's owner-only database, which a republish keeps. Claude Code (desktop app) publishes it directly with the claude-artifacts tools: `publish_files` with `dist/index.html` as `index.html`, `shared_live: "public"`, `artifact_title: "Workout App"`. Publishing updates the live app: follow the release rule under "Rules from the user". Before publishing, check with `get_artifact` that the live version is still the one last published, so nobody else's publish is overwritten.
- **State of `main` (2026-12-03):** last commit "Shrink backups: WKBK2 compressed format with length, report cut-off size". All 122 tests pass. Published to the live app.
- **Added 2026-12-03 (tickets 15–17):** add sets to a past workout and log a past workout (History); backup and restore (Setup); delete a workout (History).
- **Backup format:** `WKBK2:<length>:<base64 of deflate-raw JSON>:<checksum>`, codec in `src/engine/backup.ts`. Restore still accepts WKBK1 and raw JSON. The Claude Android app cut off long copies from the "Copy backup" button; WKBK2 shrinks the text about 3×. Whether it now fits is unconfirmed: if a paste is still cut off, the error says "Only X of Y characters", which gives the limit.
- **Workflow the user follows:** talk → grill-me → to-spec → to-tickets → implement → retro. The **retro has not been done yet** for v1.
- **Decided (2026-12-02):** How-to demo links stay as a YouTube search. No hand-picked videos. (Embedding is impossible anyway: the artifact sandbox blocks iframes.)
- **Added 2026-12-22 (ticket 20):** Home or Gym, the equipment each has (Setup), and equipment labels on exercises; the picker lists what you can do here first.
- **Added 2026-12-22 (ticket 21):** the gym has its own dumbbell range and cable stack, and cable and dumbbell targets and progress are kept separately for home and the gym.
- **Added 2026-12-22 (ticket 22):** sixteen common gym movements (bench, dumbbell, cable and row machine), offered in the pickers, not added to the library until picked.
- **Added 2026-12-22 (ticket 23):** five barbell lifts and four leg machine exercises, with two new weight types (barbell shows the plates for each side; each leg machine has its own range).
- **Added 2026-12-22 (ticket 24):** three arm presets (Arms, Quick arms, Arms and shoulders) in New routine.
- **Waiting on the user's phone check:** tickets 05, 11, 12, 14, 15, 16, 17, 20, 21, 22, 23, 24. Ticket 01's design was approved 2026-12-02.

## Rules from the user

- **Never install anything on C:** (low space). Tools, caches and node_modules stay on S:.
- Commit locally after each change.
- **Release without asking (decided 2026-12-17):** when a change is done, `npm run check` passes and it looks right in a browser check, push it, open a pull request, merge it into `main`, and publish it to the live app, all without asking. Then tell the user it is live and to refresh. Anything that fails the check, or looks wrong, is fixed first or reported, not released.
- The code is on GitHub (private): https://github.com/Bolism233/WorkoutApp, branch `main`. The user also edits from the phone with Claude Code on the web, so on this PC run `git pull` before starting work. Cloud sessions are Linux with none of `.tools/`: they need Node 26 or newer for `npm ci` and `npm run check` (older Node is refused); they ship Node 22, so install Node 26 with nvm outside the repo (e.g. `/opt/nvm`). For a headless-browser check there, use Playwright with `executablePath: '/opt/pw-browsers/chromium'`.
- Implementation goes to Sonnet 5.5 subagents (Agent tool, `model: sonnet`), once the implementation details are settled. Settle the details first, then hand over a precise brief.
- Explain in plain, non-technical terms, with no jargon or unexplained acronyms.
- Short replies: answer or result first, then only what the user needs to act on it. Open with the substance and end when it's said. Keep full, plain sentences: clipped "caveman" English would break the rule above.

## Toolchain

- `.tools/` holds a **Linux** Node 26 used by the chat's Linux VM. It does not run on Windows.
- On Windows: portable Node 26 in `.tools/node-win`, npm cache in `.tools/npm-cache-win` (already set in the user's npm config). Start every shell command with `export PATH="/s/CodingProject/WorkoutApp/.tools/node-win:$PATH"`; the Node 18 that is first on PATH is too old for this repo, and npm scripts refuse it.
- `npm run check` = typecheck + tests + build → `dist/index.html` (single self-contained file, inline JS/CSS). A pre-commit hook (`.githooks/`, switched on by `npm ci`) runs it, so a failing check blocks the commit: fix the failure rather than skipping the hook.
- Open `dist/index.html` in a browser to try it; without the artifact, data is saved in localStorage only.
- `.git/` may contain `stale-*.lock-*` files left by the chat's sandbox (it could not delete). Safe to delete.

## Architecture

- Stack: TypeScript, Preact, Vitest, esbuild (`build.mjs`).
- `src/engine/` is pure logic behind one seam, `createEngine(store, clock)`. Tests in `test/` drive the engine with an in-memory store. Test behavior through the engine, not internals.
  - `types.ts` domain types and the muscle list; `seed.ts` starter exercises, catalog, routine presets, A/B/C routines; `ladder.ts` load steps per equipment (cable plate sums, bands, vest bars, dumbbells); `progression.ts` double progression; `gear.ts` what each exercise needs and each place's default equipment; `sync.ts` local-first storage merged last-write-wins with the artifact database.
- `src/ui/`: `main.tsx` (app shell, hash routes today/workout/history/routines/setup, rest timer), `workout.tsx` (stage-by-stage flow: warm-up → each exercise or superset → finish, full-screen rest), `screens.tsx` (Home, History + progress chart, Routines + editor + presets, Setup), `gear.tsx` (equipment labels, Home/Gym switch), `figure.tsx` (stick-figure movement animations, IK), `musclemap.tsx`, `howto.tsx`, `motion.ts` (WAAPI motion, reduced-motion fallbacks), `theme.ts`, `i18n.ts` (English / Simplified Chinese).
- **i18n rule:** UI text is written in English and wrapped in `t("...")`; add the Chinese in the `ZH` table in `i18n.ts`. Built-in exercise/routine/preset/warm-up names translate only while unchanged; anything the user typed shows as typed. Stored data stays in English keys.

## Agent skills

### Issue tracker

Local markdown under `.scratch/`. See `docs/agents/issue-tracker.md`. Spec: `.scratch/workout-app-v1/spec.md`; tickets 01–24 in `.scratch/workout-app-v1/issues/`.

### Domain docs

Single-context. The glossary lives in `.scratch/workout-app-v1/spec.md` (Glossary section).

### Skills

- Design skills (read before UI work): `design-skills/README.md` → unslop, animate, emil-design-eng, mobile-native. Copied into `.claude/skills/` (done 2026-12-02).
- TDD references: `docs/agents/skills/tdd`.
- Workflow skills (grill-me, grilling, to-spec, to-tickets, implement, tdd, code-review) come from https://github.com/mattpocock/skills; they're installed as plugins. `retro` and `writing-for-agents` (which retro uses) are in `.claude/skills/` (added 2026-12-02); type `/retro` to run it.
