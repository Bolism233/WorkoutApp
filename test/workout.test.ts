import { describe, expect, test } from "vitest";
import { HOUR, logAll, setup } from "./helpers";

describe("first run", () => {
  test("seeds the A/B/C rotation and suggests A first", () => {
    const { engine } = setup();
    expect(engine.home().next.name).toBe("A · Back & Pull");
    expect(engine.routines().map((r) => r.id)).toEqual(["A", "B", "C"]);
  });

  test("a second run keeps the data instead of re-seeding", () => {
    const { engine, reopen } = setup();
    engine.startWorkout();
    engine.logSet("cable-row", { load: 50, amount: 10 });
    engine.finishWorkout();
    const again = reopen();
    expect(again.history()).toHaveLength(1);
    expect(again.home().next.id).toBe("B");
  });
});

describe("rotation", () => {
  test("finishing A makes B next, then C, then back to A", () => {
    const { engine } = setup();
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(engine.home().next.id);
      engine.startWorkout();
      engine.finishWorkout();
    }
    expect(order).toEqual(["A", "B", "C", "A"]);
  });

  test("starting a different routine moves the rotation on from that one", () => {
    const { engine } = setup();
    engine.startWorkout("C");
    engine.finishWorkout();
    expect(engine.home().next.id).toBe("A");
  });
});

describe("logging", () => {
  test("logged sets show up in the workout view", () => {
    const { engine } = setup();
    engine.startWorkout();
    logAll(engine, "cable-row", 50, [12, 11]);
    const row = engine.workoutView()!.blocks[0]!.exercises[0]!;
    expect(row.logged.map((s) => s.amount)).toEqual([12, 11]);
  });

  test("logged sets survive closing and reopening the app", () => {
    const { engine, reopen } = setup();
    engine.startWorkout();
    engine.logSet("cable-row", { load: 50, amount: 12 });
    const view = reopen().workoutView();
    expect(view?.blocks[0]?.exercises[0]?.logged).toHaveLength(1);
  });

  test("only one workout can be in progress", () => {
    const { engine } = setup();
    engine.startWorkout();
    expect(() => engine.startWorkout()).toThrow();
  });

  test("finishing returns a summary", () => {
    const { engine, clock } = setup();
    engine.startWorkout();
    logAll(engine, "cable-row", 50, [12, 12, 12]);
    clock.advance(0.5 * HOUR);
    const summary = engine.finishWorkout();
    expect(summary.workingSets).toBe(3);
    expect(summary.minutes).toBe(30);
  });
});
