import { describe, expect, it } from "vitest";
import { catalogExercises, defaultSettings, PRESETS, starterExercises, starterRoutines } from "../src/engine/seed";
import { exCues, exName, nameText, routineName, setLang, t, topHint, warmupStored, warmupText } from "../src/ui/i18n";

const zh = () => setLang({ ...defaultSettings(), language: "zh" });
const en = () => setLang({ ...defaultSettings(), language: "en" });

describe("Simplified Chinese", () => {
  it("translates every built-in exercise, routine, preset and warm-up", () => {
    zh();
    for (const ex of [...starterExercises(), ...catalogExercises()]) {
      expect(exName(ex)).not.toBe(ex.name);
      expect(exCues(ex).length).toBe(ex.cues?.length);
    }
    for (const r of starterRoutines()) {
      expect(routineName(r)).not.toBe(r.name);
      for (const w of r.warmup) expect(warmupText(w)).not.toBe(w);
    }
    for (const p of PRESETS) {
      expect(nameText(p.name)).not.toBe(p.name);
      expect(nameText(`${p.name} 2`)).toMatch(/ 2$/);
      for (const w of p.warmup) expect(warmupText(w)).not.toBe(w);
    }
  });

  it("leaves what the person typed alone", () => {
    zh();
    const row = starterExercises().find((e) => e.id === "cable-row")!;
    expect(exName({ ...row, name: "My row" })).toBe("My row");
    expect(exCues({ ...row, cues: ["My cue"] })).toEqual(["My cue"]);
    expect(nameText("Monday")).toBe("Monday");
    expect(warmupText("Jump rope 2 min")).toBe("Jump rope 2 min");
  });

  it("maps an edited built-in warm-up back to its stored key", () => {
    zh();
    expect(warmupStored(warmupText("Cat-cow × 8"))).toBe("Cat-cow × 8");
    expect(warmupStored("跳绳 2 分钟")).toBe("跳绳 2 分钟");
  });

  it("fills placeholders and builds hints in either language", () => {
    zh();
    expect(t("Set {a} of {b}", { a: 2, b: 3 })).toBe("第 2/3 组");
    const hang = starterExercises().find((e) => e.id === "dead-hang")!;
    expect(topHint(hang)).toContain("每组加 5 秒");
    en();
    expect(t("Set {a} of {b}", { a: 2, b: 3 })).toBe("Set 2 of 3");
    expect(topHint(hang)).toBe("Top of your equipment: add 5 s per set, or try weighted hang with the vest");
    expect(exName(hang)).toBe("Dead hang");
  });
});
