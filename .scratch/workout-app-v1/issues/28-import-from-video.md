# 28: Import a routine from a workout video

**What to build:** In Routines, "Import from video": paste an import code made by the user's `video2routine` script (Gemini watches a YouTube / Douyin / Instagram workout video and lists its exercises, sets, cues and a screenshot of each). The app shows a preview, matches each exercise to one the user already has, lets them fix sets and reps, then adds the routine. Exercises from a video get a "From the video" section in their how-to sheet: the screenshot, the coach's cues and common mistakes.

**Blocked by:** none

**Status:** done

## Decisions (agreed with the user 2026-12-28)

- **Import happens by pasting a code**, normally in a desktop browser (the code is ~100 KB because of the screenshots; the Claude Android app cuts off long text). The data then syncs to the phone through the artifact database as usual. Pasting on the phone must still work if the paste arrives whole.
- **Exercises are matched to the library automatically.** A match keeps the existing exercise exactly as it is (sets, reps, rest, load, history) and only adds the video information. No match: a new exercise is created. The preview shows each match and lets the user switch a matched one to "Add as new" (and back).
- **The how-to sheet shows the screenshot, the video's cues and its common mistakes.** Not the transcript, not a link back to the video.
- **Screenshots are stored small, separately from everything else, and are not in backups.** Reason: config (which includes exercises) is one online document re-sent whole on every settings change, and backups must stay short enough to copy on Android. Restoring a backup brings back the exercises and their video cues but not the screenshots; importing the video again brings them back.

## The import code

`WKIM1:<length of base64 part>:<base64 of deflate-raw JSON>:<8-hex FNV-1a of base64 part>` — the same layout and checks as the WKBK2 backup code (`src/engine/backup.ts`), different prefix. Reuse that codec: factor the WKBK2 decoding into a shared helper that takes the prefix, so `decodeBackup` behaves exactly as before (all backup tests must still pass unchanged) and a new `decodeImport(text)` reads WKIM1. Same error behaviour (nothing pasted, cut-off paste with "Only X of Y characters", bad checksum), with import wording: "That doesn't look like an import code. It starts with: {start}" and "Only part of the import code was pasted. Copy it again and paste the whole text."

Decoded JSON (written by the script; treat every field as untrusted):

```jsonc
{
  "app": "video2routine", "version": 1,
  "source": { "url": "https://www.youtube.com/watch?v=…", "platform": "youtube", "title": "8 Core Patterns…" },
  "routine": { "name": "8 Core Patterns…", "warmup": ["…"] },
  "exercises": [                      // in routine order
    {
      "key": "pallof-press",          // slug of the name
      "name": "Pallof Press", "nameZh": "帕洛夫推举",   // nameZh may be null; not stored for now
      "loadKind": "cable",            // one of the app's LoadKind values (the script maps kettlebell → dumbbell)
      "measure": "reps",              // or "time" (min/max are then seconds)
      "sets": 3, "min": 10, "max": 10, // any of these may be null
      "restSec": null,                // null → settings.restDefaults[role]
      "muscles": { "primary": ["obliques","abs"], "secondary": [] },
      "cues": ["…"], "mistakes": ["…"],
      "needsReview": false,           // true when the video gave no sets or reps
      "tStart": 156,                  // seconds into the video; may be null
      "image": "data:image/jpeg;base64,…"  // ~10–15 KB, 360 px wide; may be null
    }
  ]
}
```

Validation (pure, in the engine layer): `app` must be `"video2routine"` and `version` 1, else "That isn't an import code from video2routine." `exercises` must be a non-empty array, else "This video has no exercises to import." Per exercise: drop it if `name` isn't a non-empty string; unknown `loadKind` → `"bodyweight"`; unknown `measure` → `"reps"`; muscles filtered to the keys of `MUSCLES`; `cues`/`mistakes` filtered to non-empty strings, trimmed, at most 8 each; `image` kept only if it starts with `data:image/jpeg;base64,` or `data:image/png;base64,` and is under 200 000 characters; numbers must be finite and positive (sets ≤ 10, reps ≤ 100, seconds ≤ 600, rest ≤ 600), otherwise treated as null.

## Matching

Normalise a name: lowercase, `&` → `and`, every run of non-letters/digits → one space, trim, drop a trailing `s` from each word of 3 letters or more ("Push Ups" = "push up"). An imported exercise matches an entry of `engine.exerciseChoices()` (library first, then the built-in catalog) when the normalised names are equal, or the imported `key` equals the exercise id. Compare against the stored English `name`. A catalog match is brought into the library with the existing `ensureExercise` when the import is applied. If two imported exercises match the same exercise, only the first keeps the match; the later one is "Add as new". Example from the real sample: "Pallof Press" matches the catalog's `pallof-press`; "Deadlift" matches nothing (the catalog has "Barbell deadlift") and becomes new.

## Engine (pure, `src/engine/`, tested through `createEngine`)

- `Exercise` gets three optional fields (stored keys in English; old data and backups need no conversion):
  - `videoCues?: string[]`
  - `mistakes?: string[]`
  - `source?: { url: string; title?: string; platform?: string; tStart?: number }`
- `previewImport(data: unknown)` → validates, matches, and returns one item per exercise: `{ key, name, match: { id, name } | null, draft: { loadKind, measure, sets, min, max, restSec, role }, needsReview, hasImage }` plus `routineName` and `warmup`. Changes nothing. Draft defaults when null: reps 3 × 8–12, time 3 × 30–45 s; `min > max` → swap; role `"hold"` for time, else `"compound"`; rest from `settings.restDefaults[role]`.
- `applyImport(data, choices)` where `choices` has the (possibly edited) routine name and per item `{ asNew: boolean, sets, min, max, restSec }` → in ONE save:
  - matched (and not `asNew`): `ensureExercise` if it is a catalog entry, then set `videoCues` (if the import has any), `mistakes` (if any) and `source`. Sets/reps/rest/load/cues/muscles stay as they are; the edited numbers are ignored for matched ones.
  - new: `addExercise`-style creation with the import's name, loadKind, measure, edited sets/min/max/rest, role, muscles, `startLoad: 0`, `cues: []`, `videoCues`, `mistakes`, `source`.
  - adds a routine at the end of the rotation (name made unique the way `addRoutineFromPreset` does: "Name 2", "Name 3"), one block per exercise, warm-up from the import.
  - returns `{ routineId, images: { exerciseId: string; dataUrl: string }[] }` so the UI can store the screenshots. The engine never holds images.
- Restore keeps working with backups that have and don't have the new fields.

## Screenshots (UI layer, `src/ui/`)

A small media store, kept out of `State`, the sync merge and backups:

- localStorage key `wk.media.v1`: `{ [exerciseId]: dataUrl }`. Storage full → keep going without the image (no crash).
- Online: one document per image at `media/<exerciseId>` → `{ exerciseId, dataUrl, updatedAt }`, in the same artifact database (`connectRemote` in `src/ui/platform.ts`; rules already allow any path for the owner). Write when an import is applied. Read the `media` collection once after the app's normal pull and fill in any the phone lacks. A failed online read or write must never block the app or the import.
- Re-importing an exercise replaces its image.

## UI

Follow `design-skills/README.md` and the existing patterns (`Sheet`, `SheetAction`, `.card`, `.btn`, `run(...)`). Every new string in `t("…")` with Chinese in the `ZH` table.

- **Entry:** in the "New routine" sheet, a third option under the presets: "Import from video" — "Paste the code the video2routine script made."
- **Paste step:** a textarea and an "Import" button. Errors show inline, same style as the backup restore card.
- **Preview step** (scrollable sheet):
  - Routine name input (prefilled).
  - One card per exercise in order: screenshot thumbnail (if any) on the left, name, and either "Matched: {name}" with an "Add as new" link, or "New exercise" (with "Use {name}" to go back to the match if there was one). For new ones: sets and reps steppers (or seconds for time) and rest, prefilled from the draft. Cards with `needsReview` get the accent-soft background and the note "The video didn't say how many sets or reps. Check these."
  - Footer button: "Add routine ({n} exercises)". After applying: store the images, close the sheet and open the new routine in the routine editor (as presets do).
- **How-to sheet** (`src/ui/howto.tsx`): when the exercise has an image, `videoCues` or `mistakes`, add a card titled "From the video" above the muscle map: the screenshot (full width, rounded, `alt` = exercise name, lazy), then "Coach's cues" (numbered, like `.cues`) and "Common mistakes" (bulleted). Shown as typed (not translated). Exercises without video data look exactly as before.
- **Backup card:** add one line under the backup text: "Screenshots from imported videos aren't included."

## Testing

- Engine tests (new `test/video-import.test.ts`), using a code generated in the test (encode a small JSON with tiny base64 images; do not commit real video screenshots — the repo is public): decode round trip and every error; validation drops/cleans bad fields; matching (case, punctuation, plural, key match, catalog match, first-wins on duplicates); `previewImport` changes nothing; `applyImport` keeps a matched exercise's numbers and history, creates new ones with edited numbers, makes the routine name unique, saves once, returns the images; backup round trip keeps `videoCues`/`mistakes`/`source`; old backups still restore.
- All existing tests pass unchanged; `npm run check` passes.
- Manual check with the real sample code (not committed; it will be provided as a file path): paste it, see 8 exercises, Pallof press matched, Deadlift flagged "Check these", add it, open a how-to sheet and see the screenshot and cues.

## Acceptance criteria

- [x] "Import from video" in the New routine sheet; paste, preview, add
- [x] Automatic matching with "Add as new" / "Use {name}" switching
- [x] needsReview cards highlighted with editable sets/reps
- [x] How-to sheet shows "From the video" with screenshot, cues, mistakes
- [x] Screenshots stored in `wk.media.v1` and `media/<exerciseId>`, synced to another device, not in backups
- [x] Backup card note about screenshots
- [x] Chinese for every new string
- [x] New engine tests; all tests and `npm run check` pass

## Notes from building it (2026-12-28)

- The plural rule first said "longer than 3 letters", which would not have matched its own example ("Ups" has 3). The example won.
- A card is highlighted when the script says `needsReview`, or sets or both ends of the range are missing, and only while it will be added as new (a matched exercise's numbers aren't used).
- Added to protect stored data: if saving the app's data fails because the phone's storage is full, the screenshots are cleared and the save is tried again.
- Added so a failed upload isn't lost: on opening, screenshots that are on this device but not online are sent again.
- A device that already has a screenshot keeps it when the exercise is re-imported elsewhere (it only fetches the ones it lacks).
- Syncing screenshots was checked against a stand-in database, not the live artifact's.
