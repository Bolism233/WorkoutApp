import { describe, expect, test } from "vitest";
import { mergeStates } from "../src/engine/sync";
import { BackupError, createEngine } from "../src/engine/engine";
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

  describe("pasted text that got mangled", () => {
    const wrap = (text: string, n: number, sep: string) => text.match(new RegExp(`.{1,${n}}`, "gs"))!.join(sep);
    const fixture = () => {
      const { engine, clock } = setup();
      session(engine, clock, "A", 50);
      return { engine, clock, text: engine.exportBackup() };
    };
    const msg = (f: () => unknown) => { try { f(); } catch (e) { return (e as Error).message; } return ""; };

    test("new format starts with WKBK1 and has a checksum", () => {
      expect(fixture().text).toMatch(/^WKBK1:[A-Za-z0-9+/=]+:[0-9a-f]{8}$/);
    });

    test("line breaks and spaces every 50 characters, with text around it, still restore", () => {
      const { clock, engine, text } = fixture();
      for (const sep of ["\n", " ", "\r\n\t", "\u00a0\u200b"]) {
        const fresh = createEngine(memoryStore().store, clock);
        fresh.restoreBackup(`Here is my backup:\n${wrap(text, 50, sep)}\n\nThanks!`);
        expect(fresh.history()).toEqual(engine.history());
      }
    });

    test("non-ASCII names survive", () => {
      const { engine, clock } = setup();
      engine.renameRoutine("C", "引体向上 · Pull 💪");
      const fresh = createEngine(memoryStore().store, clock);
      fresh.restoreBackup(engine.exportBackup());
      expect(fresh.routines().find((r) => r.id === "C")!.name).toBe("引体向上 · Pull 💪");
    });

    test("a large state does not overflow the stack", () => {
      const { engine, clock } = setup();
      for (let i = 0; i < 150; i++) session(engine, clock, "A", 50);
      const text = engine.exportBackup();
      expect(text.length).toBeGreaterThan(100_000);
      const fresh = createEngine(memoryStore().store, clock);
      fresh.restoreBackup(text);
      expect(fresh.history()).toHaveLength(engine.history().length);
    });

    test("truncated or corrupted text says only part was pasted", () => {
      const { engine, text } = fixture();
      const partial = "Only part of the backup was pasted. Copy it again and paste the whole text.";
      expect(msg(() => engine.readBackup(text.slice(0, text.length / 2)))).toBe(partial);
      expect(msg(() => engine.readBackup(text.slice(0, -1)))).toBe(partial);
      expect(msg(() => engine.readBackup("WKBK1:"))).toBe(partial);
      const i = 40;
      const bad = text.slice(0, i) + (text[i] === "A" ? "B" : "A") + text.slice(i + 1);
      expect(msg(() => engine.readBackup(bad))).toBe(partial);
      expect(msg(() => engine.readBackup(text.slice(0, i) + "“" + text.slice(i + 1)))).toBe(partial);
    });

    test("old raw-JSON backups still restore", () => {
      const { clock, engine } = fixture();
      const raw = JSON.stringify({ app: "workout-app", backupVersion: 1, exportedAt: clock.now(), state: engine.snapshot() });
      const cases = [
        raw,
        `see below\n${raw}\nbye`,
        raw.slice(0, 200) + "\n" + raw.slice(200),
        raw.replace(/"/g, (m, off: number) => (off % 2 ? "”" : "“")),
      ];
      for (const c of cases) {
        const fresh = createEngine(memoryStore().store, clock);
        fresh.restoreBackup(c);
        expect(fresh.history()).toEqual(engine.history());
      }
    });

    test("empty and junk give specific messages", () => {
      const { engine } = fixture();
      expect(msg(() => engine.readBackup("  \n "))).toBe("Nothing was pasted.");
      expect(msg(() => engine.readBackup("hello this is not a backup at all, really"))).toBe("That doesn't look like a backup. It starts with: hello this is not a backup at …");
      expect(msg(() => engine.readBackup("short"))).toBe("That doesn't look like a backup. It starts with: short");
      try { engine.readBackup("short"); } catch (e) {
        expect(e).toBeInstanceOf(BackupError);
        expect((e as BackupError).params).toEqual({ start: "short" });
      }
    });
  });
});
