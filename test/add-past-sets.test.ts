import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { createSyncedStore, mergeStates, type Remote, type RemoteData } from "../src/engine/sync";
import { fakeClock, HOUR, logAll, memoryStore, setup } from "./helpers";

function session(engine: ReturnType<typeof setup>["engine"], clock: ReturnType<typeof setup>["clock"], routineId: string, load: number, amounts: number[]) {
  const w = engine.startWorkout(routineId);
  logAll(engine, "cable-row", load, amounts);
  engine.finishWorkout();
  clock.advance(HOUR * 24);
  return w.id;
}

describe("adding sets to a past workout", () => {
  test("the new sets change last time, the target and progress", () => {
    const { engine, clock } = setup();
    const id = engine.logPastWorkout("A", clock.now() - HOUR, 40);
    const before = engine.targetFor("cable-row");
    for (let i = 0; i < 3; i++) engine.addSet(id, "cable-row", { load: 60, amount: 12 });
    expect(engine.workout(id)!.sets).toHaveLength(3);
    expect(engine.progress("cable-row").map((p) => p.load)).toEqual([60]);
    expect(engine.targetFor("cable-row").load).toBeGreaterThan(before.load);
    engine.startWorkout("A");
    expect(engine.workoutView()!.blocks[0]!.exercises[0]!.last?.load).toBe(60);
  });

  test("the set is stamped inside the workout, and the record counts as edited", () => {
    const { engine, clock } = setup();
    const id = session(engine, clock, "A", 50, [12]);
    const w = engine.workout(id)!;
    const lastAt = w.sets[0]!.at;
    const set = engine.addSet(id, "cable-row", { load: 50, amount: 10, warmup: true });
    expect(set.at).toBe(lastAt);
    expect(set.warmup).toBe(true);
    expect(w.updatedAt).toBe(clock.now());
  });

  test("it is refused for a workout in progress, unknown workouts and unknown exercises", () => {
    const { engine, clock } = setup();
    const w = engine.startWorkout("A");
    expect(() => engine.addSet(w.id, "cable-row", { load: 50, amount: 12 })).toThrow();
    engine.finishWorkout();
    expect(() => engine.addSet("nope", "cable-row", { load: 50, amount: 12 })).toThrow();
    expect(() => engine.addSet(w.id, "nope", { load: 50, amount: 12 })).toThrow();
    engine.deleteWorkout(w.id);
    expect(() => engine.addSet(w.id, "cable-row", { load: 50, amount: 12 })).toThrow();
    void clock;
  });
});

describe("logging a past workout", () => {
  test("it is finished, empty and has the chosen length", () => {
    const { engine, clock } = setup();
    const start = clock.now() - 3 * 24 * HOUR;
    const id = engine.logPastWorkout("B", start, 45);
    const w = engine.workout(id)!;
    expect(w).toMatchObject({ status: "finished", startedAt: start, endedAt: start + 45 * 60000, lastActivityAt: start + 45 * 60000, sets: [], skipped: [], swaps: {} });
    expect(engine.history()[0]).toMatchObject({ id, minutes: 45, status: "finished" });
  });

  test("future dates, unknown routines and negative minutes are refused", () => {
    const { engine, clock } = setup();
    expect(() => engine.logPastWorkout("A", clock.now() + 1, 30)).toThrow();
    expect(() => engine.logPastWorkout("nope", clock.now() - HOUR, 30)).toThrow();
    expect(() => engine.logPastWorkout("A", clock.now() - HOUR, -5)).toThrow();
  });

  test("a workout dated before the latest one leaves the rotation alone, and last time too", () => {
    const { engine, clock } = setup();
    session(engine, clock, "A", 50, [12, 12, 12]);
    session(engine, clock, "B", 50, [12, 12, 12]);
    expect(engine.home().next.id).toBe("C");
    const old = engine.logPastWorkout("C", clock.now() - 10 * 24 * HOUR, 40);
    engine.addSet(old, "cable-row", { load: 90, amount: 12 });
    expect(engine.home().next.id).toBe("C");
    expect(engine.history().map((h) => h.id).at(-1)).toBe(old);
    engine.startWorkout("A");
    // the latest session (A, load 50) still decides last time, not the backdated one
    expect(engine.workoutView()!.blocks[0]!.exercises[0]!.last?.load).toBe(50);
  });

  test("a workout dated after the latest one moves the rotation and last time", () => {
    const { engine, clock } = setup();
    session(engine, clock, "A", 50, [12, 12, 12]);
    expect(engine.home().next.id).toBe("B");
    const id = engine.logPastWorkout("B", clock.now() - HOUR, 30);
    for (let i = 0; i < 3; i++) engine.addSet(id, "cable-row", { load: 70, amount: 12 });
    expect(engine.home().next.id).toBe("C");
    expect(engine.targetFor("cable-row").load).toBe(75);
  });

  test("it stays after reopening the app", () => {
    const { engine, clock, reopen } = setup();
    const id = engine.logPastWorkout("A", clock.now() - HOUR, 30);
    engine.addSet(id, "cable-row", { load: 50, amount: 12 });
    expect(reopen().workout(id)!.sets).toHaveLength(1);
  });
});

function fakeRemote(initial: RemoteData = { config: null, workouts: [] }) {
  const data: RemoteData = structuredClone(initial);
  const remote: Remote = {
    async getAll() {
      return structuredClone(data);
    },
    async putConfig(c) {
      data.config = structuredClone(c);
    },
    async putWorkout(w) {
      data.workouts = [...data.workouts.filter((x) => x.id !== w.id), structuredClone(w)];
    },
  };
  return { remote, data };
}

function device(remote: Remote, clock = fakeClock()) {
  const synced = createSyncedStore({ local: memoryStore().store, meta: memoryStore().store as never, remote, clock, schedule: () => {} });
  return { engine: createEngine(synced.store, clock), synced, clock };
}

describe("past workouts and sync", () => {
  test("a past workout and a set added later reach a second phone", async () => {
    const r = fakeRemote();
    const clock = fakeClock();
    const first = device(r.remote, clock);
    await first.synced.pull(first.engine);
    const id = first.engine.logPastWorkout("A", clock.now() - 2 * 24 * HOUR, 40);
    await first.synced.flush();
    clock.advance(HOUR);
    first.engine.addSet(id, "cable-row", { load: 50, amount: 12 });
    await first.synced.flush();

    const second = device(r.remote, clock);
    await second.synced.pull(second.engine);
    expect(second.engine.workout(id)!.sets).toHaveLength(1);
    expect(second.engine.progress("cable-row")).toHaveLength(1);
  });

  test("an older copy online doesn't beat a set added afterwards", () => {
    const { engine, clock } = setup();
    const id = engine.logPastWorkout("A", clock.now() - HOUR, 30);
    const stale = structuredClone(engine.workout(id)!);
    clock.advance(HOUR);
    engine.addSet(id, "cable-row", { load: 50, amount: 12 });
    const merged = mergeStates(engine.snapshot(), 0, { config: null, workouts: [stale] });
    expect(merged.state.workouts.find((w) => w.id === id)!.sets).toHaveLength(1);
  });
});
