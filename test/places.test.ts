import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { canDo, gearOf } from "../src/engine/gear";
import { seedState } from "../src/engine/seed";
import { GEAR, type Gear } from "../src/engine/types";
import { fakeClock, memoryStore, setup } from "./helpers";

type Engine = ReturnType<typeof createEngine>;
const entry = (engine: Engine, id: string) => engine.pickList().find((x) => x.exercise.id === id)!;
/** Make the current place have exactly these. */
function only(engine: Engine, ...items: Gear[]) {
  for (const g of Object.keys(GEAR) as Gear[]) {
    if (engine.gearAt().includes(g) !== items.includes(g)) engine.toggleGear(engine.place(), g);
  }
}

describe("places and what they have", () => {
  test("you start at home, and each place has its default equipment", () => {
    const { engine } = setup();
    expect(engine.place()).toBe("home");
    expect(engine.gearAt()).toEqual(["cable", "bench", "dumbbell", "band", "vest", "bar"]);
    expect(engine.gearAt("home")).toEqual(engine.gearAt());
    expect(engine.gearAt("gym")).toEqual(["cable", "row", "bench", "dumbbell", "bar", "barbell", "rack", "legpress", "legext", "legcurl"]);
  });

  test("switching place and toggling equipment are remembered, each place on its own", () => {
    const { engine, mem, reopen } = setup();
    engine.setPlace("gym");
    engine.toggleGear("gym", "band");
    engine.toggleGear("gym", "cable");
    const again = reopen();
    expect(again.place()).toBe("gym");
    expect(again.gearAt()).toEqual(["row", "bench", "dumbbell", "band", "bar", "barbell", "rack", "legpress", "legext", "legcurl"]);
    expect(mem.saved()!.settings.gear).not.toHaveProperty("home");
    again.toggleGear("gym", "cable");
    expect(again.gearAt()).toEqual(["cable", "row", "bench", "dumbbell", "band", "bar", "barbell", "rack", "legpress", "legext", "legcurl"]);
  });

  test("opening older data writes no place or equipment into the settings", () => {
    const mem = memoryStore(seedState());
    const engine = createEngine(mem.store, fakeClock());
    engine.gearAt();
    engine.pickList();
    engine.setPlace("home");
    expect(mem.saved()!.settings).not.toHaveProperty("place");
    expect(mem.saved()!.settings).not.toHaveProperty("gear");
  });
});

describe("the pick list", () => {
  test("has every choice once, the ones you can do first, otherwise in the same order", () => {
    const { engine } = setup();
    engine.setPlace("gym");
    const choices = engine.exerciseChoices().map((e) => e.id);
    const list = engine.pickList();
    const ready = list.filter((x) => x.ready).map((x) => x.exercise.id);
    const short = list.filter((x) => !x.ready).map((x) => x.exercise.id);
    expect(short.length).toBeGreaterThan(0);
    expect(list.map((x) => x.exercise.id)).toEqual([...ready, ...short]);
    expect(ready).toEqual(choices.filter((id) => ready.includes(id)));
    expect(short).toEqual(choices.filter((id) => short.includes(id)));
    expect([...ready, ...short].sort()).toEqual([...choices].sort());
  });

  test("every starter and built-in exercise can be done at home as it comes, except the machine row, barbell lifts and leg machines", () => {
    const { engine } = setup();
    expect(engine.pickList().filter((x) => !x.ready).map((x) => x.exercise.id)).toEqual([
      "machine-row",
      "barbell-bench-press", "barbell-squat", "barbell-deadlift", "barbell-row", "barbell-ohp",
      "leg-press", "leg-extension", "leg-curl", "leg-press-calf-raise",
    ]);
  });

  test("any one is enough for the cable row; the vest step-up needs both", () => {
    const { engine } = setup();
    only(engine, "row", "vest");
    expect(entry(engine, "cable-row").need).toEqual({ items: ["cable", "row"], match: "any" });
    expect(entry(engine, "cable-row").ready).toBe(true);
    expect(entry(engine, "vest-step-up").ready).toBe(false);
    only(engine, "bench", "vest");
    expect(entry(engine, "cable-row").ready).toBe(false);
    expect(entry(engine, "vest-step-up").ready).toBe(true);
  });

  test("push-ups and planks need nothing", () => {
    const { engine } = setup();
    only(engine);
    expect(entry(engine, "vest-push-up")).toMatchObject({ need: { items: [] }, ready: true });
    expect(entry(engine, "plank").ready).toBe(true);
    expect(canDo({ items: [], match: "any" }, [])).toBe(true);
  });

  test("a built-in whose weight type you changed follows the new weight type", () => {
    const { engine } = setup();
    engine.updateExercise("cable-row", { loadKind: "band" });
    expect(entry(engine, "cable-row").need).toEqual({ items: ["band"], match: "all" });
    engine.updateExercise("cable-row", { loadKind: "cable" });
    expect(entry(engine, "cable-row").need.items).toEqual(["cable", "row"]);
  });

  test("your own exercise uses the equipment you gave it, or its weight type", () => {
    const { engine, reopen } = setup();
    const base = { name: "Landmine press", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 20 } as const;
    const plain = engine.addExercise({ ...base });
    const own = engine.addExercise({ ...base, gear: { items: ["row", "bench"], match: "all" } });
    const again = reopen();
    expect(entry(again, plain).need).toEqual({ items: ["dumbbell"], match: "all" });
    expect(entry(again, own)).toMatchObject({ need: { items: ["row", "bench"], match: "all" }, ready: false });
  });

  test("an older stored built-in with no equipment field still resolves", () => {
    const state = seedState();
    for (const e of Object.values(state.exercises)) expect(e).not.toHaveProperty("gear");
    const engine = createEngine(memoryStore(state).store, fakeClock());
    expect(gearOf(engine.exercise("dead-hang"))).toEqual({ items: ["bar"], match: "all" });
    expect(gearOf(engine.exercise("face-pull"))).toEqual({ items: ["cable"], match: "all" });
  });
});

describe("places and backups", () => {
  test("a backup from before places keeps the ones set on the phone", () => {
    const old = setup().engine.backupData();
    const data = structuredClone(old);
    const { engine } = setup();
    engine.setPlace("gym");
    engine.toggleGear("gym", "band");
    engine.restoreBackup(data);
    expect(engine.place()).toBe("gym");
    expect(engine.gearAt()).toContain("band");
  });

  test("a newer backup brings its places back", () => {
    const from = setup().engine;
    from.setPlace("gym");
    from.toggleGear("home", "row");
    const data = structuredClone(from.backupData());
    const { engine } = setup();
    engine.toggleGear("home", "vest");
    engine.restoreBackup(data);
    expect(engine.place()).toBe("gym");
    expect(engine.gearAt("home")).toContain("row");
    expect(engine.gearAt("home")).toContain("vest");
  });
});
