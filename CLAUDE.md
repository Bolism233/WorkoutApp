# WorkoutApp

Personal phone-first workout tracker (OnePlus 13, Android). Home training: plate-loaded cable, adjustable dumbbells, weighted vest, bands, bodyweight. Focus: back and functional training. Pounds only.

## Start here (updated 2026-12-26)

The app is built and in daily use. Everything below is the current state.

- **Live app:** a public Claude artifact, "Workout App" (https://claude.ai/artifact/UT6oPZuoUynhxGG9VRqDHd). Slug `de4ba7f6-3923-4f9b-a8ad-3ec7cccafc74`, shared `public`, single file `index.html`; its data lives in the artifact's owner-only database, which a republish keeps. Claude Code (desktop app) publishes it directly with the claude-artifacts tools: `publish_files` with `dist/index.html` as `index.html`, `shared_live: "public"`, `artifact_title: "Workout App"`. Publishing updates the live app: follow the release rule under "Rules from the user". Before publishing, check with `get_artifact` that the live version is still the one last published, so nobody else's publish is overwritten.
- **State of `main` (2026-12-30):** last change "Import from a video link" (link-import ticket 04). All tests pass. Published to the live app.
- **Added 2026-12-03 (tickets 15–17):** add sets to a past workout and log a past workout (History); backup and restore (Setup); delete a workout (History).
- **Backup format:** `WKBK2:<length>:<base64 of deflate-raw JSON>:<checksum>`, codec in `src/engine/backup.ts`. Restore still accepts WKBK1 and raw JSON. The Claude Android app cut off long copies from the "Copy backup" button; WKBK2 shrinks the text about 3×. Whether it now fits is unconfirmed: if a paste is still cut off, the error says "Only X of Y characters", which gives the limit.
- **Workflow the user follows:** talk → grill-me → to-spec → to-tickets → implement → retro. The **retro has not been done yet** for v1.
- **Decided (2026-12-02):** How-to demo links stay as a YouTube search. No hand-picked videos. (Embedding is impossible anyway: the artifact sandbox blocks iframes.)
- **Added 2026-12-22 (ticket 20):** Home or Gym, the equipment each has (Setup), and equipment labels on exercises; the picker lists what you can do here first.
- **Added 2026-12-22 (ticket 21):** the gym has its own dumbbell range and cable stack, and cable and dumbbell targets and progress are kept separately for home and the gym.
- **Added 2026-12-22 (ticket 22):** sixteen common gym movements (bench, dumbbell, cable and row machine), offered in the pickers, not added to the library until picked.
- **Added 2026-12-22 (ticket 23):** five barbell lifts and four leg machine exercises, with two new weight types (barbell shows the plates for each side; each leg machine has its own range).
- **Added 2026-12-22 (ticket 24):** three arm presets (Arms, Quick arms, Arms and shoulders) in New routine.
- **Added 2026-12-25 (ticket 25):** a Stretch tab (second tab): pick an area on the body diagram or from a list, or Full body, and run its plan as a guided timer. Nothing is saved to History or backups; only the hold length is kept, in localStorage `wk.stretch.hold.v1`. Data in `src/engine/stretch.ts`, screen in `src/ui/stretch.tsx`. The body diagram labels each muscle group anatomy-chart style (name, leader line, dot); tapping a label opens that area (added 2026-12-25 at the user's request).
- **Added 2026-12-25 (ticket 26):** every stretch shows a moving illustrated figure of a man (on each plan card and large in the timer, flipped for the right side, glowing where it should be felt). Drawn by code in `src/ui/figure.tsx` (`PersonBody`, `STRETCH_FIGS`, `StretchFigure`) from the same skeleton as the exercise figures, which keep their plain style. The user asked for a human-looking figure, not a stick figure, after comparing samples.
- **Added 2026-12-26 (ticket 27):** six colour palettes (Warm, Monochrome, Muted, Sage, Harbor, Rosewood) in Setup, each with a light and a dark version, picked by a Light / Dark / System switch in the same card (System, the default, follows the phone; kept in localStorage `wk.mode.v1`). This is the app's first light mode. Replaced the three dark presets and the custom accent colour. The choice is kept on the phone only, in localStorage `wk.palette.v1`; the old `settings.theme`/`accent` stay stored but unread. Palettes, role-to-variable mapping and contrast helpers in `src/ui/theme.ts`; rules tested in `test/palettes.test.ts`. One accent (`--acc`) used sparingly; `--t3` is the faint grey (2.4:1 on light paper), so text people need to read uses `--t2`.
- **Added 2026-12-28 (ticket 28):** "Import from video" in New routine: paste a `WKIM1:` code made by the user's `video2routine` script, check the preview, add it as a routine. Exercises you already have are matched and keep their numbers; their How to sheet gains "From the video" (screenshot, cues, mistakes). Checks and matching in `src/engine/videoImport.ts`; screenshots in `src/ui/media.ts` (localStorage `wk.media.v1` and online `media/<exerciseId>`), **not in backups**. The repo is public: never commit a real import code or video screenshot.
- **Added 2026-12-29 (link-import ticket 01):** the video2routine script now lives in `server/` (Python package `v2r`, notes in `server/CLAUDE.md`); on the PC run it from `S:\CodingProject\WorkoutApp\server` with `python video2routine.py "<link>"` (`names.json` and the old `out` folders were copied there; a real Instagram run from S: worked 2026-12-29). Python tests run in GitHub's check workflow.
- **Added 2026-12-29 (link-import ticket 02):** the analysis server (MCP tools `start_import`, `get_import`, `list_imports`, `get_image`, behind a secret) runs locally: `server\.venv\Scripts\python -m v2r.serve` (see `server/CLAUDE.md`). The app doesn't use it yet (ticket 04).
- **Added 2026-12-29 (link-import ticket 03):** the server runs on Google Cloud: project `video-import-482917` (the user's Google account), Cloud Run service `video-import` and job `video-import-job` in `us-central1`, bucket `video-import-482917-data`. Secrets in Secret Manager: `gemini-api-key` and `connector-secret` (the connector's password; never in the repo or the chat). Budget alert "Video import 5 USD" on the billing account. Redeploy from the PC: `powershell -ExecutionPolicy Bypass -File deploy.ps1` in `server\` (it prints the connector URL). gcloud lives in `.tools\google-cloud-sdk` with its settings in `.tools\gcloud-config` (set `CLOUDSDK_CONFIG`). The claude.ai connector shows as "Video-import-lpk47huaaq-uc MCP" (claude.ai named it after the address, not the "Video import" typed when adding it; the app's declaration and `src/ui/connector.ts` must use this exact name) (added 2026-12-30, API key with the Bearer option; it works from ordinary Claude chats). **Instagram blocks downloads from Google's machines**, so (decided 2026-12-30) Instagram goes through the PC script and the cloud server refuses Instagram links at once (`V2R_REFUSE=instagram` in `deploy.ps1`); YouTube and TikTok use the server. The free trial credit lasts 90 days; after that the account must be upgraded in the Google Cloud console for the server to keep running.
- **Added 2026-12-30 (link-import ticket 04):** "Import from video" takes a video link: paste a YouTube or TikTok link, tap Analyse, and the "Video import" connector analyses it on the cloud server; recent analyses (last 7 days, from the server) refresh every 5 s while one runs; tapping a ready one fetches its screenshots and opens the usual preview. Pasting a `WKIM1:` code still works below. The artifact declares the `mcp` capability for the connector "Video-import-lpk47huaaq-uc MCP" (beside `db` and `user`); without the connector the link box is greyed out. Connector calls in `src/ui/connector.ts`; the server result becomes import data with `fromServerResult` in `src/engine/videoImport.ts`. Nothing new is stored in the app.
- **Waiting on the user's phone check:** tickets 05, 11, 12, 14, 15, 16, 17, 20, 21, 22, 23, 24, 25, 26, 27, 28, and link-import 04. Ticket 01's design was approved 2026-12-02.

## Rules from the user

- **Never install anything on C:** (low space). Tools, caches and node_modules stay on S:.
- Commit locally after each change.
- **Release without asking (decided 2026-12-17):** when a change is done, `npm run check` passes and it looks right in a browser check, push it, open a pull request, merge it into `main`, and publish it to the live app, all without asking. Then tell the user it is live and to refresh. Anything that fails the check, or looks wrong, is fixed first or reported, not released.
- The code is on GitHub (**public**: anyone can read the code and the `.scratch/` tickets, but not the workout data, which lives in the artifact's database): https://github.com/Bolism233/WorkoutApp, branch `main`. The user also edits from the phone with Claude Code on the web, so on this PC run `git pull` before starting work. Cloud sessions are Linux with none of `.tools/`: they need Node 26 or newer for `npm ci` and `npm run check` (older Node is refused); they ship Node 22, so install Node 26 with nvm outside the repo (e.g. `/opt/nvm`). For a headless-browser check there, use Playwright with `executablePath: '/opt/pw-browsers/chromium'`.
- **After finishing a change, give the user a concrete "how to test this" checklist** for the phone: which screen, what to tap, what should happen. Not "let me know if it works". Put the same list in the pull request. If there's nothing to check by hand (a docs change, say), say so instead.
- **Ask before a big redesign or anything hard to undo**: changing how a whole screen or the workout flow works, changing how stored data or backups are shaped, or dropping a feature. This doesn't change the release rule above: a finished change inside an agreed design is still released without asking.
- **Code and docs go in the same commit and pull request**: this file's "Start here" notes, the spec and ticket files in `.scratch/`. If something written down turns out to be wrong, fix it in the same commit as the code.
- Implementation goes to Sonnet 5.5 subagents (Agent tool, `model: sonnet`), once the implementation details are settled. Settle the details first, then hand over a precise brief.
- Explain in plain, non-technical terms, with no jargon or unexplained acronyms.
- Short replies: answer or result first, then only what the user needs to act on it. Open with the substance and end when it's said. Keep full, plain sentences: clipped "caveman" English would break the rule above.

## Non-negotiable rules

1. **The user's workout data lives in the artifact's database and in backups.** Never break stored data: stored keys stay in English, a changed shape converts what is stored, and restore keeps accepting every older backup format (WKBK1 and raw JSON as well as WKBK2).
2. **`src/engine/` is pure logic behind `createEngine(store, clock)`.** It imports nothing from `src/ui/` or Preact. Test behaviour through the engine, not its internals.
3. **UI text is English wrapped in `t("...")`, with the Chinese in the `ZH` table in `i18n.ts`.** Anything the user typed shows as typed.
4. **Pounds only.**
5. **The build is one self-contained `dist/index.html`** (inline JavaScript and CSS, nothing loaded from outside). The artifact sandbox blocks iframes and outside embeds.
6. **`npm run check` passes before every commit** (the pre-commit hook runs it; fix the failure rather than skipping the hook). GitHub runs the same check on every pull request (`.github/workflows/check.yml`): a red check means don't merge or publish.
7. **Before publishing, check with `get_artifact`** that the live version is still the one last published, and pass `shared_live: "public"`.
8. **Read the design skills before UI work** (`design-skills/README.md`).

## Gotchas that cost an hour each

- Node 26 or newer is required, and npm refuses older ones (`engine-strict`). Windows has Node 18 first on PATH; cloud sessions ship Node 22. See Toolchain and the GitHub rule above.
- The Claude Android app cuts off long copied text, which is why backups use the compressed WKBK2 format. A cut-off paste reports "Only X of Y characters".
- The artifact sandbox blocks iframes, so how-to videos can't be embedded (they stay a YouTube search).
- Without the artifact (opening `dist/index.html` straight from disk) data saves to localStorage only, so a sync bug may not show there.

## Toolchain

- `.tools/` holds a **Linux** Node 26 used by the chat's Linux VM. It does not run on Windows.
- On Windows: portable Node 26 in `.tools/node-win`, npm cache in `.tools/npm-cache-win` (already set in the user's npm config). Start every shell command with `export PATH="/s/CodingProject/WorkoutApp/.tools/node-win:$PATH"`; the Node 18 that is first on PATH is too old for this repo, and npm scripts refuse it.
- `npm run check` = typecheck + tests + build → `dist/index.html` (single self-contained file, inline JS/CSS). A pre-commit hook (`.githooks/`, switched on by `npm ci`) runs it, so a failing check blocks the commit: fix the failure rather than skipping the hook.
- Open `dist/index.html` in a browser to try it; without the artifact, data is saved in localStorage only.
- `.git/` may contain `stale-*.lock-*` files left by the chat's sandbox (it could not delete). Safe to delete.

## Architecture

- Stack: TypeScript, Preact, Vitest, esbuild (`build.mjs`).
- `src/engine/` is pure logic behind one seam, `createEngine(store, clock)`. Tests in `test/` drive the engine with an in-memory store. Test behavior through the engine, not internals.
  - `types.ts` domain types and the muscle list; `seed.ts` starter exercises, catalog, routine presets, A/B/C routines; `ladder.ts` load steps per equipment (cable plate sums, bands, vest bars, dumbbells); `progression.ts` double progression; `gear.ts` what each exercise needs and each place's default equipment; `stretch.ts` stretch areas, plans and timed steps; `sync.ts` local-first storage merged last-write-wins with the artifact database.
- `src/ui/`: `main.tsx` (app shell, hash routes today/workout/stretch/history/routines/setup, rest timer), `stretch.tsx` (Stretch tab: area picker, plan, guided timer), `workout.tsx` (stage-by-stage flow: warm-up → each exercise or superset → finish, full-screen rest), `screens.tsx` (Home, History + progress chart, Routines + editor + presets, Setup), `gear.tsx` (equipment labels, Home/Gym switch), `figure.tsx` (movement figures with IK: plain figures for exercises, an illustrated man for stretches), `musclemap.tsx`, `howto.tsx`, `motion.ts` (WAAPI motion, reduced-motion fallbacks), `theme.ts` (six light/dark palettes, saved per device), `i18n.ts` (English / Simplified Chinese).
- `server/`: the Python video2routine script (package `v2r`), outside the app build; tests with `python -m pytest server` (notes in `server/CLAUDE.md`).
- **i18n rule:** UI text is written in English and wrapped in `t("...")`; add the Chinese in the `ZH` table in `i18n.ts`. Built-in exercise/routine/preset/warm-up names translate only while unchanged; anything the user typed shows as typed. Stored data stays in English keys.

## Agent skills

### Issue tracker

Local markdown under `.scratch/`. See `docs/agents/issue-tracker.md`. Spec: `.scratch/workout-app-v1/spec.md`; tickets 01–28 in `.scratch/workout-app-v1/issues/`. Next feature, paste a link to import from a video (cloud server behind a claude.ai connector, agreed 2026-12-29): `.scratch/link-import/spec.md`; **start with `.scratch/link-import/HANDOFF.md`** (where it stands, next steps).

### Domain docs

Single-context. The glossary lives in `.scratch/workout-app-v1/spec.md` (Glossary section).

### Skills

- Design skills (read before UI work): `design-skills/README.md` → unslop, animate, emil-design-eng, mobile-native. Copied into `.claude/skills/` (done 2026-12-02).
- `web-design-guidelines` in `.claude/skills/` (from vercel-labs/agent-skills `18e8440`, MIT; added 2026-12-31): reviews UI code against 100+ web interface rules (accessibility, focus, forms, motion, dark mode, touch). Rule 5 wins: skip advice to load fonts or anything else from outside.
- TDD references: `docs/agents/skills/tdd`.
- Workflow skills (grill-me, grilling, to-spec, to-tickets, implement, tdd, code-review) come from https://github.com/mattpocock/skills; they're installed as plugins. `retro` and `writing-for-agents` (which retro uses) are in `.claude/skills/` (added 2026-12-02); type `/retro` to run it.

## Git

- Commit messages: a short summary (72 characters or fewer) saying what changed for the user, in the style of the log: `Arm workout presets`, `Barbell lifts and leg machines`, `Shrink backups: WKBK2 compressed format`. A body, if any, says why.
- Branches for pull requests: `feat/…`, `fix/…` or `docs/…` with a short description (a Claude session's own branch name is fine too). Pull requests follow `.github/pull_request_template.md` and are **squash merged** (one pull request = one commit on `main`); GitHub deletes the branch after merging. Start the next change on a fresh branch from the latest `main`.
