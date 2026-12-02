import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { mergeStates } from "../src/engine/sync";
import { HOUR, fakeClock, logAll, memoryStore, setup } from "./helpers";

describe("review fixes", () => {
  test("sets adjusted down to a lighter load don't count as hitting the heavier one", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.logSet("cable-row", { load: 60, amount: 12 });
    logAll(engine, "cable-row", 55, [12, 12]);
    engine.finishWorkout();
    expect(engine.targetFor("cable-row").load).toBe(60);
  });

  test("sets logged before skipping an exercise don't count toward progression", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.logSet("db-row", { load: 35, amount: 3 });
    engine.skipExercise("db-row");
    engine.finishWorkout();
    expect(engine.targetFor("db-row").load).toBe(25);
  });

  test("with the last exercise of a superset skipped, rest starts after the first", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.skipExercise("band-pull-apart");
    expect(engine.logSet("face-pull", { load: 20, amount: 12 }).restSec).toBe(60);
  });

  test("once the last exercise of a superset is finished, the others still get rest", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    logAll(engine, "band-pull-apart", 0, [15, 15, 15]);
    expect(engine.logSet("face-pull", { load: 20, amount: 12 }).restSec).toBe(60);
  });

  test("timed exercises add seconds, never load", () => {
    const { engine } = setup();
    const id = engine.addExercise({ name: "Vest plank", loadKind: "vest", measure: "time", min: 30, max: 45, sets: 3, role: "hold", startLoad: 2 });
    engine.addToRoutine("A", id);
    engine.startWorkout("A");
    logAll(engine, id, 2, [45, 45, 45]);
    engine.finishWorkout();
    const t = engine.targetFor(id);
    expect([t.load, t.amount]).toEqual([2, 50]);
  });

  test("an idle workout is closed when the app comes back, before starting a new one", () => {
    const { engine, clock } = setup();
    engine.startWorkout("A");
    clock.advance(13 * HOUR);
    engine.checkIdle();
    expect(engine.workoutView()).toBeNull();
    expect(() => engine.startWorkout()).not.toThrow();
  });

  test("starting a workout also closes an idle one first", () => {
    const { engine, clock } = setup();
    engine.startWorkout("A");
    clock.advance(13 * HOUR);
    expect(() => engine.startWorkout()).not.toThrow();
  });

  test("an edited set wins over the older online copy", () => {
    const clock = fakeClock();
    const engine = createEngine(memoryStore().store, clock);
    engine.startWorkout("A");
    const s = engine.logSet("cable-row", { load: 150, amount: 12 }).set;
    engine.finishWorkout();
    const online = structuredClone(engine.snapshot().workouts);
    clock.advance(60_000);
    engine.editSet(s.id, { load: 50 });
    const merged = mergeStates(engine.snapshot(), 0, { config: null, workouts: online });
    expect(merged.state.workouts[0]!.sets[0]!.load).toBe(50);
    // and the other direction: a phone holding the stale copy takes the edit
    const other = mergeStates({ ...engine.snapshot(), workouts: online }, 0, { config: null, workouts: engine.snapshot().workouts });
    expect(other.state.workouts[0]!.sets[0]!.load).toBe(50);
  });

  test("a merge never leaves two workouts in progress", () => {
    const { engine, clock } = setup();
    engine.startWorkout("A");
    const a = structuredClone(engine.snapshot());
    const other = setup();
    other.clock.advance(HOUR);
    other.engine.startWorkout("B");
    const merged = mergeStates(a, 0, { config: null, workouts: other.engine.snapshot().workouts });
    expect(merged.state.workouts.filter((w) => w.status === "in-progress")).toHaveLength(1);
    void clock;
  });
});
