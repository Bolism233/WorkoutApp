/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Preact 11 no longer appends "px" to numbers in inline styles, so `marginTop: 8` is silently
// dropped by the browser. Lengths must be strings ("8px") or live in styles.css.
const UNITLESS = new Set([
  "flex", "flexGrow", "flexShrink", "order", "opacity", "zIndex", "lineHeight", "fontWeight", "zoom",
  "scale", "aspectRatio", "columnCount", "tabSize", "fillOpacity", "strokeOpacity", "gridRow",
  "gridRowStart", "gridRowEnd", "gridColumn", "gridColumnStart", "gridColumnEnd", "gridArea",
  "animationIterationCount",
]);

/** `line prop: value` for every non-zero numeric length inside a `style={...}` attribute. */
function offenders(source: string): string[] {
  // Blank out comments and string/template text (keeping length and newlines), so their
  // braces, commas and digits don't count.
  const src = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g,
    (m) => m.replace(/[^\n]/g, "_"));
  const found: string[] = [];
  for (const attr of src.matchAll(/\bstyle=\{/g)) {
    const start = attr.index + attr[0].length;
    let end = start;
    for (let depth = 1; depth > 0 && end < src.length; end++) {
      if (src[end] === "{") depth++;
      else if (src[end] === "}") depth--;
    }
    // Each `prop: value`, where the value runs to the next comma or closing brace.
    for (const m of src.slice(start, end).matchAll(/([A-Za-z]\w*)\s*:\s*([^,{}]+)/g)) {
      const [, prop, value] = m as unknown as [string, string, string];
      if (UNITLESS.has(prop)) continue;
      const result = value.replace(/^[^?]*\?(?![?.])/, ""); // a ternary's condition is not a value
      const numbers = result.match(/(?<![\w$.])-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
      if (numbers.some((n) => Number(n) !== 0)) {
        const line = src.slice(0, start + m.index).split("\n").length;
        found.push(`${line} ${prop}: ${value.trim()}`);
      }
    }
  }
  return found;
}

describe("inline styles", () => {
  it("have no non-zero numeric lengths in src/ui", () => {
    const dir = new URL("../src/ui/", import.meta.url);
    const found = readdirSync(dir)
      .filter((f) => f.endsWith(".tsx"))
      .flatMap((f) => offenders(readFileSync(new URL(f, dir), "utf8")).map((o) => `src/ui/${f}:${o}`));
    expect(found, 'use a class in styles.css or a string with "px"').toEqual([]);
  });

  it("is caught by the checker, and only when it should be", () => {
    const bad = [
      "<a style={{ marginTop: 8 }} />",
      "<a style={{ margin: 0,\n  left: -4, width: .5 }} />",
      "<a style={x ? { marginTop: 8 } : undefined} />",
      "<a style={{ marginTop: big ? 8 : 0, top: big ? 0 : 2 }} />",
    ];
    expect(bad.map(offenders)).toEqual([
      ["1 marginTop: 8"],
      ["2 left: -4", "2 width: .5"],
      ["1 marginTop: 8"],
      ["1 marginTop: big ? 8 : 0", "1 top: big ? 0 : 2"],
    ]);
    const good = [
      '<a style={{ margin: "8px 0", width: "144px", top: 0 }} />',
      "<a style={{ flex: 1, opacity: 0.5, zIndex: 2, lineHeight: 1.2, fontWeight: 500 }} />",
      "<a style={{ left: `${x(1)}px`, color: 'var(--t1)' }} />",
      "<a style={{ marginTop: n > 3 ? \"8px\" : 0 }} />",
      "<a data-n={8} style={{ marginTop: a?.b2 }} />",
    ];
    expect(good.flatMap(offenders)).toEqual([]);
  });
});
