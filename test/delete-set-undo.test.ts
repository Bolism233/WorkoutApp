import { describe, expect, test } from "vitest";
import { logAll, setup } from "./helpers";

describe("undoing a set deletion", () => {
  test("restoring puts the identical set back at the same position", () => {
    const { engine } = setup();
    const w = engine.startWorkout("A");
    logAll(engine, "cable-row", 60, [12, 11, 10]);
    const before = structuredClone(engine.workout(w.id)!.sets);
    const d = engine.deleteSet(before[1]!.id);
    expect(engine.workout(w.id)!.sets).toHaveLength(2);
    engine.restoreSet(d);
    expect(engine.workout(w.id)!.sets).toEqual(before);
  });

  test("restoring twice is harmless", () => {
    const { engine } = setup();
    const w = engine.startWorkout("A");
    logAll(engine, "cable-row", 60, [12, 11]);
    const d = engine.deleteSet(engine.workout(w.id)!.sets[0]!.id);
    engine.restoreSet(d);
    engine.restoreSet(d);
    expect(engine.workout(w.id)!.sets).toHaveLength(2);
  });

  test("a finished workout's history and progress match after restore", () => {
    const { engine } = setup();
    const w = engine.startWorkout("A");
    logAll(engine, "cable-row", 60, [12, 12, 12]);
    engine.finishWorkout();
    const progress = structuredClone(engine.progress("cable-row"));
    const history = structuredClone(engine.history());
    const sets = structuredClone(engine.workout(w.id)!.sets);
    const d = engine.deleteSet(sets[2]!.id);
    expect(engine.workout(w.id)!.sets).toHaveLength(2);
    engine.restoreSet(d);
    expect(engine.workout(w.id)!.sets).toEqual(sets);
    expect(engine.progress("cable-row")).toEqual(progress);
    expect(engine.history()).toEqual(history);
  });

  test("restoring into a deleted workout throws", () => {
    const { engine } = setup();
    const w = engine.startWorkout("A");
    logAll(engine, "cable-row", 60, [12]);
    engine.finishWorkout();
    const d = engine.deleteSet(engine.workout(w.id)!.sets[0]!.id);
    engine.deleteWorkout(w.id);
    expect(() => engine.restoreSet(d)).toThrow();
  });
});
