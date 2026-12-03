import { describe, expect, test } from "vitest";
import { mergeStates } from "../src/engine/sync";
import { BackupError, decodeBackup, encodeBackup } from "../src/engine/backup";
import { createEngine } from "../src/engine/engine";
import { fakeClock, HOUR, logAll, memoryStore, setup } from "./helpers";

type Ctx = ReturnType<typeof setup>;
const exportText = (engine: Ctx["engine"]) => encodeBackup(engine.backupData());
const restoreText = async (engine: Ctx["engine"], text: string) => engine.restoreBackup(await decodeBackup(text));
const readText = async (engine: Ctx["engine"], text: string) => engine.readBackup(await decodeBackup(text));
const wkbk1 = (obj: unknown) => {
  const b64 = btoa(Array.from(new TextEncoder().encode(JSON.stringify(obj)), (b) => String.fromCharCode(b)).join(""));
  let h = 0x811c9dc5;
  for (let i = 0; i < b64.length; i++) { h ^= b64.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `WKBK1:${b64}:${h.toString(16).padStart(8, "0")}`;
};

function session(engine: ReturnType<typeof setup>["engine"], clock: ReturnType<typeof setup>["clock"], routineId: string, load: number) {
  const w = engine.startWorkout(routineId);
  logAll(engine, "cable-row", load, [12, 12, 12]);
  engine.finishWorkout();
  clock.advance(HOUR * 24);
  return w.id;
}

describe("backup and restore", () => {
  test("a backup restored on a fresh engine gives the same history and targets", async () => {
    const { engine, clock } = setup();
    session(engine, clock, "A", 50);
    session(engine, clock, "B", 55);
    engine.renameRoutine("C", "C · Legs");
    engine.updateSettings({ theme: "clay" });
    const text = await exportText(engine);

    const fresh = createEngine(memoryStore().store, clock);
    await restoreText(fresh, text);
    expect(fresh.history()).toEqual(engine.history());
    expect(fresh.targetFor("cable-row")).toEqual(engine.targetFor("cable-row"));
    expect(fresh.routines().map((r) => r.name)).toEqual(engine.routines().map((r) => r.name));
    expect(fresh.settings().theme).toBe("clay");
    expect(fresh.home().next.id).toBe(engine.home().next.id);
  });

  test("readBackup counts live workouts only and changes nothing", async () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50);
    session(engine, clock, "B", 50);
    engine.deleteWorkout(a);
    const text = await exportText(engine);
    const fresh = createEngine(memoryStore().store, clock);
    expect(await readText(fresh, text)).toEqual({ workouts: 1, routines: 3, exercises: Object.keys(engine.snapshot().exercises).length, exportedAt: clock.now() });
    expect(fresh.history()).toEqual([]);
  });

  test("restoring keeps a workout added after the backup, and puts back one deleted since", async () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50);
    const text = await exportText(engine);
    const later = session(engine, clock, "B", 50);
    engine.deleteWorkout(a);
    await restoreText(engine, text);
    const ids = engine.history().map((h) => h.id);
    expect(ids).toContain(a);
    expect(ids).toContain(later);
    expect(engine.snapshot().workouts.map((w) => w.startedAt)).toEqual([...engine.snapshot().workouts.map((w) => w.startedAt)].sort((x, y) => x - y));
  });

  test("restored workouts beat a stale online copy when syncing", async () => {
    const { engine, clock } = setup();
    const a = session(engine, clock, "A", 50);
    const text = await exportText(engine);
    const stale = structuredClone(engine.workout(a)!);
    stale.deleted = true;
    stale.sets = [];
    stale.updatedAt = clock.now();
    clock.advance(HOUR);
    await restoreText(engine, text);
    const merged = mergeStates(engine.snapshot(), 0, { config: null, workouts: [stale] });
    expect(merged.state.workouts.find((w) => w.id === a)!.deleted).toBeUndefined();
    expect(merged.state.workouts.find((w) => w.id === a)!.sets).toHaveLength(3);
  });

  test("a backup taken mid-workout comes back as incomplete", async () => {
    const { engine, clock } = setup();
    const w = engine.startWorkout("A");
    engine.logSet("cable-row", { load: 50, amount: 12 });
    const text = await exportText(engine);
    const fresh = createEngine(memoryStore().store, clock);
    await restoreText(fresh, text);
    expect(fresh.workout(w.id)).toMatchObject({ status: "incomplete", endedAt: w.lastActivityAt });
    expect(fresh.home().inProgress).toBeNull();
  });

  test("junk is rejected with a message", async () => {
    const { engine } = setup();
    for (const bad of [null, [], {}, { app: "other", state: {} }, { app: "workout-app", backupVersion: 1 }, { app: "workout-app", state: { workouts: [], routines: [] } }, { app: "workout-app", state: { workouts: {}, routines: [], exercises: {} } }]) {
      expect(() => engine.readBackup(bad)).toThrow(Error);
      expect(() => engine.restoreBackup(bad)).toThrow(Error);
    }
    for (const bad of ["", "not json", "[]", "{}", JSON.stringify({ app: "other", state: {} })]) {
      await expect(readText(engine, bad)).rejects.toThrow(Error);
    }
  });

  test("restore refuses while a workout is in progress", async () => {
    const { engine } = setup();
    const text = await exportText(engine);
    engine.startWorkout("A");
    await expect(restoreText(engine, text)).rejects.toThrow("Finish the workout in progress first");
  });

  describe("pasted text that got mangled", () => {
    const wrap = (text: string, n: number, sep: string) => text.match(new RegExp(`.{1,${n}}`, "gs"))!.join(sep);
    const fixture = async () => {
      const { engine, clock } = setup();
      session(engine, clock, "A", 50);
      return { engine, clock, text: await exportText(engine) };
    };
    const msg = async (f: () => Promise<unknown>) => { try { await f(); } catch (e) { return (e as Error).message; } return ""; };
    const partial = "Only part of the backup was pasted. Copy it again and paste the whole text.";

    test("new format is WKBK2 with the length and a checksum", async () => {
      const { text } = await fixture();
      const m = /^WKBK2:(\d+):([A-Za-z0-9+/=]+):[0-9a-f]{8}$/.exec(text)!;
      expect(m).not.toBeNull();
      expect(Number(m[1])).toBe(m[2]!.length);
    });

    test("line breaks and spaces every 50 characters, with text around it, still restore", async () => {
      const { clock, engine, text } = await fixture();
      for (const sep of ["\n", " ", "\r\n\t", "\u00a0\u200b"]) {
        const fresh = createEngine(memoryStore().store, clock);
        await restoreText(fresh, `Here is my backup:\n${wrap(text, 50, sep)}\n\nThanks!`);
        expect(fresh.history()).toEqual(engine.history());
      }
    });

    test("non-ASCII names survive", async () => {
      const { engine, clock } = setup();
      engine.renameRoutine("C", "引体向上 · Pull 💪");
      const fresh = createEngine(memoryStore().store, clock);
      await restoreText(fresh, await exportText(engine));
      expect(fresh.routines().find((r) => r.id === "C")!.name).toBe("引体向上 · Pull 💪");
    });

    test("a large state (~200 workouts) round-trips and is under a third of the old size", async () => {
      const { engine, clock } = setup();
      for (let i = 0; i < 200; i++) session(engine, clock, "A", 50);
      const text = await exportText(engine);
      const old = btoa(Array.from(new TextEncoder().encode(JSON.stringify(engine.backupData())), (b) => String.fromCharCode(b)).join(""));
      expect(old.length).toBeGreaterThan(100_000);
      expect(text.length).toBeLessThan(old.length / 3);
      const fresh = createEngine(memoryStore().store, clock);
      await restoreText(fresh, text);
      expect(fresh.history()).toHaveLength(engine.history().length);
    });

    test("cut-off text reports how much was pasted", async () => {
      const { engine, text } = await fixture();
      const total = Number(text.split(":")[1]);
      const head = "WKBK2:".length + String(total).length + 1;
      for (const got of [0, 1, Math.floor(total / 2), total - 1]) {
        const cut = text.slice(0, head + got);
        expect(await msg(() => readText(engine, cut))).toBe(`Only ${got} of ${total} characters were pasted. Copy it again, or select all the text in the box and copy it by hand.`);
      }
      try { await decodeBackup(text.slice(0, head + 10)); } catch (e) {
        expect(e).toBeInstanceOf(BackupError);
        expect((e as BackupError).params).toEqual({ got: 10, total });
      }
      // Whitespace in the pasted text does not count.
      expect(await msg(() => readText(engine, wrap(text.slice(0, head + 100), 20, "\n")))).toContain("Only 100 of");
    });

    test("full length but a damaged character, or a lost checksum, says only part was pasted", async () => {
      const { engine, text } = await fixture();
      const i = 40;
      const bad = text.slice(0, i) + (text[i] === "A" ? "B" : "A") + text.slice(i + 1);
      expect(await msg(() => readText(engine, bad))).toBe(partial);
      expect(await msg(() => readText(engine, text.slice(0, i) + "“" + text.slice(i + 1)))).toBe(partial);
      expect(await msg(() => readText(engine, text.slice(0, -1)))).toBe(partial);
      expect(await msg(() => readText(engine, "WKBK2:"))).toBe(partial);
      expect(await msg(() => readText(engine, "WKBK1:"))).toBe(partial);
    });

    test("WKBK1 backups still restore, and a cut one says only part", async () => {
      const { clock, engine } = await fixture();
      const old = wkbk1(engine.backupData());
      const fresh = createEngine(memoryStore().store, clock);
      await restoreText(fresh, `my backup:\n${wrap(old, 60, "\n")}`);
      expect(fresh.history()).toEqual(engine.history());
      expect(await msg(() => readText(engine, old.slice(0, old.length / 2)))).toBe(partial);
    });

    test("old raw-JSON backups still restore", async () => {
      const { clock, engine } = await fixture();
      const raw = JSON.stringify(engine.backupData());
      const cases = [
        raw,
        `see below\n${raw}\nbye`,
        raw.slice(0, 200) + "\n" + raw.slice(200),
        raw.replace(/"/g, (m, off: number) => (off % 2 ? "”" : "“")),
      ];
      for (const c of cases) {
        const fresh = createEngine(memoryStore().store, clock);
        await restoreText(fresh, c);
        expect(fresh.history()).toEqual(engine.history());
      }
    });

    test("empty and junk give specific messages", async () => {
      const { engine } = await fixture();
      expect(await msg(() => readText(engine, "  \n "))).toBe("Nothing was pasted.");
      expect(await msg(() => readText(engine, "hello this is not a backup at all, really"))).toBe("That doesn't look like a backup. It starts with: hello this is not a backup at …");
      expect(await msg(() => readText(engine, "short"))).toBe("That doesn't look like a backup. It starts with: short");
      try { await decodeBackup("short"); } catch (e) {
        expect(e).toBeInstanceOf(BackupError);
        expect((e as BackupError).params).toEqual({ start: "short" });
      }
    });
  });
});
