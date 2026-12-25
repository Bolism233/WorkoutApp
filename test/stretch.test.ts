import { describe, expect, it } from "vitest";
import { MUSCLES, type Muscle } from "../src/engine/types";
import { setup } from "./helpers";

const PLANS: Record<string, string[]> = {
  neck: ["neck-side-tilt", "chin-to-chest", "look-down-neck"],
  shoulders: ["cross-body-shoulder", "sleeper", "thread-the-needle", "hand-clasp"],
  chest: ["doorway-chest", "hand-clasp", "lying-chest-opener"],
  "upper-back": ["childs-pose", "side-reach-childs-pose", "thread-the-needle"],
  "lower-back": ["knees-to-chest", "lying-twist", "cobra", "standing-side-bend"],
  hips: ["figure-four", "pigeon", "butterfly"],
  quads: ["standing-quad", "kneeling-hip-flexor", "couch-stretch"],
  hamstrings: ["standing-hamstring", "lying-hamstring", "seated-forward-fold"],
  calves: ["wall-calf", "bent-knee-calf", "step-calf"],
  arms: ["overhead-triceps", "biceps-wall", "wrist-flexor", "wrist-extensor"],
  "full-body": ["childs-pose", "doorway-chest", "cross-body-shoulder", "figure-four", "kneeling-hip-flexor", "lying-hamstring", "wall-calf"],
};

describe("stretch plans", () => {
  const { engine } = setup();

  it("has the agreed plan for every area", () => {
    const got = Object.fromEntries(engine.stretchAreas().map((a) => [a.id, engine.stretchPlan(a.id).stretches.map((s) => s.id)]));
    expect(got).toEqual(PLANS);
    for (const a of engine.stretchAreas()) {
      for (const s of engine.stretchPlan(a.id).stretches) {
        expect(s.cues.length).toBeGreaterThanOrEqual(2);
        expect(s.cues.length).toBeLessThanOrEqual(3);
      }
    }
  });

  it("puts every body-map muscle in exactly one area, and none in Full body", () => {
    for (const m of Object.keys(MUSCLES) as Muscle[]) {
      const owners = engine.stretchAreas().filter((a) => a.muscles.includes(m));
      expect(owners.length, m).toBe(1);
      expect(engine.stretchAreaFor(m).id).toBe(owners[0]!.id);
    }
    expect(engine.stretchPlan("full-body").area.muscles).toEqual([]);
  });
});

describe("stretch steps", () => {
  const { engine, mem } = setup();

  it("gets ready for 5 s before every hold of the chosen length, left then right", () => {
    for (const a of engine.stretchAreas()) {
      for (const hold of [20, 30, 45, 60]) {
        const steps = engine.stretchSteps(a.id, hold);
        const expected = engine.stretchPlan(a.id).stretches.flatMap((s) =>
          (s.sides ? (["left", "right"] as const) : [null]).flatMap((side) => [
            { stretchId: s.id, kind: "ready", side, sec: 5 },
            { stretchId: s.id, kind: "hold", side, sec: hold },
          ]),
        );
        expect(steps).toEqual(expected);
        expect(engine.stretchSeconds(a.id, hold)).toBe(steps.reduce((n, s) => n + s.sec, 0));
      }
    }
  });

  it("adds up", () => {
    // neck: two stretches with sides and one without, five holds
    expect(engine.stretchSeconds("neck", 30)).toBe(5 * (5 + 30));
  });

  it("stores nothing", () => {
    const saves = mem.saves(); // the first open saves the starting data
    engine.stretchPlan("full-body");
    engine.stretchSteps("full-body", 45);
    expect(mem.saves()).toBe(saves);
  });
});
