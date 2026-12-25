/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogExercises, defaultSettings, PRESETS, starterExercises, starterRoutines } from "../src/engine/seed";
import { areaName, exCues, exName, exNameToSave, nameText, routineName, setLang, stretchCues, stretchName, t, topHint, warmupStored, warmupText } from "../src/ui/i18n";
import { setup } from "./helpers";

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

  it("translates every stretch, tip and area", () => {
    zh();
    // through the engine's own list, so a new stretch or area without Chinese fails here
    for (const a of setup().engine.stretchAreas()) {
      expect(areaName(a)).not.toBe(a.name);
      for (const s of setup().engine.stretchPlan(a.id).stretches) {
        expect(stretchName(s)).not.toBe(s.name);
        const cues = stretchCues(s);
        expect(cues.length).toBe(s.cues.length);
        cues.forEach((c, i) => expect(c).not.toBe(s.cues[i]));
      }
    }
    en();
  });

  it("has Chinese for every t(\"...\") string in the UI", () => {
    zh();
    const dir = new URL("../src/ui/", import.meta.url);
    const used = new Set<string>();
    for (const f of readdirSync(dir).filter((f) => /\.tsx?$/.test(f))) {
      const src = readFileSync(new URL(f, dir), "utf8");
      const str = String.raw`"((?:[^"\\]|\\.)*)"`;
      // t("..."), tr("...") (main.tsx's alias), and both branches of t(cond ? "..." : "...")
      const plain = new RegExp(String.raw`\btr?\(\s*` + str, "g");
      const ternary = new RegExp(String.raw`\btr?\([^"\n]*\?\s*` + str + String.raw`\s*:\s*` + str, "g");
      for (const m of src.matchAll(plain)) used.add(JSON.parse(`"${m[1]}"`));
      for (const m of src.matchAll(ternary)) for (const s of [m[1]!, m[2]!]) used.add(JSON.parse(`"${s}"`));
    }
    expect(used.size).toBeGreaterThan(100);
    const missing = [...used].filter((en) => t(en) === en);
    expect(missing, "add these to the ZH table in src/ui/i18n.ts").toEqual([]);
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

describe("editing an exercise name", () => {
  const ex = starterExercises()[0]!;
  it("keeps the stored English name when the shown Chinese name is unchanged", () => {
    zh();
    expect(exName(ex)).not.toBe(ex.name);
    expect(exNameToSave(ex, ` ${exName(ex)} `)).toBe(ex.name);
  });
  it("saves a changed name as typed", () => {
    zh();
    expect(exNameToSave(ex, "  My lift ")).toBe("My lift");
    en();
    expect(exNameToSave(ex, "  My lift ")).toBe("My lift");
  });
  it("is unaffected in English", () => {
    en();
    expect(exNameToSave(ex, ex.name)).toBe(ex.name);
  });
});

describe("the built-in Push-up (formerly Vest push-up)", () => {
  const fresh = () => starterExercises().find((e) => e.id === "vest-push-up")!;
  const old = () => ({ ...fresh(), name: "Vest push-up" });
  it("is called Push-up in a fresh seed", () => {
    en();
    expect(fresh().name).toBe("Push-up");
    expect(exName(fresh())).toBe("Push-up");
  });
  it("shows a stored old name as Push-up in English and 俯卧撑 in Chinese", () => {
    en();
    expect(exName(old())).toBe("Push-up");
    expect(nameText("Vest push-up")).toBe("Push-up");
    zh();
    expect(exName(old())).toBe("俯卧撑");
    expect(exName(fresh())).toBe("俯卧撑");
    expect(nameText("Vest push-up")).toBe("俯卧撑");
  });
  it("shows a name the person typed as typed", () => {
    for (const set of [en, zh]) {
      set();
      expect(exName({ ...fresh(), name: "My push-up" })).toBe("My push-up");
    }
  });
  it("keeps the stored name when editing without changing it", () => {
    en();
    expect(exNameToSave(old(), "Push-up")).toBe("Vest push-up");
    expect(exNameToSave(old(), "Wide push-up")).toBe("Wide push-up");
    zh();
    expect(exNameToSave(old(), "俯卧撑")).toBe("Vest push-up");
  });
});

describe("built-in names ignore letter case and stray spaces", () => {
  const vest = () => ({ ...starterExercises().find((e) => e.id === "vest-push-up")!, name: "push-up" });
  it("shows the current spelling in English and 俯卧撑 in Chinese", () => {
    for (const stored of ["push-up", "  PUSH-UP ", "vest  Push-up"]) {
      const ex = { ...vest(), name: stored };
      en();
      expect(exName(ex)).toBe("Push-up");
      expect(nameText(stored)).toBe("Push-up");
      zh();
      expect(exName(ex)).toBe("俯卧撑");
      expect(nameText(stored)).toBe("俯卧撑");
    }
    en();
  });
  it("leaves a genuinely different name as typed", () => {
    const ex = { ...vest(), name: "Push-up (slow)" };
    en();
    expect(exName(ex)).toBe("Push-up (slow)");
    zh();
    expect(exName(ex)).toBe("Push-up (slow)");
    en();
  });
  it("keeps the stored name when the shown name is left alone", () => {
    en();
    expect(exNameToSave(vest(), " PUSH-up ")).toBe("push-up");
    expect(exNameToSave(vest(), "Push-up slow")).toBe("Push-up slow");
  });
});
