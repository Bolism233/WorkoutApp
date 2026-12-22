import { describe, expect, test } from "vitest";
import { decodeBackup, encodeBackup } from "../src/engine/backup";
import { createEngine } from "../src/engine/engine";
import { DEFAULT_GEAR, gearOf } from "../src/engine/gear";
import { ladderFor, platesFor, platesPerSide } from "../src/engine/ladder";
import { catalogExercises, seedState } from "../src/engine/seed";
import type { Exercise, Place, State } from "../src/engine/types";
import { HOUR, fakeClock, logAll, memoryStore, setup } from "./helpers";

type Ctx = ReturnType<typeof setup>;
type Engine = Ctx["engine"];

const BARBELL = ["barbell-bench-press", "barbell-squat", "barbell-deadlift", "barbell-row", "barbell-ohp"];
const MACHINE = ["leg-press", "leg-extension", "leg-curl", "leg-press-calf-raise"];
const NINE = [...BARBELL, ...MACHINE];

const loads = (engine: Engine, id: string, p: Place) => ladderFor(engine.exercise(id), engine.equipment(p)).map((s) => s.value);
const view = (engine: Engine, id: string) => engine.workoutView()!.blocks.flatMap((b) => b.exercises).find((e) => e.exercise.id === id)!;

/** A library with all nine, in one routine so a workout shows them. */
function lifting(): Ctx & { routine: string } {
  const ctx = setup();
  const routine = ctx.engine.addRoutine("Lifts");
  for (const id of NINE) {
    ctx.engine.ensureExercise(id);
    ctx.engine.addToRoutine(routine, id);
  }
  return { ...ctx, routine };
}

/** One finished workout at a place, logging each [exercise, load, amounts]. */
function workout({ engine, clock, routine }: Ctx & { routine: string }, place: Place, ...sets: [string, number, number[]][]) {
  engine.setPlace(place);
  const w = engine.startWorkout(routine);
  for (const [id, load, amounts] of sets) logAll(engine, id, load, amounts);
  const summary = engine.finishWorkout();
  clock.advance(24 * HOUR);
  return { id: w.id, summary };
}

describe("the nine built-ins", () => {
  test("are offered with their load kind, range, rest and starting load", () => {
    const { engine } = setup();
    const rows = NINE.map((id) => {
      const e = engine.exerciseChoices().find((x) => x.id === id)!;
      return [e.id, e.loadKind, gearOf(e).items.join("+"), `${e.min}-${e.max}`, e.role, e.startLoad, e.sets, e.restSec, e.measure, e.cues?.length];
    });
    expect(rows).toEqual([
      ["barbell-bench-press", "barbell", "bench+barbell+rack", "6-10", "compound", 65, 3, 90, "reps", 3],
      ["barbell-squat", "barbell", "barbell+rack", "6-10", "compound", 65, 3, 90, "reps", 3],
      ["barbell-deadlift", "barbell", "barbell", "5-8", "compound", 95, 3, 90, "reps", 3],
      ["barbell-row", "barbell", "barbell", "8-12", "compound", 65, 3, 90, "reps", 3],
      ["barbell-ohp", "barbell", "barbell+rack", "6-10", "compound", 45, 3, 90, "reps", 3],
      ["leg-press", "machine", "legpress", "8-12", "compound", 90, 3, 90, "reps", 3],
      ["leg-extension", "machine", "legext", "10-15", "accessory", 40, 3, 60, "reps", 3],
      ["leg-curl", "machine", "legcurl", "10-15", "accessory", 40, 3, 60, "reps", 3],
      ["leg-press-calf-raise", "machine", "legpress", "10-15", "accessory", 90, 3, 60, "reps", 3],
    ]);
    for (const e of catalogExercises().filter((x) => NINE.includes(x.id))) expect(gearOf(e).match).toBe("all");
  });

  test("can be done at the gym and not at home, until home has the equipment", () => {
    const { engine } = setup();
    const ready = (p: Place) => engine.pickList(p).filter((x) => x.ready && NINE.includes(x.exercise.id)).map((x) => x.exercise.id);
    expect(ready("gym")).toEqual(NINE);
    expect(ready("home")).toEqual([]);
    engine.toggleGear("home", "barbell");
    expect(ready("home")).toEqual(["barbell-deadlift", "barbell-row"]);
    engine.toggleGear("home", "rack");
    expect(ready("home")).toEqual(BARBELL);
  });

  test("start on the default loads", () => {
    const { engine } = setup();
    for (const id of NINE) engine.ensureExercise(id);
    for (const id of NINE) {
      const start = engine.exercise(id).startLoad;
      for (const p of ["home", "gym"] as const) expect(engine.targetFor(id, p).load, `${id} ${p}`).toBe(start);
    }
  });
});

describe("barbell loads", () => {
  test("step from the empty bar up to the most the bar takes", () => {
    const { engine } = setup();
    for (const p of ["home", "gym"] as const) {
      const all = ladderFor("barbell", engine.equipment(p)).map((s) => s.value);
      expect([all[0], all[1], all.at(-1)]).toEqual([45, 50, 405]);
    }
    engine.updateEquipment({ barbell: { bar: 35, max: 50, step: 2.5 } });
    expect(ladderFor("barbell", engine.equipment("home")).map((s) => s.value)).toEqual([35, 37.5, 40, 42.5, 45, 47.5, 50]);
    engine.updateEquipment({ barbell: { bar: 45, max: 20, step: 5 } });
    expect(ladderFor("barbell", engine.equipment("home")).map((s) => s.value)).toEqual([45]);
  });

  test("show the plates for each side, heaviest and fewest first", () => {
    const { engine } = setup();
    const eq = engine.equipment("gym");
    expect(platesPerSide(45, eq)).toEqual([]);
    expect(platesPerSide(65, eq)).toEqual([10]);
    expect(platesPerSide(135, eq)).toEqual([45]);
    expect(platesPerSide(140, eq)).toEqual([45, 2.5]);
    expect(platesPerSide(405, eq)).toEqual([45, 45, 45, 45]);
    expect(platesPerSide(40, eq)).toBeNull();
    expect(platesPerSide(47.5, eq)).toBeNull();
    engine.updateEquipment({ barbell: { bar: 45, max: 405, step: 2.5 } }, "gym");
    expect(platesPerSide(47.5, engine.equipment("gym"))).toEqual([1.25]);
    expect(platesPerSide(142.5, engine.equipment("gym"))).toEqual([45, 2.5, 1.25]);
    for (const v of ladderFor("barbell", engine.equipment("gym"))) {
      const sides = platesPerSide(v.value, engine.equipment("gym"))!;
      expect(45 + 2 * sides.reduce((a, b) => a + b, 0)).toBe(v.value);
    }
    // the cable's plate helper is still only for the cable
    expect(platesFor(50, engine.equipment("home"))).toEqual([25, 25]);
  });
});

describe("leg machine loads", () => {
  test("each machine has its own range, and changing one leaves the others alone", () => {
    for (const p of ["home", "gym"] as const) {
      const { engine, reopen } = lifting();
      expect([loads(engine, "leg-press", p)[0], loads(engine, "leg-press", p).at(-1)]).toEqual([10, 500]);
      expect(loads(engine, "leg-extension", p).at(-1)).toBe(200);
      expect(loads(engine, "leg-curl", p).at(-1)).toBe(200);
      engine.updateEquipment({ machines: { legext: { max: 150, step: 5 } } }, p);
      engine.updateEquipment({ machines: { legcurl: { max: 100, step: 2.5 } } }, p);
      const again = reopen();
      expect(loads(again, "leg-extension", p).slice(0, 2)).toEqual([5, 10]);
      expect(loads(again, "leg-extension", p).at(-1)).toBe(150);
      expect(loads(again, "leg-curl", p).slice(0, 3)).toEqual([2.5, 5, 7.5]);
      expect(loads(again, "leg-curl", p).at(-1)).toBe(100);
      expect(loads(again, "leg-press", p).at(-1)).toBe(500);
      // the calf raise is done on the leg press
      expect(loads(again, "leg-press-calf-raise", p)).toEqual(loads(again, "leg-press", p));
      const other = p === "home" ? "gym" : "home";
      expect(loads(again, "leg-extension", other).at(-1)).toBe(200);
    }
  });

  test("the gym never takes home's barbell or machines", () => {
    const { engine } = lifting();
    engine.updateEquipment({ barbell: { bar: 15, max: 95, step: 5 }, machines: { legpress: { max: 100, step: 5 } } });
    expect(loads(engine, "barbell-row", "gym")[0]).toBe(45);
    expect(loads(engine, "leg-press", "gym").at(-1)).toBe(500);
  });

  test("a range is never empty", () => {
    const { engine } = lifting();
    engine.updateEquipment({ machines: { legext: { max: 5, step: 10 } } });
    expect(loads(engine, "leg-extension", "home")).toEqual([10]);
  });
});

describe("targets", () => {
  test("a barbell carries on from the other place the first time, then keeps its own", () => {
    const ctx = lifting();
    const { engine } = ctx;
    workout(ctx, "gym", ["barbell-squat", 135, [8, 8, 8]]);
    expect(engine.targetFor("barbell-squat", "home")).toMatchObject({ load: 135, amount: 9 });
    workout(ctx, "home", ["barbell-squat", 95, [6, 6, 6]]);
    expect(engine.targetFor("barbell-squat", "home")).toMatchObject({ load: 95, amount: 7 });
    expect(engine.targetFor("barbell-squat", "gym")).toMatchObject({ load: 135, amount: 9 });
  });

  test("a leg machine counts only the same place, and says so the first time", () => {
    const ctx = lifting();
    const { engine } = ctx;
    workout(ctx, "gym", ["leg-press", 180, [10, 10, 10]], ["barbell-row", 95, [8, 8, 8]]);
    engine.startWorkout(ctx.routine);
    expect(view(engine, "leg-press")).toMatchObject({ firstHere: false, target: { load: 180, amount: 11 } });
    engine.setPlace("home");
    expect(view(engine, "leg-press")).toMatchObject({ firstHere: true, last: null, target: { load: 90, amount: 8 } });
    expect(view(engine, "barbell-row")).toMatchObject({ firstHere: false, target: { load: 95, amount: 9 } });
    expect(view(engine, "leg-curl").firstHere).toBe(false);
  });

  test("step up once every set reaches the top of the range", () => {
    const ctx = lifting();
    const { engine } = ctx;
    const { summary } = workout(ctx, "gym", ["barbell-bench-press", 135, [10, 10, 10]], ["leg-extension", 70, [15, 15, 15]]);
    expect(summary.movedUp).toEqual(["Barbell bench press", "Leg extension"]);
    expect(engine.targetFor("barbell-bench-press", "gym")).toMatchObject({ load: 140, amount: 6, movedUp: true, plates: null });
    expect(engine.targetFor("leg-extension", "gym")).toMatchObject({ load: 80, amount: 10, movedUp: true, plates: null });
  });

  test("at the top of a machine, add reps instead", () => {
    const ctx = lifting();
    workout(ctx, "gym", ["leg-curl", 200, [15, 15, 15]]);
    expect(ctx.engine.targetFor("leg-curl", "gym")).toMatchObject({ load: 200, amount: 16, top: true });
  });

  test("warm-up sets ramp up to the target, never below the empty bar", () => {
    const ramp = (id: string, load: number) => {
      const ctx = lifting();
      ctx.engine.saveRoutine(ctx.routine, { name: "Lifts", blocks: [{ exerciseIds: [id] }], warmup: [] });
      workout(ctx, "gym", [id, load, [8, 8, 8]]);
      ctx.engine.startWorkout(ctx.routine);
      return view(ctx.engine, id).rampUp.map((r) => [r.load, r.amount]);
    };
    expect(ramp("barbell-squat", 200)).toEqual([[100, 8], [150, 4]]);
    expect(ramp("barbell-squat", 65)).toEqual([[45, 8]]);
    expect(ramp("barbell-squat", 45)).toEqual([]);
    expect(ramp("leg-press", 200)).toEqual([[100, 8], [150, 4]]);
    expect(ramp("leg-press", 90)).toEqual([[40, 8], [60, 4]]);
  });

  test("last time, past sets and progress follow the place", () => {
    for (const id of ["barbell-deadlift", "leg-press"]) {
      const ctx = lifting();
      const { engine } = ctx;
      workout(ctx, "gym", [id, 100, [8, 8, 8]]);
      expect(engine.progressPlaces(id)).toEqual([]);
      const home = workout(ctx, "home");
      engine.addSet(home.id, id, { load: 120, amount: 6 });
      expect(engine.progressPlaces(id)).toEqual(["home", "gym"]);
      expect(engine.progress(id, "gym").map((p) => [p.load, p.y, p.byAmount])).toEqual([[100, 8, true]]);
      expect(engine.progress(id).map((p) => [p.load, p.y, p.loadLabel])).toEqual([[100, 100, "100 lb"], [120, 120, "120 lb"]]);
      engine.startWorkout(ctx.routine);
      expect(view(engine, id).last).toMatchObject({ load: 120, amounts: [6] });
      engine.setPlace("gym");
      expect(view(engine, id).last).toMatchObject({ load: 100, amounts: [8, 8, 8] });
    }
  });
});

describe("your own exercises", () => {
  const base = { name: "Mine", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 60 } as const;

  test("can use either new weight type", () => {
    const { engine, reopen } = setup();
    const bar = engine.addExercise({ ...base, loadKind: "barbell" });
    const plain = engine.addExercise({ ...base, loadKind: "machine" });
    const ext = engine.addExercise({ ...base, loadKind: "machine", gear: { items: ["bench", "legext", "legpress"], match: "all" } });
    engine.updateEquipment({ machines: { legext: { max: 100, step: 20 }, legpress: { max: 300, step: 10 } } });
    const again = reopen();
    expect(gearOf(again.exercise(bar))).toEqual({ items: ["barbell"], match: "all" });
    expect(gearOf(again.exercise(plain))).toEqual({ items: [], match: "all" });
    expect(again.targetFor(bar, "home").load).toBe(60);
    // no leg machine named: 200 by 10; otherwise the first one named
    expect([loads(again, plain, "home")[0], loads(again, plain, "home").at(-1)]).toEqual([10, 200]);
    expect(loads(again, ext, "home")).toEqual([20, 40, 60, 80, 100]);
    expect(loads(again, ext, "gym").at(-1)).toBe(200);
  });
});

describe("data from before barbells and leg machines", () => {
  const older = (): State => {
    const state = seedState();
    state.settings.gear = { home: ["cable", "bench"], gym: ["cable", "row", "bench", "dumbbell", "bar"] };
    state.settings.gymWeights = { dumbbell: { min: 5, max: 80, step: 5 }, cableStack: { max: 150, step: 10 } };
    return state;
  };

  test("keeps the saved gear and gym weights, and nothing is written on opening", () => {
    const state = older();
    const mem = memoryStore(state);
    const engine = createEngine(mem.store, fakeClock());
    for (const p of ["home", "gym"] as const) {
      engine.equipment(p);
      engine.pickList(p);
    }
    expect(mem.saved()!.settings).toEqual(state.settings);
    expect(mem.saved()!.equipment).toEqual(state.equipment);
    expect(engine.gearAt("gym")).toEqual(state.settings.gear!.gym);
    expect(engine.equipment("gym").dumbbell.max).toBe(80);
    expect(engine.equipment("gym").barbell).toEqual({ bar: 45, max: 405, step: 5 });
    engine.toggleGear("gym", "legpress");
    expect(engine.gearAt("gym")).toEqual(["cable", "row", "bench", "dumbbell", "bar", "legpress"]);
  });

  test("a gym list never saved now has all five; home has none of them", () => {
    const { engine } = setup();
    const five = ["barbell", "rack", "legpress", "legext", "legcurl"];
    expect(engine.gearAt("gym").slice(-5)).toEqual(five);
    expect(engine.gearAt("home").filter((g) => five.includes(g))).toEqual([]);
    expect(DEFAULT_GEAR.home).toEqual(engine.gearAt("home"));
  });

  test("changing a new weight at the gym keeps the ones already set", () => {
    const engine = createEngine(memoryStore(older()).store, fakeClock());
    engine.updateEquipment({ barbell: { bar: 45, max: 315, step: 10 } }, "gym");
    engine.updateEquipment({ machines: { legpress: { max: 600, step: 10 } } }, "gym");
    expect(engine.settings().gymWeights).toEqual({
      dumbbell: { min: 5, max: 80, step: 5 },
      cableStack: { max: 150, step: 10 },
      barbell: { bar: 45, max: 315, step: 10 },
      machines: { legpress: { max: 600, step: 10 } },
    });
  });
});

describe("backups", () => {
  const changed = () => {
    const ctx = lifting();
    ctx.engine.updateEquipment({ barbell: { bar: 35, max: 225, step: 2.5 }, machines: { legext: { max: 120, step: 5 } } });
    ctx.engine.updateEquipment({ barbell: { bar: 45, max: 500, step: 10 }, machines: { legpress: { max: 700, step: 10 } } }, "gym");
    ctx.engine.toggleGear("home", "barbell");
    workout(ctx, "gym", ["leg-press", 270, [10, 10, 10]], ["barbell-row", 95, [8, 8, 8]]);
    return ctx;
  };

  test("go round with the new weights, gear and workouts", async () => {
    const from = changed().engine;
    const data = await decodeBackup(await encodeBackup(from.backupData()));
    const { engine } = setup();
    engine.restoreBackup(data);
    for (const p of ["home", "gym"] as const) {
      expect(engine.equipment(p)).toEqual(from.equipment(p));
      expect(engine.gearAt(p)).toEqual(from.gearAt(p));
    }
    expect(engine.targetFor("leg-press", "gym").load).toBe(270);
    expect(engine.targetFor("barbell-row", "gym").load).toBe(95);
  });

  test("an older one doesn't wipe the barbell and machine weights set on this phone", () => {
    const old = setup().engine;
    old.updateEquipment({ dumbbell: { min: 5, max: 90, step: 5 } }, "gym");
    const data = structuredClone(old.backupData());
    const { engine } = changed();
    engine.restoreBackup(data);
    expect(engine.equipment("home").barbell).toEqual({ bar: 35, max: 225, step: 2.5 });
    expect(engine.equipment("home").machines).toEqual({ legext: { max: 120, step: 5 } });
    expect(engine.equipment("gym").dumbbell.max).toBe(90);
    expect(engine.equipment("gym").barbell!.max).toBe(500);
    expect(engine.equipment("gym").machines!.legpress!.max).toBe(700);
  });
});

describe("types", () => {
  test("a stored exercise of a new kind keeps its own name and gear", () => {
    const { engine } = setup();
    engine.ensureExercise("leg-press");
    const e: Exercise = engine.exercise("leg-press");
    expect(e.gear).toBeUndefined();
    engine.updateExercise("leg-press", { loadKind: "vest" });
    expect(gearOf(engine.exercise("leg-press")).items).toEqual(["vest"]);
  });
});
