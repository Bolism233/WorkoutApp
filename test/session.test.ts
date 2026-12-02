import { describe, expect, test } from "vitest";
import { HOUR, logAll, setup } from "./helpers";

describe("rest timer", () => {
  test("a single exercise rests 90 s after a compound set", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    expect(engine.logSet("cable-row", { load: 50, amount: 10 }).restSec).toBe(90);
  });

  test("in a superset, rest starts only after the last exercise of the pair", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    expect(engine.logSet("face-pull", { load: 20, amount: 12 }).restSec).toBeNull();
    expect(engine.logSet("band-pull-apart", { load: 0, amount: 15 }).restSec).toBe(60);
  });

  test("holds rest 45 s", () => {
    const { engine } = setup();
    engine.startWorkout("B");
    expect(engine.logSet("farmer-carry", { load: 35, amount: 30 }).restSec).toBe(45);
  });

  test("warm-up sets don't start the timer", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    expect(engine.logSet("cable-row", { load: 25, amount: 8, warmup: true }).restSec).toBeNull();
  });
});

describe("warm-ups", () => {
  test("each routine opens with its own checklist", () => {
    const { engine } = setup();
    engine.startWorkout("B");
    expect(engine.workoutView()!.warmup[0]).toBe("Bodyweight squats × 10");
  });

  test("ramp-up sets come before the first loaded exercise only, rounded onto the plates", () => {
    const { engine } = setup();
    engine.startWorkout("A"); // seated cable row starts at 50 lb
    const [first, second] = engine.workoutView()!.blocks.map((b) => b.exercises[0]!);
    expect(first!.rampUp.map((r) => [r.load, r.amount])).toEqual([[25, 8], [35, 4]]);
    expect(second!.rampUp).toEqual([]);
  });

  test("75% of 65 lb rounds down to 45 lb", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    logAll(engine, "cable-row", 60, [12, 12, 12]);
    engine.finishWorkout();
    engine.startWorkout("A");
    const row = engine.workoutView()!.blocks[0]!.exercises[0]!;
    expect(row.rampUp.map((r) => r.load)).toEqual([30, 45]);
  });

  test("ramp-up sets never count toward progression", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.logSet("cable-row", { load: 25, amount: 8, warmup: true });
    logAll(engine, "cable-row", 50, [12, 12, 12]);
    engine.finishWorkout();
    expect(engine.targetFor("cable-row").load).toBe(55);
  });

  test("both can be turned off", () => {
    const { engine } = setup();
    engine.updateSettings({ warmupChecklist: false, rampUpSets: false });
    engine.startWorkout("A");
    const v = engine.workoutView()!;
    expect(v.warmup).toEqual([]);
    expect(v.blocks[0]!.exercises[0]!.rampUp).toEqual([]);
  });

  test("bodyweight-only first exercises pass the ramp-up to the next loaded one", () => {
    const { engine } = setup();
    engine.startWorkout("C"); // vest push-up starts with no vest bars
    const [pushUp, press] = engine.workoutView()!.blocks.map((b) => b.exercises[0]!);
    expect(pushUp!.rampUp).toEqual([]);
    expect(press!.rampUp.map((r) => r.load)).toEqual([20, 30]);
  });
});

describe("when a workout doesn't go to plan", () => {
  test("a skipped exercise is marked done and doesn't change its target", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.skipExercise("db-row");
    expect(engine.workoutView()!.blocks[2]!.exercises[0]!.done).toBe(true);
    engine.finishWorkout();
    expect(engine.targetFor("db-row").load).toBe(25);
  });

  test("a swap shows the replacement today without changing the routine", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.swapExercise("lat-pulldown", "straight-arm-pulldown");
    const row = engine.workoutView()!.blocks[1]!.exercises[0]!;
    expect([row.exercise.id, row.swappedFrom]).toEqual(["straight-arm-pulldown", "lat-pulldown"]);
    engine.finishWorkout();
    expect(engine.routines()[0]!.blocks[1]!.exerciseIds).toEqual(["lat-pulldown"]);
  });

  test("sets done as a swap don't move the replacement's own progression", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    engine.swapExercise("lat-pulldown", "straight-arm-pulldown");
    logAll(engine, "straight-arm-pulldown", 30, [15, 15, 15]);
    engine.finishWorkout();
    expect(engine.targetFor("straight-arm-pulldown").load).toBe(30);
  });

  test("reopening mid-workout resumes with every logged set", () => {
    const { engine, reopen } = setup();
    engine.startWorkout("A");
    logAll(engine, "cable-row", 50, [12, 11]);
    const again = reopen();
    expect(again.home().inProgress?.setsLogged).toBe(2);
    expect(again.workoutView()!.blocks[0]!.exercises[0]!.logged).toHaveLength(2);
  });

  test("a workout idle for more than 12 hours closes as incomplete and keeps its sets", () => {
    const { engine, clock, reopen } = setup();
    engine.startWorkout("A");
    engine.logSet("cable-row", { load: 50, amount: 12 });
    clock.advance(13 * HOUR);
    const again = reopen();
    expect(again.workoutView()).toBeNull();
    expect(again.history()[0]).toMatchObject({ status: "incomplete", workingSets: 1 });
    expect(again.home().next.id).toBe("B");
  });

  test("a workout idle for 11 hours is still in progress", () => {
    const { engine, clock, reopen } = setup();
    engine.startWorkout("A");
    engine.logSet("cable-row", { load: 50, amount: 12 });
    clock.advance(11 * HOUR);
    expect(reopen().workoutView()).not.toBeNull();
  });

  test("the summary lists exercises that moved up", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    logAll(engine, "cable-row", 50, [12, 12, 12]);
    logAll(engine, "lat-pulldown", 50, [10, 9, 8]);
    expect(engine.finishWorkout().movedUp).toEqual(["Seated cable row"]);
  });
});

describe("history and progress", () => {
  test("history lists finished workouts newest first", () => {
    const { engine, clock } = setup();
    engine.startWorkout("A");
    engine.finishWorkout();
    clock.advance(24 * HOUR);
    engine.startWorkout("B");
    engine.finishWorkout();
    expect(engine.history().map((h) => h.routineName)).toEqual(["B · Functional Lower & Core", "A · Back & Pull"]);
  });

  test("the progress line tracks the best working load and leaves out warm-ups", () => {
    const { engine, clock } = setup();
    for (const load of [50, 55, 60]) {
      engine.startWorkout("A");
      engine.logSet("cable-row", { load: 25, amount: 8, warmup: true });
      logAll(engine, "cable-row", load, [12, 12, 12]);
      engine.finishWorkout();
      clock.advance(48 * HOUR);
    }
    expect(engine.progress("cable-row").map((p) => p.y)).toEqual([50, 55, 60]);
  });
});
