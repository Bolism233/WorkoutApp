import { describe, expect, test } from "vitest";
import { logAll, setup } from "./helpers";

/** Run one workout of a routine, logging the given sets, then finish it. */
function session(engine: ReturnType<typeof setup>["engine"], routineId: string, log: [string, number, number[]][]) {
  engine.startWorkout(routineId);
  for (const [id, load, amounts] of log) logAll(engine, id, load, amounts);
  engine.finishWorkout();
}

describe("cable double progression", () => {
  test("first time uses the starting load at the bottom of the range", () => {
    const { engine } = setup();
    const t = engine.targetFor("cable-row");
    expect([t.load, t.amount]).toEqual([50, 8]);
  });

  test("12/12/12 at 60 lb with an 8–12 range → 65 lb × 8, loaded 25 + 25 + 15", () => {
    const { engine } = setup();
    session(engine, "A", [["cable-row", 60, [12, 12, 12]]]);
    const t = engine.targetFor("cable-row");
    expect([t.load, t.amount, t.movedUp]).toEqual([65, 8, true]);
    expect(t.plates).toEqual([25, 25, 15]);
  });

  test("a missed set keeps the load and aims one rep higher", () => {
    const { engine } = setup();
    session(engine, "A", [["cable-row", 60, [12, 11, 9]]]);
    const t = engine.targetFor("cable-row");
    expect([t.load, t.amount, t.movedUp]).toEqual([60, 12, false]);
  });

  test("beating last time by one rep when well short of the range top", () => {
    const { engine } = setup();
    session(engine, "A", [["cable-row", 60, [9, 8, 8]]]);
    expect(engine.targetFor("cable-row").amount).toBe(10);
  });

  test("190 lb jumps to 200 lb because 195 can't be loaded", () => {
    const { engine } = setup();
    session(engine, "A", [["cable-row", 190, [12, 12, 12]]]);
    expect(engine.targetFor("cable-row").load).toBe(200);
  });

  test("at 200 lb the app asks for more reps instead", () => {
    const { engine } = setup();
    session(engine, "A", [["cable-row", 200, [12, 12, 12]]]);
    const t = engine.targetFor("cable-row");
    expect([t.load, t.amount, t.top]).toEqual([200, 13, true]);
    expect(t.hint).toContain("add a rep");
  });

  test("fewer sets than planned never counts as hitting the target", () => {
    const { engine } = setup();
    session(engine, "A", [["cable-row", 60, [12, 12]]]);
    expect(engine.targetFor("cable-row").load).toBe(60);
  });
});

describe("other load kinds", () => {
  test("bands step Red → Black", () => {
    const { engine } = setup();
    session(engine, "A", [["band-pull-apart", 0, [20, 20, 20]]]);
    const t = engine.targetFor("band-pull-apart");
    expect([t.loadLabel, t.amount]).toEqual(["Black", 15]);
  });

  test("Green band maxed suggests the harder variation", () => {
    const { engine } = setup();
    session(engine, "A", [["band-pull-apart", 3, [20, 20, 20]]]);
    const t = engine.targetFor("band-pull-apart");
    expect([t.loadLabel, t.top]).toEqual(["Green", true]);
    expect(t.hint).toContain("hold 2 s at full stretch");
  });

  test("vest adds one 4 lb bar", () => {
    const { engine } = setup();
    session(engine, "B", [["vest-split-squat", 2, [12, 12, 12]]]);
    expect(engine.targetFor("vest-split-squat").loadLabel).toBe("+12 lb");
  });

  test("vest at 10 bars is the top", () => {
    const { engine } = setup();
    session(engine, "B", [["vest-split-squat", 10, [12, 12, 12]]]);
    const t = engine.targetFor("vest-split-squat");
    expect([t.loadLabel, t.top]).toEqual(["+40 lb", true]);
  });

  test("dumbbells go up 5 lb, and 35 lb is the top", () => {
    const { engine } = setup();
    session(engine, "A", [["db-row", 25, [12, 12, 12]]]);
    expect(engine.targetFor("db-row").load).toBe(30);
    session(engine, "A", [["db-row", 35, [12, 12, 12]]]);
    expect(engine.targetFor("db-row").top).toBe(true);
  });

  test("timed holds add 5 seconds", () => {
    const { engine } = setup();
    session(engine, "C", [["dead-hang", 0, [30, 28, 25]]]);
    expect(engine.targetFor("dead-hang").amount).toBe(35);
  });

  test("a maxed timed hold keeps adding 5 seconds past the range", () => {
    const { engine } = setup();
    session(engine, "C", [["dead-hang", 0, [40, 40, 40]]]);
    const t = engine.targetFor("dead-hang");
    expect([t.amount, t.top]).toEqual([45, true]);
  });

  test("farmer carries hold at 35 lb dumbbells and progress by time", () => {
    const { engine } = setup();
    session(engine, "B", [["farmer-carry", 35, [45, 45, 45]]]);
    const t = engine.targetFor("farmer-carry");
    expect([t.load, t.amount, t.top]).toEqual([35, 50, true]);
  });
});

describe("history edits recalculate", () => {
  test("fixing a 150 typo to 50 brings the target back down", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    const typo = engine.logSet("cable-row", { load: 150, amount: 12 }).set;
    logAll(engine, "cable-row", 50, [12, 12]);
    engine.finishWorkout();
    expect(engine.targetFor("cable-row").load).toBe(150); // the typo would have you load 150 lb
    engine.editSet(typo.id, { load: 50 });
    expect(engine.targetFor("cable-row").load).toBe(55);
  });

  test("deleting a set recalculates", () => {
    const { engine } = setup();
    engine.startWorkout("A");
    logAll(engine, "cable-row", 50, [12, 12]);
    const extra = engine.logSet("cable-row", { load: 50, amount: 12 }).set;
    engine.finishWorkout();
    expect(engine.targetFor("cable-row").load).toBe(55);
    engine.deleteSet(extra.id);
    expect(engine.targetFor("cable-row").load).toBe(50);
  });
});
