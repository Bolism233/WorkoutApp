import { describe, expect, test } from "vitest";
import { BackupError, decodeBackup, decodeImport, encodeBackup } from "../src/engine/backup";
import { createEngine } from "../src/engine/engine";
import type { ImportChoices, ImportPreview } from "../src/engine/videoImport";
import { fakeClock, HOUR, logAll, memoryStore, setup } from "./helpers";

// tiny stand-ins: real screenshots never go into the repo
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const PNG = "data:image/png;base64,iVBORw0KGgo=";

const ex = (name: string, extra: Record<string, unknown> = {}) => ({
  key: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  loadKind: "cable",
  measure: "reps",
  sets: 4,
  min: 6,
  max: 9,
  restSec: null,
  muscles: { primary: ["abs"], secondary: [] },
  cues: ["Stand tall"],
  mistakes: ["Rushing"],
  needsReview: false,
  tStart: 156,
  image: JPEG,
  ...extra,
});

const payload = (exercises: unknown[] = [ex("Pallof Press"), ex("Deadlift", { loadKind: "barbell", sets: null, min: null, max: null, needsReview: true })], extra: Record<string, unknown> = {}) => ({
  app: "video2routine",
  version: 1,
  source: { url: "https://example.com/v", platform: "youtube", title: "Core" },
  routine: { name: "Core", warmup: ["Cat-cow × 8"] },
  exercises,
  ...extra,
});

/** The same layout and checksum as a WKBK2 backup, under the import prefix. */
const code = async (data: unknown) => (await encodeBackup(data)).replace(/^WKBK2:/, "WKIM1:");

/** The choices the preview shows before the person touches anything. */
const asShown = (p: ImportPreview): ImportChoices => ({
  routineName: p.routineName,
  items: p.items.map((i) => ({ asNew: !i.match, sets: i.draft.sets, min: i.draft.min, max: i.draft.max, restSec: i.draft.restSec })),
});

const msg = async (f: () => unknown) => {
  try {
    await f();
  } catch (e) {
    expect(e).toBeInstanceOf(BackupError);
    return (e as Error).message;
  }
  return "";
};

describe("reading an import code", () => {
  test("round trip, also with line breaks and text around it", async () => {
    const data = payload();
    const c = await code(data);
    expect(await decodeImport(c)).toEqual(data);
    expect(await decodeImport(`here:\n${c.match(/.{1,40}/g)!.join("\n")}\nbye`)).toEqual(data);
  });

  test("every way a paste can be wrong has its own message", async () => {
    const c = await code(payload());
    const partial = "Only part of the import code was pasted. Copy it again and paste the whole text.";
    const total = Number(c.split(":")[1]);
    expect(await msg(() => decodeImport(" \n "))).toBe("Nothing was pasted.");
    expect(await msg(() => decodeImport("hello"))).toBe("That doesn't look like an import code. It starts with: hello");
    const backup = await encodeBackup({});
    expect(await msg(() => decodeImport(backup))).toMatch(/^That doesn't look like an import code\. It starts with: WKBK2:/);
    expect(await msg(() => decodeImport(c.slice(0, "WKIM1:".length + String(total).length + 1 + 10)))).toBe(`Only 10 of ${total} characters were pasted. Copy it again, or select all the text in the box and copy it by hand.`);
    expect(await msg(() => decodeImport("WKIM1:"))).toBe(partial);
    expect(await msg(() => decodeImport(c.slice(0, -1)))).toBe(partial);
    const i = 40;
    expect(await msg(() => decodeImport(c.slice(0, i) + (c[i] === "A" ? "B" : "A") + c.slice(i + 1)))).toBe(partial);
  });

  test("an import code is not a backup", async () => {
    const c = await code(payload());
    expect(await msg(() => decodeBackup(c))).toMatch(/^That doesn't look like a backup/);
  });
});

describe("checking the decoded import", () => {
  test("rejects other data and videos without exercises", async () => {
    const { engine } = setup();
    for (const bad of [null, [], {}, { app: "workout-app" }, payload(undefined, { version: 2 }), payload(undefined, { app: "x" })]) {
      expect(await msg(() => engine.previewImport(bad))).toBe("That isn't an import code from video2routine.");
    }
    for (const exercises of [[], "none", [null, { name: "  " }, { name: 3 }]]) {
      expect(await msg(() => engine.previewImport({ ...payload(), exercises }))).toBe("This video has no exercises to import.");
    }
  });

  test("drops and cleans bad fields", () => {
    const { engine } = setup();
    const many = [" a ", "", 4, null, ...Array.from({ length: 10 }, (_, i) => `c${i}`)];
    const data = payload(
      [
        { name: 7 },
        ex("  Odd move  ", { loadKind: "kettlebell", measure: "forever", sets: 99, min: -3, max: Infinity, restSec: 9000, muscles: { primary: ["abs", "tail", "toString", 3], secondary: "no" }, cues: many, mistakes: "no", image: "https://example.com/x.jpg", tStart: "soon", needsReview: "yes" }),
        ex("Hold", { measure: "time", sets: null, min: null, max: null, image: "data:image/png;base64," + "A".repeat(200_000) }),
        ex("Swapped", { min: 12, max: 8, restSec: 75, image: PNG }),
      ],
      { routine: { warmup: [" Walk ", "", 2] }, source: { url: 5 } },
    );
    const p = engine.previewImport(data);
    expect(p.routineName).toBe("Video routine");
    expect(p.warmup).toEqual(["Walk"]);
    expect(p.items.map((i) => i.name)).toEqual(["Odd move", "Hold", "Swapped"]);
    expect(p.items[0]!.draft).toEqual({ loadKind: "bodyweight", measure: "reps", role: "compound", sets: 3, min: 8, max: 12, restSec: 90 });
    expect(p.items[1]!.draft).toEqual({ loadKind: "cable", measure: "time", role: "hold", sets: 3, min: 30, max: 45, restSec: 45 });
    expect(p.items[2]!.draft).toMatchObject({ min: 8, max: 12, restSec: 75 });
    expect(p.items.map((i) => i.needsReview)).toEqual([true, true, false]);
    expect(p.items.map((i) => i.hasImage)).toEqual([false, false, true]);

    const { images } = engine.applyImport(data, asShown(p));
    expect(images.map((i) => i.dataUrl)).toEqual([PNG]);
    const odd = engine.exercises().find((e) => e.name === "Odd move")!;
    expect(odd.muscles).toEqual({ primary: ["abs"], secondary: [] });
    expect(odd.videoCues).toEqual(["a", "c0", "c1", "c2", "c3", "c4", "c5", "c6"]);
    expect(odd.mistakes).toBeUndefined();
    expect(odd.source).toBeUndefined();
  });
});

describe("matching", () => {
  const match = (engine: ReturnType<typeof setup>["engine"], name: string, key = "") => engine.previewImport(payload([ex(name, { key })])).items[0]!.match?.id ?? null;

  test("ignores case, punctuation and plurals, and reads & as and", () => {
    const { engine } = setup();
    const id = engine.addExercise({ name: "Clean & Press", loadKind: "dumbbell", measure: "reps", min: 5, max: 8, sets: 3, role: "compound", startLoad: 20 });
    expect(match(engine, "clean and presses")).toBeNull(); // only a trailing s is dropped
    expect(match(engine, "CLEAN AND PRESS")).toBe(id);
    expect(match(engine, "Face-Pulls!")).toBe("face-pull");
    expect(match(engine, "push ups")).toBe("vest-push-up");
    expect(match(engine, "Deadlift")).toBeNull();
  });

  test("the key matches an id, and the catalog is searched after the library", () => {
    const { engine } = setup();
    expect(match(engine, "Anti-rotation press", "pallof-press")).toBe("pallof-press");
    expect(match(engine, "Pallof Press")).toBe("pallof-press");
    const mine = engine.addExercise({ name: "Goblet squat", loadKind: "dumbbell", measure: "reps", min: 5, max: 8, sets: 3, role: "compound", startLoad: 20 });
    expect(match(engine, "Goblet Squats")).toBe(mine);
  });

  test("only the first of two keeps the match", () => {
    const { engine } = setup();
    const p = engine.previewImport(payload([ex("Pallof Press"), ex("Pallof press")]));
    expect(p.items.map((i) => i.match?.id ?? null)).toEqual(["pallof-press", null]);
  });
});

describe("previewing and adding", () => {
  test("previewing changes nothing", () => {
    const { engine, mem } = setup();
    const before = structuredClone(engine.snapshot());
    const saves = mem.saves();
    const p = engine.previewImport(payload());
    expect(p.items.map((i) => i.match)).toEqual([{ id: "pallof-press", name: "Pallof press" }, null]);
    expect(p.items[1]).toMatchObject({ needsReview: true, draft: { sets: 3, min: 8, max: 12, restSec: 90 } });
    expect(engine.snapshot()).toEqual(before);
    expect(mem.saves()).toBe(saves);
  });

  test("a matched exercise keeps its numbers and history, and gains the video's notes", () => {
    const { engine, clock } = setup();
    engine.startWorkout("A");
    logAll(engine, "cable-row", 60, [12, 12, 12]);
    engine.finishWorkout();
    clock.advance(HOUR);
    const before = structuredClone(engine.exercise("cable-row"));
    const target = engine.targetFor("cable-row");
    const data = payload([ex("Seated cable row", { sets: 9, min: 1, max: 2, restSec: 500 })]);
    const p = engine.previewImport(data);
    const choices = asShown(p);
    choices.items[0]!.sets = 7;
    const { images, routineId } = engine.applyImport(data, choices);
    expect(engine.exercise("cable-row")).toEqual({ ...before, videoCues: ["Stand tall"], mistakes: ["Rushing"], source: { url: "https://example.com/v", title: "Core", platform: "youtube", tStart: 156 } });
    expect(engine.targetFor("cable-row")).toEqual(target);
    expect(images).toEqual([{ exerciseId: "cable-row", dataUrl: JPEG }]);
    expect(engine.routines().at(-1)).toMatchObject({ id: routineId, blocks: [{ exerciseIds: ["cable-row"] }] });

    // a later video without notes leaves the earlier ones
    const bare = payload([ex("Seated cable row", { cues: [], mistakes: [] })]);
    engine.applyImport(bare, asShown(engine.previewImport(bare)));
    expect(engine.exercise("cable-row").videoCues).toEqual(["Stand tall"]);
    expect(engine.exercise("cable-row").mistakes).toEqual(["Rushing"]);
  });

  test("adds catalog matches and new exercises in one save", () => {
    const { engine, mem } = setup();
    const data = payload();
    const choices = asShown(engine.previewImport(data));
    choices.items[1] = { asNew: true, sets: 5, min: 3, max: 5, restSec: 120 };
    const saves = mem.saves();
    const { routineId, images } = engine.applyImport(data, choices);
    expect(mem.saves()).toBe(saves + 1);
    const routine = engine.routines().find((r) => r.id === routineId)!;
    expect(engine.routines().at(-1)).toBe(routine);
    expect(routine).toMatchObject({ name: "Core", warmup: ["Cat-cow × 8"] });
    const [pallof, dead] = routine.blocks.map((b) => engine.exercise(b.exerciseIds[0]!));
    expect(pallof).toMatchObject({ id: "pallof-press", name: "Pallof press", sets: 3, min: 10, max: 12, restSec: 60, videoCues: ["Stand tall"] });
    expect(dead).toMatchObject({ name: "Deadlift", loadKind: "barbell", measure: "reps", role: "compound", sets: 5, min: 3, max: 5, restSec: 120, startLoad: 0, cues: [], muscles: { primary: ["abs"], secondary: [] }, mistakes: ["Rushing"] });
    expect(images).toEqual([{ exerciseId: "pallof-press", dataUrl: JPEG }, { exerciseId: dead!.id, dataUrl: JPEG }]);
    expect(JSON.stringify(engine.snapshot())).not.toContain("data:image");
    // the new one can be trained straight away
    expect(engine.targetFor(dead!.id).load).toBeGreaterThan(0);
  });

  test("a matched one can be added as new instead", () => {
    const { engine } = setup();
    const data = payload([ex("Seated cable row")]);
    const choices = asShown(engine.previewImport(data));
    choices.items[0]!.asNew = true;
    const { routineId } = engine.applyImport(data, choices);
    const id = engine.routines().find((r) => r.id === routineId)!.blocks[0]!.exerciseIds[0]!;
    expect(id).not.toBe("cable-row");
    expect(engine.exercise(id)).toMatchObject({ name: "Seated cable row", sets: 4, min: 6, max: 9 });
    expect(engine.exercise("cable-row").videoCues).toBeUndefined();
  });

  test("uses the edited routine name, made unique", () => {
    const { engine } = setup();
    const data = payload();
    const choices = { ...asShown(engine.previewImport(data)), routineName: " Trunk " };
    const names = [1, 2, 3].map(() => {
      const { routineId } = engine.applyImport(data, choices);
      return engine.routines().find((r) => r.id === routineId)!.name;
    });
    expect(names).toEqual(["Trunk", "Trunk 2", "Trunk 3"]);
  });

  test("backups keep the video fields, and backups without them still restore", async () => {
    const { engine } = setup();
    const old = await encodeBackup(engine.backupData());
    const data = payload();
    engine.applyImport(data, asShown(engine.previewImport(data)));
    const text = await encodeBackup(engine.backupData());
    expect(JSON.stringify(await decodeBackup(text))).not.toContain("data:image");
    const fresh = createEngine(memoryStore().store, fakeClock());
    fresh.restoreBackup(await decodeBackup(text));
    expect(fresh.exercise("pallof-press")).toMatchObject({ videoCues: ["Stand tall"], mistakes: ["Rushing"], source: { url: "https://example.com/v", tStart: 156 } });
    fresh.restoreBackup(await decodeBackup(old));
    expect(fresh.routines().map((r) => r.name)).not.toContain("Core");
  });
});
