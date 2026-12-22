import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { ladderFor, platesFor, stepDown, stepUp } from "../src/engine/ladder";
import { seedState } from "../src/engine/seed";
import type { Place } from "../src/engine/types";
import { HOUR, fakeClock, logAll, memoryStore, setup } from "./helpers";

type Ctx = ReturnType<typeof setup>;
type Engine = Ctx["engine"];

const view = (engine: Engine, id: string) => engine.workoutView()!.blocks.flatMap((b) => b.exercises).find((e) => e.exercise.id === id)!;

/** One finished workout at a place, logging each [exercise, load, amounts]. */
function workout({ engine, clock }: Ctx, place: Place, ...sets: [string, number, number[]][]) {
  engine.setPlace(place);
  const w = engine.startWorkout();
  for (const [id, load, amounts] of sets) logAll(engine, id, load, amounts);
  const summary = engine.finishWorkout();
  clock.advance(24 * HOUR);
  return { id: w.id, summary };
}

const target = (engine: Engine, id: string, p: Place) => engine.targetFor(id, p);

describe("the gym's weights", () => {
  test("home keeps its plates and dumbbells; the gym has a cable stack and heavier dumbbells", () => {
    const { engine } = setup();
    expect(engine.equipment("home").cableStack).toBeUndefined();
    expect(engine.equipment("home").dumbbell.max).toBe(35);
    expect(engine.equipment("gym").dumbbell).toEqual({ min: 5, max: 100, step: 5 });
    expect(engine.equipment("gym").cableStack).toEqual({ max: 200, step: 10 });
    const stack = ladderFor("cable", engine.equipment("gym")).map((s) => s.value);
    expect([stack[0], stack[1], stack.at(-1), stack.length]).toEqual([10, 20, 200, 20]);
    expect(platesFor(50, engine.equipment("gym"))).toBeNull();
    expect(platesFor(50, engine.equipment("home"))).toEqual([25, 25]);
  });

  test("bands, vest and bodyweight gear are the same in both places", () => {
    const { engine } = setup();
    const home = engine.equipment("home");
    const gym = engine.equipment("gym");
    for (const kind of ["band", "vest", "bodyweight"] as const) expect(ladderFor(kind, gym)).toEqual(ladderFor(kind, home));
  });

  test("the same object comes back until something changes", () => {
    const { engine } = setup();
    const gym = engine.equipment("gym");
    expect(engine.equipment("gym")).toBe(gym);
    engine.updateEquipment({ cableStack: { max: 150, step: 5 } }, "gym");
    expect(engine.equipment("gym")).not.toBe(gym);
    expect(engine.equipment("gym").cableStack).toEqual({ max: 150, step: 5 });
  });

  test("changing one place's weights leaves the other's alone", () => {
    const { engine, mem, reopen } = setup();
    engine.updateEquipment({ dumbbell: { min: 5, max: 120, step: 5 }, vest: { barLb: 4, bars: 2 } }, "gym");
    expect(mem.saved()!.settings.gymWeights).toEqual({ dumbbell: { min: 5, max: 120, step: 5 } });
    expect(reopen().equipment("gym").dumbbell.max).toBe(120);
    expect(engine.equipment("home").dumbbell.max).toBe(35);
    expect(engine.equipment("gym").vest.bars).toBe(10);
    engine.updateEquipment({ dumbbell: { min: 5, max: 40, step: 5 } });
    expect(engine.equipment("home").dumbbell.max).toBe(40);
    expect(engine.equipment("gym").dumbbell.max).toBe(120);
  });

  test("steps from a load that isn't on the ladder go to the nearest one in that direction", () => {
    const { engine } = setup();
    const stack = ladderFor("cable", engine.equipment("gym"));
    expect([stepDown(stack, 45).value, stepUp(stack, 45).value]).toEqual([40, 50]);
    expect([stepDown(stack, 40).value, stepUp(stack, 40).value]).toEqual([30, 50]);
    expect([stepDown(stack, 10).value, stepUp(stack, 200).value]).toEqual([10, 200]);
  });
});

describe("where you are", () => {
  test("a workout is stamped with the place, and it is the place while in progress", () => {
    const { engine } = setup();
    engine.setPlace("gym");
    const w = engine.startWorkout();
    expect(w.place).toBe("gym");
    expect(engine.placeOf(w.id)).toBe("gym");
    expect(engine.place()).toBe("gym");
  });

  test("switching in the middle of a workout moves the workout and the suggested load", () => {
    const { engine, mem } = setup();
    const w = engine.startWorkout();
    engine.setPlace("gym");
    expect(engine.workout(w.id)!.place).toBe("gym");
    expect(mem.saved()!.settings.place).toBe("gym");
    engine.updateExercise("cable-row", { startLoad: 45 });
    expect(view(engine, "cable-row").target).toMatchObject({ load: 40, plates: null });
    engine.setPlace("home");
    expect(engine.workout(w.id)!.place).toBe("home");
    expect(view(engine, "cable-row").target).toMatchObject({ load: 45 });
  });

  test("a synced workout in progress says where you are, and only what differs is written", () => {
    const { engine, mem, clock } = setup();
    engine.startWorkout();
    engine._mutate((s) => void (s.workouts.at(-1)!.place = "gym"));
    expect(engine.place()).toBe("gym");
    const saves = mem.saves();
    engine.setPlace("gym");
    expect(mem.saved()!.settings.place).toBe("gym");
    clock.advance(HOUR);
    engine.setPlace("gym");
    expect(mem.saves()).toBe(saves + 1);
  });

  test("a past workout can be logged and corrected at either place", () => {
    const { engine, clock } = setup();
    engine.setPlace("gym");
    const byDefault = engine.logPastWorkout("A", clock.now() - HOUR, 30);
    const chosen = engine.logPastWorkout("A", clock.now() - HOUR, 30, "home");
    expect(engine.placeOf(byDefault)).toBe("gym");
    expect(engine.placeOf(chosen)).toBe("home");
    engine.setWorkoutPlace(chosen, "gym");
    expect(engine.history().map((h) => h.place)).toEqual(["gym", "gym"]);
    expect(engine.place()).toBe("gym");
    engine.setWorkoutPlace(byDefault, "home");
    expect(engine.place()).toBe("gym");
  });

  test("correcting to the same place writes nothing; a change is marked for sync", () => {
    const { engine, mem, clock } = setup();
    const id = engine.logPastWorkout("A", clock.now() - HOUR, 30);
    clock.advance(HOUR);
    const saves = mem.saves();
    engine.setWorkoutPlace(id, "home");
    expect(mem.saves()).toBe(saves);
    engine.setWorkoutPlace(id, "gym");
    expect(engine.workout(id)!.updatedAt).toBe(clock.now());
  });

  test("setting the workout in progress moves you too", () => {
    const { engine } = setup();
    const w = engine.startWorkout();
    engine.setWorkoutPlace(w.id, "gym");
    expect(engine.place()).toBe("gym");
  });
});

describe("targets per place", () => {
  test("a cable starts from the starting load the first time at the gym, and says so", () => {
    const ctx = setup();
    const { engine } = ctx;
    workout(ctx, "home", ["cable-row", 80, [12, 12, 12]]);
    engine.setPlace("gym");
    engine.startWorkout("A");
    expect(view(engine, "cable-row")).toMatchObject({ firstHere: true, last: null, target: { load: 50, amount: 8, plates: null } });
    logAll(engine, "cable-row", 70, [8, 8, 8]);
    engine.finishWorkout();
    engine.startWorkout("A");
    expect(view(engine, "cable-row")).toMatchObject({ firstHere: false, last: { load: 70 }, target: { load: 70, amount: 9 } });
  });

  test("never done anywhere is not 'first time here', and only cables say it", () => {
    const ctx = setup();
    const { engine } = ctx;
    engine.startWorkout("A");
    expect(view(engine, "cable-row").firstHere).toBe(false);
    engine.cancelWorkout();
    workout(ctx, "home", ["db-row", 25, [8, 8, 8]], ["band-pull-apart", 1, [15, 15, 15]]);
    engine.setPlace("gym");
    engine.startWorkout("A");
    expect(view(engine, "db-row").firstHere).toBe(false);
    expect(view(engine, "band-pull-apart").firstHere).toBe(false);
  });

  test("alternating home and gym never pulls either one's targets back", () => {
    const ctx = setup();
    const { engine } = ctx;
    const home: number[] = [];
    const gym: number[] = [];
    for (let round = 0; round < 3; round++) {
      for (const [p, seen] of [["home", home], ["gym", gym]] as const) {
        const load = target(engine, "cable-row", p).load;
        seen.push(load);
        workout(ctx, p, ["cable-row", load, [12, 12, 12]]);
      }
    }
    expect(home).toEqual([50, 55, 60]);
    expect(gym).toEqual([50, 60, 70]);
  });

  test("the first gym dumbbell session carries on from home, then keeps its own and passes 35", () => {
    const ctx = setup();
    const { engine } = ctx;
    workout(ctx, "home", ["db-row", 35, [12, 12, 12]]);
    expect(target(engine, "db-row", "home")).toMatchObject({ load: 35, amount: 13, top: true });
    expect(target(engine, "db-row", "gym")).toMatchObject({ load: 40, amount: 8, movedUp: true });
    workout(ctx, "gym", ["db-row", 50, [12, 12, 12]]);
    expect(target(engine, "db-row", "gym")).toMatchObject({ load: 55, movedUp: true });
    expect(target(engine, "db-row", "home")).toMatchObject({ load: 35, amount: 13 });
  });

  test("with a dumbbell only done at the gym, home carries on from there, within its own range", () => {
    const ctx = setup();
    workout(ctx, "gym", ["db-row", 25, [9, 9, 9]]);
    expect(target(ctx.engine, "db-row", "home")).toMatchObject({ load: 25, amount: 10 });
  });

  test("a workout where the exercise was only warmed up doesn't count as done here", () => {
    const ctx = setup();
    const { engine } = ctx;
    workout(ctx, "home", ["db-row", 25, [9, 9, 9]]);
    engine.setPlace("gym");
    engine.startWorkout();
    engine.logSet("db-row", { load: 10, amount: 8, warmup: true });
    engine.finishWorkout();
    expect(target(engine, "db-row", "gym")).toMatchObject({ load: 25, amount: 10 });
  });

  test("bands, vest and bodyweight count every workout", () => {
    const ctx = setup();
    const { engine } = ctx;
    workout(ctx, "home", ["band-pull-apart", 0, [20, 20, 20]]);
    expect(target(engine, "band-pull-apart", "gym").load).toBe(1);
    workout(ctx, "gym", ["vest-split-squat", 4, [12, 12, 12]], ["dead-hang", 0, [30, 30, 30]]);
    expect(target(engine, "vest-split-squat", "home").load).toBe(5);
    expect(target(engine, "dead-hang", "home").amount).toBe(35);
  });

  test("old workouts without a place count as home", () => {
    const state = seedState();
    state.workouts.push({ id: "old", routineId: "A", startedAt: 1, lastActivityAt: 2, endedAt: 2, status: "finished", skipped: [], swaps: {}, sets: [1, 2, 3].map((n) => ({ id: `s${n}`, exerciseId: "cable-row", load: 80, amount: 12, warmup: false, at: n })) });
    const engine = createEngine(memoryStore(state).store, fakeClock());
    expect(engine.placeOf("old")).toBe("home");
    expect(engine.history()[0]!.place).toBe("home");
    expect(target(engine, "cable-row", "home").load).toBe(85);
    expect(target(engine, "cable-row", "gym").load).toBe(50);
  });

  test("warm-up sets come from the place's own ladder and history", () => {
    const ctx = setup();
    const { engine } = ctx;
    workout(ctx, "home", ["cable-row", 100, [8, 8, 8]]);
    workout(ctx, "gym", ["cable-row", 110, [8, 8, 8]]);
    engine.setPlace("gym");
    engine.startWorkout("A");
    expect(view(engine, "cable-row").rampUp.map((r) => r.load)).toEqual([50, 80]);
    engine.setPlace("home");
    expect(view(engine, "cable-row").rampUp.map((r) => r.load)).toEqual([50, 75]);
  });

  test("moving up is judged at the workout's own place", () => {
    const ctx = setup();
    workout(ctx, "home", ["cable-row", 80, [8, 8, 8]]);
    expect(workout(ctx, "gym", ["cable-row", 60, [12, 12, 12]]).summary.movedUp).toEqual(["Seated cable row"]);
  });

  test("correcting a finished workout's place changes both places' targets", () => {
    const ctx = setup();
    const { engine } = ctx;
    const { id } = workout(ctx, "home", ["cable-row", 80, [12, 12, 12]]);
    engine.setWorkoutPlace(id, "gym");
    expect(target(engine, "cable-row", "home").load).toBe(50);
    expect(target(engine, "cable-row", "gym").load).toBe(90);
  });

  test("sets added to a past workout count at its place, and the target follows", () => {
    const { engine, clock } = setup();
    const id = engine.logPastWorkout("A", clock.now() - HOUR, 30, "gym");
    for (let i = 0; i < 3; i++) engine.addSet(id, "cable-row", { load: 90, amount: 12 });
    expect(target(engine, "cable-row", engine.placeOf(id)).load).toBe(100);
    expect(target(engine, "cable-row", "home").load).toBe(50);
    expect(engine.targetFor("cable-row").load).toBe(50); // where you are: home
  });
});

describe("progress and picking per place", () => {
  test("progress can be narrowed to one place, and offers the choice only with both", () => {
    const ctx = setup();
    const { engine } = ctx;
    workout(ctx, "home", ["cable-row", 50, [8]], ["db-row", 25, [8]], ["band-pull-apart", 1, [15]]);
    expect(engine.progressPlaces("cable-row")).toEqual([]);
    workout(ctx, "gym", ["cable-row", 70, [8]], ["band-pull-apart", 1, [15]]);
    expect(engine.progressPlaces("cable-row")).toEqual(["home", "gym"]);
    expect(engine.progressPlaces("db-row")).toEqual([]);
    expect(engine.progressPlaces("band-pull-apart")).toEqual([]);
    expect(engine.progress("cable-row").map((p) => p.load)).toEqual([50, 70]);
    expect(engine.progress("cable-row", "home").map((p) => p.load)).toEqual([50]);
    expect(engine.progress("cable-row", "gym").map((p) => p.load)).toEqual([70]);
  });

  test("the pick list can be asked for another place without moving you", () => {
    const { engine } = setup();
    const ready = (p?: Place) => engine.pickList(p).filter((x) => x.ready).map((x) => x.exercise.id);
    expect(ready("gym")).not.toContain("band-pull-apart");
    expect(ready()).toContain("band-pull-apart");
    expect(engine.place()).toBe("home");
  });
});

describe("older data and backups", () => {
  test("opening and using older data adds no gym weights", () => {
    const mem = memoryStore(seedState());
    const engine = createEngine(mem.store, fakeClock());
    engine.equipment("gym");
    engine.setPlace("gym");
    engine.startWorkout();
    engine.workoutView();
    engine.finishWorkout();
    expect(mem.saved()!.settings).not.toHaveProperty("gymWeights");
    expect(mem.saved()!.equipment).not.toHaveProperty("cableStack");
  });

  test("an older backup keeps the gym weights already set", () => {
    const data = structuredClone(setup().engine.backupData());
    const { engine } = setup();
    engine.updateEquipment({ cableStack: { max: 150, step: 5 } }, "gym");
    engine.restoreBackup(data);
    expect(engine.equipment("gym").cableStack).toEqual({ max: 150, step: 5 });
  });

  test("a newer backup brings its gym weights and places back", () => {
    const from = setup();
    from.engine.updateEquipment({ cableStack: { max: 150, step: 5 } }, "gym");
    const id = from.engine.logPastWorkout("A", from.clock.now() - HOUR, 30, "gym");
    const data = structuredClone(from.engine.backupData());
    const { engine } = setup();
    engine.updateEquipment({ cableStack: { max: 100, step: 10 } }, "gym");
    engine.restoreBackup(data);
    expect(engine.equipment("gym").cableStack).toEqual({ max: 150, step: 5 });
    expect(engine.placeOf(id)).toBe("gym");
  });
});
