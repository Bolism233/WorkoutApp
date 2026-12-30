import { describe, expect, test } from "vitest";
import { fromServerResult } from "../src/engine/videoImport";
import { setup } from "./helpers";

// a tiny stand-in: real screenshots never go into the repo
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

// the shape of server/v2r/core.py to_import_payload, with the pictures left out
const ex = (key: string, name: string) => ({
  key,
  name,
  nameZh: null,
  loadKind: "cable",
  measure: "reps",
  sets: 3,
  min: 8,
  max: 12,
  restSec: null,
  muscles: { primary: ["abs"], secondary: [] },
  cues: ["Stand tall"],
  mistakes: [],
  needsReview: false,
  tStart: 12,
});

const serverResult = () => ({
  app: "video2routine",
  version: 1,
  source: { url: "https://example.com/v", platform: "youtube", title: "Core" },
  routine: { name: "Core", warmup: [] },
  exercises: [ex("made-up-press", "Made-up press"), ex("made-up-hold", "Made-up hold")],
});

describe("the link route's import data", () => {
  test("fills screenshots by exercise key; a missing or non-string one is null", () => {
    const out = fromServerResult(serverResult(), { "made-up-press": JPEG }) as { exercises: { image: unknown }[] };
    expect(out.exercises.map((e) => e.image)).toEqual([JPEG, null]);
    const odd = fromServerResult(serverResult(), { "made-up-press": 7 as unknown as string, "made-up-hold": null }) as { exercises: { image: unknown }[] };
    expect(odd.exercises.map((e) => e.image)).toEqual([null, null]);
  });

  test("leaves every other field as it is and doesn't change its input", () => {
    const input = serverResult();
    const out = fromServerResult(input, { "made-up-press": JPEG }) as { exercises: Record<string, unknown>[] };
    expect(input).toEqual(serverResult());
    expect({ ...out, exercises: out.exercises.map(({ image: _, ...rest }) => rest) }).toEqual(serverResult());
  });

  test("returns anything without an exercises list as is", () => {
    for (const v of [null, undefined, "x", 4, [1], { app: "video2routine" }, { exercises: "no" }]) {
      expect(fromServerResult(v, {})).toBe(v);
    }
  });

  test("the engine previews it", () => {
    const preview = setup().engine.previewImport(fromServerResult(serverResult(), { "made-up-press": JPEG }));
    expect(preview.routineName).toBe("Core");
    expect(preview.items.map((i) => [i.name, i.hasImage])).toEqual([["Made-up press", true], ["Made-up hold", false]]);
  });
});
