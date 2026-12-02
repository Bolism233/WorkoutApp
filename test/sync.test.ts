import { describe, expect, test } from "vitest";
import { createEngine } from "../src/engine/engine";
import { createSyncedStore, type Remote, type RemoteData } from "../src/engine/sync";
import { fakeClock, logAll, memoryStore } from "./helpers";

function fakeRemote(initial: RemoteData = { config: null, workouts: [] }) {
  let data: RemoteData = structuredClone(initial);
  let down = false;
  const remote: Remote = {
    async getAll() {
      if (down) throw new Error("offline");
      return structuredClone(data);
    },
    async putConfig(c) {
      if (down) throw new Error("offline");
      data.config = structuredClone(c);
    },
    async putWorkout(w) {
      if (down) throw new Error("offline");
      data.workouts = [...data.workouts.filter((x) => x.id !== w.id), structuredClone(w)];
    },
  };
  return { remote, data: () => data, setDown: (d: boolean) => (down = d) };
}

function device(remote: Remote | null, clock = fakeClock()) {
  const local = memoryStore();
  const metaMem = memoryStore();
  const synced = createSyncedStore({ local: local.store, meta: metaMem.store as never, remote, clock, schedule: () => {} });
  const engine = createEngine(synced.store, clock);
  return { engine, synced, clock };
}

describe("online sync", () => {
  test("logged sets reach the online database", async () => {
    const r = fakeRemote();
    const { engine, synced } = device(r.remote);
    await synced.pull(engine);
    engine.startWorkout("A");
    logAll(engine, "cable-row", 50, [12, 12, 12]);
    engine.finishWorkout();
    await synced.flush();
    expect(r.data().workouts).toHaveLength(1);
    expect(r.data().workouts[0]!.sets).toHaveLength(3);
    expect(r.data().config?.routines.map((x) => x.id)).toEqual(["A", "B", "C"]);
  });

  test("the app keeps working offline and catches up later", async () => {
    const r = fakeRemote();
    r.setDown(true);
    const { engine, synced } = device(r.remote);
    await synced.pull(engine);
    engine.startWorkout("A");
    engine.logSet("cable-row", { load: 50, amount: 12 });
    await synced.flush();
    expect(engine.workoutView()!.blocks[0]!.exercises[0]!.logged).toHaveLength(1);
    expect(r.data().workouts).toHaveLength(0);
    r.setDown(false);
    await synced.flush();
    expect(r.data().workouts).toHaveLength(1);
  });

  test("a second phone picks up the same routines and history", async () => {
    const r = fakeRemote();
    const first = device(r.remote);
    await first.synced.pull(first.engine);
    first.engine.renameRoutine("A", "A · Back day");
    first.engine.startWorkout("A");
    logAll(first.engine, "cable-row", 60, [12, 12, 12]);
    first.engine.finishWorkout();
    await first.synced.flush();

    const second = device(r.remote);
    await second.synced.pull(second.engine);
    expect(second.engine.routines()[0]!.name).toBe("A · Back day");
    expect(second.engine.targetFor("cable-row").load).toBe(65);
    expect(second.engine.home().next.id).toBe("B");
  });

  test("the newer copy of a workout wins", async () => {
    const r = fakeRemote();
    const clock = fakeClock();
    const a = device(r.remote, clock);
    await a.synced.pull(a.engine);
    a.engine.startWorkout("A");
    a.engine.logSet("cable-row", { load: 50, amount: 12 });
    await a.synced.flush();
    clock.advance(60_000);
    a.engine.logSet("cable-row", { load: 50, amount: 11 });
    // the remote still has the one-set copy; pulling must not roll the local two-set copy back
    await a.synced.pull(a.engine);
    expect(a.engine.workoutView()!.blocks[0]!.exercises[0]!.logged).toHaveLength(2);
  });

  test("with no online database at all, everything still works", async () => {
    const { engine, synced } = device(null);
    await synced.pull(engine);
    engine.startWorkout("A");
    engine.logSet("cable-row", { load: 50, amount: 12 });
    await synced.flush();
    expect(engine.home().inProgress?.setsLogged).toBe(1);
  });
});
