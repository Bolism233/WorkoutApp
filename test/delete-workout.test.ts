import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { createSyncedStore, type Remote, type RemoteData } from "../src/engine/sync";
import { fakeClock, HOUR, logAll, memoryStore, setup } from "./helpers";

function session(engine: ReturnType<typeof setup>["engine"], clock: ReturnType<typeof setup>["clock"], routineId: string, load: number, amounts: number[]) {
  const w = engine.startWorkout(routineId);
  logAll(engine, "cable-row", load, amounts);
  engine.finishWorkout();
  clock.advance(HOUR * 24);
  return w.id;
}

describe("deleting a workout record", () => {
  test("it disappears from history and can't be opened", () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50, [12, 12, 12]);
    const b = session(engine, clock, "B", 50, [12, 12, 12]);
    engine.deleteWorkout(a);
    expect(engine.history().map((h) => h.id)).toEqual([b]);
    expect(engine.workout(a)).toBeNull();
  });

  test("progress and last-time ignore it, falling back to the earlier session", () => {
    const { engine, clock } = setup();
    session(engine, clock, "A", 50, [12, 12, 12]);
    const second = session(engine, clock, "A", 55, [12, 12, 12]);
    expect(engine.targetFor("cable-row").load).toBe(60);
    expect(engine.progress("cable-row")).toHaveLength(2);
    engine.deleteWorkout(second);
    expect(engine.progress("cable-row").map((p) => p.load)).toEqual([50]);
    expect(engine.targetFor("cable-row").load).toBe(55);
    engine.startWorkout("A");
    expect(engine.workoutView()!.blocks[0]!.exercises[0]!.last?.load).toBe(50);
  });

  test("the next routine in the rotation steps back", () => {
    const { engine, clock } = setup();
    session(engine, clock, "A", 50, [12, 12, 12]);
    const b = session(engine, clock, "B", 50, [12, 12, 12]);
    expect(engine.home().next.id).toBe("C");
    engine.deleteWorkout(b);
    expect(engine.home().next.id).toBe("B");
  });

  test("it stays deleted after reopening the app", () => {
    const { engine, clock, reopen } = setup();
    const a = session(engine, clock, "A", 50, [12, 12, 12]);
    engine.deleteWorkout(a);
    expect(reopen().history()).toEqual([]);
  });

  test("a workout in progress can't be deleted, and unknown ids are refused", () => {
    const { engine } = setup();
    const w = engine.startWorkout("A");
    expect(() => engine.deleteWorkout(w.id)).toThrow();
    expect(() => engine.deleteWorkout("nope")).toThrow();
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

describe("deleting and sync", () => {
  test("the deletion reaches the online copy and a second phone", async () => {
    const r = fakeRemote();
    const clock = fakeClock();
    const first = device(r.remote, clock);
    await first.synced.pull(first.engine);
    const id = session(first.engine, clock, "A", 50, [12, 12, 12]);
    await first.synced.flush();

    const second = device(r.remote, clock);
    await second.synced.pull(second.engine);
    expect(second.engine.history()).toHaveLength(1);

    first.engine.deleteWorkout(id);
    await first.synced.flush();
    await second.synced.pull(second.engine);
    expect(second.engine.history()).toEqual([]);
    expect(second.engine.progress("cable-row")).toEqual([]);

    // and pulling again on the first phone (remote now has the tombstone) keeps it gone
    await first.synced.pull(first.engine);
    expect(first.engine.history()).toEqual([]);
  });

  test("a phone that was offline during the delete can't resurrect it", async () => {
    const r = fakeRemote();
    const clock = fakeClock();
    const first = device(r.remote, clock);
    await first.synced.pull(first.engine);
    const id = session(first.engine, clock, "A", 50, [12, 12, 12]);
    await first.synced.flush();
    const second = device(r.remote, clock);
    await second.synced.pull(second.engine);

    clock.advance(HOUR);
    first.engine.deleteWorkout(id);
    await first.synced.flush();
    // second still has the live copy locally and now syncs: the delete is newer, so it wins
    await second.synced.pull(second.engine);
    await second.synced.flush();
    expect(second.engine.history()).toEqual([]);
    expect(r.data.workouts.find((w) => w.id === id)?.deleted).toBe(true);
  });
});
