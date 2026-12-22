import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { ladderFor } from "../src/engine/ladder";
import { catalogExercises, seedState } from "../src/engine/seed";
import { MOVES } from "../src/ui/figure";
import { TOP } from "../src/ui/topview";
import { fakeClock, memoryStore, setup } from "./helpers";

const PUSH_UPS = ["knee-push-up", "incline-push-up", "wide-push-up", "diamond-push-up", "decline-push-up", "pike-push-up", "deficit-push-up", "archer-push-up", "band-push-up"];

test("every push-up variation has a from-above view", () => {
  for (const id of [...PUSH_UPS, "vest-push-up"]) expect(TOP[id], id).toBeDefined();
});

describe("picking exercises", () => {
  test("the pickers offer the built-in push-up variations before you have used them", () => {
    const { engine } = setup();
    const ids = engine.exerciseChoices().map((e) => e.id);
    for (const id of [...PUSH_UPS, "renegade-row"]) expect(ids).toContain(id);
    expect(engine.exercises().some((e) => e.id === "pike-push-up")).toBe(false);
  });

  test("each exercise is offered once, your own version first", () => {
    const { engine } = setup();
    engine.ensureExercise("pike-push-up");
    engine.updateExercise("pike-push-up", { ...engine.exercise("pike-push-up"), sets: 5 });
    const pikes = engine.exerciseChoices().filter((e) => e.id === "pike-push-up");
    expect(pikes).toHaveLength(1);
    expect(pikes[0]!.sets).toBe(5);
  });

  test("picking one adds it to your library so a routine can use it", () => {
    const { engine } = setup();
    engine.ensureExercise("diamond-push-up");
    engine.addToRoutine("C", "diamond-push-up");
    expect(engine.routines().find((r) => r.id === "C")!.blocks.at(-1)!.exerciseIds).toEqual(["diamond-push-up"]);
    expect(engine.exercise("diamond-push-up").restSec).toBe(engine.settings().restDefaults.accessory);
  });

  test("a new exercise can be swapped in for today", () => {
    const { engine } = setup();
    engine.startWorkout("C");
    engine.ensureExercise("decline-push-up");
    engine.swapExercise("vest-push-up", "decline-push-up");
    const shown = engine.workoutView()!.blocks.flatMap((b) => b.exercises.map((e) => e.exercise.id));
    expect(shown).toContain("decline-push-up");
  });

  test("an unknown exercise is refused", () => {
    const { engine } = setup();
    expect(() => engine.ensureExercise("moon-walk")).toThrow();
  });

  test("every built-in exercise has a movement animation", () => {
    for (const e of catalogExercises()) expect(MOVES[e.id], e.id).toBeDefined();
  });
});

describe("pull-ups and chin-ups", () => {
  test("both are offered, join the library with the compound rest, and can be logged", () => {
    const { engine } = setup();
    const ids = engine.exerciseChoices().map((e) => e.id);
    expect(ids).toContain("pull-up");
    expect(ids).toContain("chin-up");
    engine.ensureExercise("pull-up");
    expect(engine.exercise("pull-up").restSec).toBe(engine.settings().restDefaults.compound);
    engine.startWorkout("C");
    engine.swapExercise("vest-push-up", "pull-up");
    const shown = () => engine.workoutView()!.blocks.flatMap((b) => b.exercises).find((e) => e.exercise.id === "pull-up");
    expect(shown()).toBeDefined();
    const { set } = engine.logSet("pull-up", { load: 0, amount: 6 });
    expect(set.load).toBe(0);
    expect(shown()!.logged).toHaveLength(1);
  });
});

describe("common gym movements", () => {
  const BENCH_AND_DUMBBELL = ["chest-supported-row", "db-pullover", "db-bench-press", "incline-db-press", "seated-db-press", "bulgarian-split-squat", "db-hip-thrust"];
  const CABLE = ["single-arm-cable-row", "close-grip-pulldown", "cable-fly", "cable-triceps-extension", "pallof-press", "cable-crunch"];
  const DUMBBELL = ["db-curl", "hammer-curl"];
  const NEW = ["machine-row", ...BENCH_AND_DUMBBELL, ...CABLE, ...DUMBBELL];

  test("all sixteen are offered without joining the library", () => {
    const { engine } = setup();
    expect(NEW).toHaveLength(16);
    const offered = engine.exerciseChoices().map((e) => e.id);
    const mine = engine.exercises().map((e) => e.id);
    for (const id of NEW) {
      expect(offered).toContain(id);
      expect(mine).not.toContain(id);
    }
  });

  test("each asks for its equipment, and only the machine row needs the gym", () => {
    const { engine } = setup();
    for (const place of ["home", "gym"] as const) {
      const list = new Map(engine.pickList(place).map((x) => [x.exercise.id, x]));
      expect(list.get("machine-row")!.need.items).toEqual(["row"]);
      for (const id of BENCH_AND_DUMBBELL) expect(list.get(id)!.need, id).toEqual({ items: ["dumbbell", "bench"], match: "all" });
      for (const id of CABLE) expect(list.get(id)!.need.items, id).toEqual(["cable"]);
      for (const id of DUMBBELL) expect(list.get(id)!.need.items, id).toEqual(["dumbbell"]);
      for (const id of NEW) expect(list.get(id)!.ready, `${id} at ${place}`).toBe(!(place === "home" && id === "machine-row"));
    }
  });

  test("each starting load is one you can set at home and at the gym", () => {
    const { engine } = setup();
    for (const e of catalogExercises().filter((e) => NEW.includes(e.id))) {
      for (const place of ["home", "gym"] as const) {
        engine.setPlace(place);
        const steps = ladderFor(e.loadKind, engine.equipment()).map((s) => s.value);
        expect(steps, `${e.id} at ${place}`).toContain(e.startLoad);
      }
    }
  });

  test("each can be picked and logged at the gym and then at home", () => {
    for (const id of NEW) {
      const { engine, clock } = setup();
      engine.ensureExercise(id);
      const { startLoad, min } = engine.exercise(id);
      for (const place of ["gym", "home"] as const) {
        engine.setPlace(place);
        engine.startWorkout("C");
        engine.swapExercise("vest-push-up", id);
        expect(engine.logSet(id, { load: startLoad, amount: min }).set.load, `${id} at ${place}`).toBe(startLoad);
        engine.finishWorkout();
        clock.advance(48 * 3600_000);
      }
    }
  });

  test("opening existing data adds none of them to the library or routines", () => {
    const mem = memoryStore(seedState());
    const engine = createEngine(mem.store, fakeClock());
    engine.pickList();
    const mine = engine.exercises().map((e) => e.id);
    const planned = engine.routines().flatMap((r) => r.blocks.flatMap((b) => b.exerciseIds));
    for (const id of NEW) expect([...mine, ...planned]).not.toContain(id);
  });
});
