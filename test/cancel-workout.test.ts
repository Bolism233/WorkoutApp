import { describe, expect, test } from "vitest";
import { setup } from "./helpers";

describe("cancelling a workout before any set is logged", () => {
  test("it leaves no trace: no workout in progress, nothing in history, the rotation is unchanged", () => {
    const { engine } = setup();
    const next = engine.home().next.id;
    engine.startWorkout("B");
    engine.cancelWorkout();
    expect(engine.workoutView()).toBeNull();
    expect(engine.history()).toEqual([]);
    expect(engine.home().next.id).toBe(next);
  });

  test("a different routine can be started straight after", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.cancelWorkout();
    engine.startWorkout("C");
    expect(engine.workoutView()!.routine.id).toBe("C");
  });

  test("once a set is logged it can't be cancelled, so no work is lost", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    const ex = engine.workoutView()!.blocks[0]!.exercises[0]!;
    engine.logSet(ex.exercise.id, { load: ex.target.load, amount: ex.target.amount });
    expect(() => engine.cancelWorkout()).toThrow();
    expect(engine.workoutView()).not.toBeNull();
  });
});
