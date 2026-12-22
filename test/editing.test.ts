import { describe, expect, test } from "vitest";
import { setup } from "./helpers";

describe("routine editing", () => {
  test("a new routine joins the end of the rotation", () => {
    const { engine } = setup();
    const id = engine.addRoutine("D · Arms");
    expect(engine.routines().map((r) => r.id).at(-1)).toBe(id);
  });

  test("reordering routines changes what comes next", () => {
    const { engine } = setup();
    engine.moveRoutine("C", -1); // A, C, B
    engine.startWorkout("A");
    engine.finishWorkout();
    expect(engine.home().next.id).toBe("C");
  });

  test("the last routine can't be deleted", () => {
    const { engine } = setup();
    engine.deleteRoutine("A");
    engine.deleteRoutine("B");
    expect(() => engine.deleteRoutine("C")).toThrow();
  });

  test("exercises can be added, removed and reordered", () => {
    const { engine } = setup();
    engine.addToRoutine("A", "dead-hang");
    expect(engine.routines()[0]!.blocks.at(-1)!.exerciseIds).toEqual(["dead-hang"]);
    engine.moveBlock("A", 4, -1);
    expect(engine.routines()[0]!.blocks[3]!.exerciseIds).toEqual(["dead-hang"]);
    engine.removeFromRoutine("A", "dead-hang");
    expect(engine.routines()[0]!.blocks.flatMap((b) => b.exerciseIds)).not.toContain("dead-hang");
  });

  test("grouping makes a superset of up to 3, and ungrouping splits it", () => {
    const { engine } = setup();
    engine.groupWithNext("A", 1); // lat pulldown + db row
    expect(engine.routines()[0]!.blocks[1]!.exerciseIds).toEqual(["lat-pulldown", "db-row"]);
    engine.groupWithNext("A", 1); // + face pull + band pull-apart would make 4
    expect(engine.routines()[0]!.blocks[1]!.exerciseIds).toHaveLength(2);
    engine.ungroup("A", 1);
    expect(engine.routines()[0]!.blocks[1]!.exerciseIds).toEqual(["lat-pulldown"]);
    expect(engine.routines()[0]!.blocks[2]!.exerciseIds).toEqual(["db-row"]);
  });

  test("a custom exercise gets targets like any other", () => {
    const { engine } = setup();
    const id = engine.addExercise({ name: "Cable curl", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 20 });
    expect(engine.exercise(id).restSec).toBe(60);
    expect(engine.targetFor(id).load).toBe(20);
  });

  test("editing an exercise's range changes its target", () => {
    const { engine } = setup();
    engine.updateExercise("cable-row", { min: 6, max: 10 });
    expect(engine.targetFor("cable-row").amount).toBe(6);
  });
});

describe("equipment profile", () => {
  test("changing dumbbell steps changes the ladder", () => {
    const { engine } = setup();
    engine.updateEquipment({ dumbbell: { min: 5, max: 35, step: 2.5 } });
    engine.startWorkout("A");
    for (const a of [12, 12, 12]) engine.logSet("db-row", { load: 25, amount: a });
    engine.finishWorkout();
    expect(engine.targetFor("db-row").load).toBe(27.5);
  });
});

describe("muscles and form cues", () => {
  test("starter exercises say what they work", () => {
    const { engine } = setup();
    expect(engine.exercise("cable-row").muscles).toEqual({ primary: ["lats", "upper-back"], secondary: ["biceps", "rear-delts", "forearms"] });
    expect(engine.exercise("pull-through").cues).toHaveLength(3);
  });

  test("data saved before muscles existed gets them on the next open", () => {
    const { engine, mem, reopen } = setup();
    engine._mutate((s) => {
      delete s.exercises["db-ohp"]!.muscles;
      delete s.exercises["db-ohp"]!.cues;
    });
    expect(mem.saved()!.exercises["db-ohp"]!.muscles).toBeUndefined();
    expect(reopen().exercise("db-ohp").muscles?.primary).toEqual(["front-delts", "side-delts"]);
  });

  test("a custom exercise can name its muscles", () => {
    const { engine } = setup();
    const id = engine.addExercise({ name: "Cable curl", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 20, muscles: { primary: ["biceps"], secondary: ["forearms"] } });
    expect(engine.exercise(id).muscles?.primary).toEqual(["biceps"]);
  });
});

describe("routine presets", () => {
  test("adding a preset creates a routine at the end of the rotation with its exercises", () => {
    const { engine } = setup();
    const id = engine.addRoutineFromPreset("upper");
    const r = engine.routines().at(-1)!;
    expect([r.id, r.name]).toEqual([id, "Upper body"]);
    expect(r.blocks.map((b) => b.exerciseIds)).toEqual([["cable-row"], ["cable-chest-press"], ["lat-pulldown"], ["db-ohp"], ["cable-curl", "triceps-pushdown"]]);
  });

  test("exercises the library lacks are added, with muscles and targets", () => {
    const { engine } = setup();
    engine.addRoutineFromPreset("lower");
    expect(engine.exercise("goblet-squat").muscles?.primary).toEqual(["quads", "glutes"]);
    expect(engine.targetFor("goblet-squat").load).toBe(30);
  });

  test("adding the same preset twice gives distinct names and leaves your edits to shared exercises alone", () => {
    const { engine } = setup();
    engine.updateExercise("cable-row", { min: 6, max: 10 });
    engine.addRoutineFromPreset("pull");
    engine.addRoutineFromPreset("pull");
    expect(engine.routines().slice(-2).map((r) => r.name)).toEqual(["Pull", "Pull 2"]);
    expect(engine.exercise("cable-row").max).toBe(10);
  });

  test("every preset only uses exercises that exist", () => {
    const { engine } = setup();
    for (const p of engine.routinePresets()) expect(() => engine.addRoutineFromPreset(p.id)).not.toThrow();
  });

  const ARM_WARMUP = ["Arm circles × 10 each way", "Band pull-aparts × 15", "Light band curls × 15", "Light band pushdowns × 15"];

  test.each([
    ["arms", "Arms", [["db-curl", "cable-triceps-extension"], ["hammer-curl", "triceps-pushdown"], ["cable-curl", "diamond-push-up"], ["farmer-carry"]]],
    ["quick-arms", "Quick arms", [["cable-curl", "triceps-pushdown"], ["hammer-curl", "diamond-push-up"]]],
    ["arms-shoulders", "Arms and shoulders", [["db-ohp"], ["lateral-raise", "face-pull"], ["db-curl", "triceps-pushdown"], ["hammer-curl", "cable-triceps-extension"]]],
  ])("the %s preset adds its supersets and warm-up at the end, and twice gives distinct names", (preset, name, blocks) => {
    const { engine } = setup();
    const id = engine.addRoutineFromPreset(preset);
    const r = engine.routines().at(-1)!;
    expect([r.id, r.name]).toEqual([id, name]);
    expect(r.blocks.map((b) => b.exerciseIds)).toEqual(blocks);
    expect(r.warmup).toEqual(ARM_WARMUP);
    for (const ex of blocks.flat()) expect(engine.exercise(ex).id).toBe(ex);
    engine.addRoutineFromPreset(preset);
    expect(engine.routines().slice(-2).map((x) => x.name)).toEqual([name, `${name} 2`]);
  });

  test("arm presets bring in the catalog exercises a fresh library lacks", () => {
    const { engine } = setup();
    const added = ["db-curl", "hammer-curl", "cable-triceps-extension", "diamond-push-up"];
    const library = () => engine.exercises().map((e) => e.id);
    for (const id of added) expect(library()).not.toContain(id);
    engine.addRoutineFromPreset("arms");
    for (const id of added) expect(library()).toContain(id);
  });

  test("the arm presets are listed after Pull, leaving the original six in order", () => {
    const { engine } = setup();
    expect(engine.routinePresets().map((p) => p.id)).toEqual(["full-body", "upper", "lower", "push", "pull", "arms", "quick-arms", "arms-shoulders", "core-carry"]);
  });

  test("a preset routine can be edited like any other", () => {
    const { engine } = setup();
    const id = engine.addRoutineFromPreset("core-carry");
    engine.removeFromRoutine(id, "dead-hang");
    expect(engine.routines().at(-1)!.blocks.flatMap((b) => b.exerciseIds)).not.toContain("dead-hang");
  });
});
