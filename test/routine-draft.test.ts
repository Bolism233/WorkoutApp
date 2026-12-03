import { describe, expect, test } from "vitest";
import * as edit from "../src/engine/routineEdit";
import { setup } from "./helpers";

describe("saving a routine draft", () => {
  test("applies name, blocks and warm-up in one save", () => {
    const { engine, mem } = setup();
    const before = mem.saves();
    const ids = engine.routines().find((r) => r.id === "A")!.blocks.flatMap((b) => b.exerciseIds);
    engine.saveRoutine("A", { name: "  Pull day ", blocks: [{ exerciseIds: ids.slice(0, 2) }, { exerciseIds: [ids[2]!] }], warmup: ["Cat-cow", "  ", "Band pull-apart"] });
    const r = engine.routines().find((x) => x.id === "A")!;
    expect(r.name).toBe("Pull day");
    expect(r.blocks).toEqual([{ exerciseIds: ids.slice(0, 2) }, { exerciseIds: [ids[2]!] }]);
    expect(r.warmup).toEqual(["Cat-cow", "Band pull-apart"]);
    expect(mem.saves()).toBe(before + 1);
  });

  test("refuses bad drafts and changes nothing", () => {
    const { engine } = setup();
    const a = structuredClone(engine.routines().find((r) => r.id === "A")!);
    const ok = { name: "X", blocks: a.blocks, warmup: [] };
    expect(() => engine.saveRoutine("nope", ok)).toThrow();
    expect(() => engine.saveRoutine("A", { ...ok, name: "   " })).toThrow();
    expect(() => engine.saveRoutine("A", { ...ok, blocks: [{ exerciseIds: ["ghost"] }] })).toThrow();
    expect(() => engine.saveRoutine("A", { ...ok, blocks: [{ exerciseIds: [] }] })).toThrow();
    const four = a.blocks.flatMap((b) => b.exerciseIds).slice(0, 4);
    expect(() => engine.saveRoutine("A", { ...ok, blocks: [{ exerciseIds: four }] })).toThrow();
    expect(engine.routines().find((r) => r.id === "A")).toEqual(a);
  });

  test("a draft built with the pure edits saves to the expected routine", () => {
    const { engine } = setup();
    const saved = engine.routines().find((r) => r.id === "A")!;
    const first = saved.blocks[0]!.exerciseIds[0]!;
    let d = structuredClone(saved);
    d = edit.rename(d, "Back");
    d = edit.removeExercise(d, first);
    d = edit.groupWithNext(d, 0);
    d = edit.moveBlock(d, 0, 1);
    d = edit.addExercise(d, "dead-hang");
    d = edit.setWarmup(d, ["Hang", ""]);
    expect(saved.name).not.toBe("Back"); // the saved routine was not touched by the draft
    engine.saveRoutine("A", d);
    expect(engine.routines().find((r) => r.id === "A")).toEqual({ ...d, warmup: ["Hang"] });
  });

  test("pure edits leave their input alone and respect the superset limit", () => {
    const { engine } = setup();
    const r = engine.routines().find((x) => x.id === "A")!;
    const copy = structuredClone(r);
    edit.moveBlock(r, 0, 1);
    edit.ungroup(r, 0);
    expect(r).toEqual(copy);
    const three = { ...r, blocks: [{ exerciseIds: ["a", "b"] }, { exerciseIds: ["c", "d"] }] };
    expect(edit.groupWithNext(three, 0)).toBe(three);
  });

  test("targets, rotation and history are unaffected", () => {
    const { engine } = setup();
    const order = engine.routines().map((r) => r.id);
    const r = engine.routines().find((x) => x.id === "B")!;
    engine.saveRoutine("B", { name: "B renamed", blocks: r.blocks, warmup: r.warmup });
    expect(engine.routines().map((x) => x.id)).toEqual(order);
    expect(engine.home().next.id).toBe(engine.routines()[0]!.id);
  });
});
