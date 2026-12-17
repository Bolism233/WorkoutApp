import { describe, expect, test } from "vitest";
import { catalogExercises } from "../src/engine/seed";
import { MOVES } from "../src/ui/figure";
import { TOP } from "../src/ui/topview";
import { setup } from "./helpers";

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
