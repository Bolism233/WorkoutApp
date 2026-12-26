import { describe, expect, it } from "vitest";
import { contrast, hue, loadMode, PALETTE_IDS, PALETTES, paletteCss } from "../src/ui/theme";

const modes = PALETTE_IDS.flatMap((id) => (["light", "dark"] as const).map((m) => ({ id, m, c: PALETTES[id][m] })));

describe("Palettes", () => {
  it("has six palettes with every role as a #rrggbb colour", () => {
    expect(PALETTE_IDS).toEqual(["warm", "mono", "muted", "sage", "harbor", "rosewood"]);
    for (const { c } of modes) {
      expect(Object.keys(c)).toHaveLength(15);
      for (const v of Object.values(c)) expect(v).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it("keeps text, links and danger readable on paper (4.5:1)", () => {
    for (const { id, m, c } of modes) {
      for (const role of ["ink", "inkSoft", "sky", "danger"] as const) {
        expect(contrast(c[role], c.paper), `${id} ${m} ${role}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps paper-coloured text on the accent button readable, apart from Warm light", () => {
    for (const { id, m, c } of modes) {
      const ratio = contrast(c.paper, c.manna);
      if (id === "warm" && m === "light") expect(ratio).toBeGreaterThanOrEqual(2.5);
      else expect(ratio, `${id} ${m}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps both calendar fills apart from paper and from each other (3:1)", () => {
    for (const { id, m, c } of modes) {
      expect(contrast(c.calendarSome, c.paper), `${id} ${m} some`).toBeGreaterThanOrEqual(3);
      expect(contrast(c.calendarAll, c.paper), `${id} ${m} all`).toBeGreaterThanOrEqual(3);
      expect(contrast(c.calendarSome, c.calendarAll), `${id} ${m} some/all`).toBeGreaterThanOrEqual(3);
    }
  });

  it("makes danger a red in every palette, Monochrome included", () => {
    for (const { id, m, c } of modes) {
      const h = hue(c.danger);
      expect(h <= 20 || h >= 340, `${id} ${m} hue ${h}`).toBe(true);
    }
  });

  it("writes light colours first and dark ones under the dark-mode rule", () => {
    const css = paletteCss("sage");
    expect(css).toContain(`--acc:${PALETTES.sage.light.manna}`);
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\)\{:root\{[^}]*--acc:#9DBB92/);
  });

  it("writes only one mode's colours when Light or Dark is chosen", () => {
    const light = paletteCss("sage", "light");
    expect(light).toContain("--acc:#4D6B47");
    expect(light).not.toContain("@media");
    const dark = paletteCss("sage", "dark");
    expect(dark).toContain("--acc:#9DBB92");
    expect(dark).not.toContain("@media");
  });

  it("follows the phone by default", () => {
    expect(paletteCss("sage")).toBe(paletteCss("sage", "system"));
    expect(paletteCss("sage", "system")).toContain("@media");
    expect(loadMode()).toBe("system");
  });
});
