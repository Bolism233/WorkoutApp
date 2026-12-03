import { describe, expect, test } from "vitest";
import { setup } from "./helpers";

describe("Home muscle map data", () => {
  test("lists the next routine's exercises in order with their sets and muscles", () => {
    const { engine } = setup();
    const { exercises } = engine.home().next;
    expect(exercises.map((e) => e.id)).toEqual(["cable-row", "lat-pulldown", "db-row", "face-pull", "band-pull-apart"]);
    expect(exercises[1]).toMatchObject({ name: "Lat pulldown", sets: 3, primary: ["lats"], secondary: ["biceps", "upper-back", "rear-delts"] });
  });

  test("routine A loads: 3 sets, primary counts 1 per set, secondary 0.5", () => {
    const { engine } = setup();
    expect(engine.home().next.muscleLoad).toEqual({
      lats: 9, // primary in row, pulldown, db row
      "upper-back": 13.5, // primary in row, db row, face pull, pull-apart (12) + secondary in pulldown (1.5)
      "rear-delts": 10.5, // primary in face pull, pull-apart (6) + secondary in row, pulldown, db row (4.5)
      biceps: 6, // secondary in row, pulldown, db row, face pull
      forearms: 3, // secondary in row, db row
      traps: 3, // secondary in face pull, pull-apart
    });
  });

  test("an exercise without muscle data is listed with empty arrays and adds no load", () => {
    const { engine } = setup();
    const id = engine.addExercise({ name: "Mystery move", loadKind: "bodyweight", measure: "reps", min: 8, max: 12, sets: 4, role: "accessory", startLoad: 0 });
    engine.addToRoutine("A", id);
    const { exercises, muscleLoad } = engine.home().next;
    expect(exercises.at(-1)).toEqual({ id, name: "Mystery move", sets: 4, primary: [], secondary: [] });
    expect(muscleLoad.lats).toBe(9);
    expect(Object.keys(muscleLoad)).toHaveLength(6);
  });
});
