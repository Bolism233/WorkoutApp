import { describe, expect, test } from "vitest";
import { mergeStates } from "../src/engine/sync";
import { createEngine } from "../src/engine/engine";
import { fakeClock, HOUR, logAll, memoryStore, setup } from "./helpers";

function session(engine: ReturnType<typeof setup>["engine"], clock: ReturnType<typeof setup>["clock"], routineId: string, load: number) {
  const w = engine.startWorkout(routineId);
  logAll(engine, "cable-row", load, [12, 12, 12]);
  engine.finishWorkout();
  clock.advance(HOUR * 24);
  return w.id;
}

describe("backup and restore", () => {
  test("a backup restored on a fresh engine gives the same history and targets", () => {
    const { engine, clock } = setup();
    session(engine, clock, "A", 50);
    session(engine, clock, "B", 55);
    engine.renameRoutine("C", "C · Legs");
    engine.updateSettings({ theme: "clay" });
    const text = engine.exportBackup();

    const fresh = createEngine(memoryStore().store, clock);
    fresh.restoreBackup(text);
    expect(fresh.history()).toEqual(engine.history());
    expect(fresh.targetFor("cable-row")).toEqual(engine.targetFor("cable-row"));
    expect(fresh.routines().map((r) => r.name)).toEqual(engine.routines().map((r) => r.name));
    expect(fresh.settings().theme).toBe("clay");
    expect(fresh.home().next.id).toBe(engine.home().next.id);
  });

  test("readBackup counts live workouts only and changes nothing", () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50);
    session(engine, clock, "B", 50);
    engine.deleteWorkout(a);
    const text = engine.exportBackup();
    const fresh = createEngine(memoryStore().store, clock);
    expect(fresh.readBackup(text)).toEqual({ workouts: 1, routines: 3, exercises: Object.keys(engine.snapshot().exercises).length, exportedAt: clock.now() });
    expect(fresh.history()).toEqual([]);
  });

  test("restoring keeps a workout added after the backup, and puts back one deleted since", () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50);
    const text = engine.exportBackup();
    const later = session(engine, clock, "B", 50);
    engine.deleteWorkout(a);
    engine.restoreBackup(text);
    const ids = engine.history().map((h) => h.id);
    expect(ids).toContain(a);
    expect(ids).toContain(later);
    expect(engine.snapshot().workouts.map((w) => w.startedAt)).toEqual([...engine.snapshot().workouts.map((w) => w.startedAt)].sort((x, y) => x - y));
  });

  test("restored workouts beat a stale online copy when syncing", () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50);
    const text = engine.exportBackup();
    const stale = structuredClone(engine.workout(a)!);
    stale.deleted = true;
    stale.sets = [];
    stale.updatedAt = clock.now();
    clock.advance(HOUR);
    engine.restoreBackup(text);
    const merged = mergeStates(engine.snapshot(), 0, { config: null, workouts: [stale] });
    expect(merged.state.workouts.find((w) => w.id === a)!.deleted).toBeUndefined();
    expect(merged.state.workouts.find((w) => w.id === a)!.sets).toHaveLength(3);
  });

  test("a backup taken mid-workout comes back as incomplete", () => {
    const { engine, clock } = setup();
    const w = engine.startWorkout("A");
    engine.logSet("cable-row", { load: 50, amount: 12 });
    const text = engine.exportBackup();
    const fresh = createEngine(memoryStore().store, clock);
    fresh.restoreBackup(text);
    expect(fresh.workout(w.id)).toMatchObject({ status: "incomplete", endedAt: w.lastActivityAt });
    expect(fresh.home().inProgress).toBeNull();
  });

  test("junk is rejected with a message", () => {
    const { engine } = setup();
    for (const bad of ["", "not json", "[]", "{}", JSON.stringify({ app: "other", state: {} }), JSON.stringify({ app: "workout-app", backupVersion: 1 }), JSON.stringify({ app: "workout-app", state: { workouts: [], routines: [] } }), JSON.stringify({ app: "workout-app", state: { workouts: {}, routines: [], exercises: {} } })]) {
      expect(() => engine.readBackup(bad)).toThrow(Error);
      expect(() => engine.restoreBackup(bad)).toThrow(Error);
    }
  });

  test("restore refuses while a workout is in progress", () => {
    const { engine } = setup();
    const text = engine.exportBackup();
    engine.startWorkout("A");
    expect(() => engine.restoreBackup(text)).toThrow("Finish the workout in progress first");
  });
});
