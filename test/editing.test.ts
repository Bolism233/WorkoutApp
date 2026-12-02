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
