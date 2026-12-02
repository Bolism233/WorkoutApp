import type { Settings } from "../engine/types";

export const PRESETS: Record<Settings["theme"], { name: string; bg: string; card: string; acc: string }> = {
  graphite: { name: "Graphite + orange", bg: "#141415", card: "#19191b", acc: "#d08b5b" },
  clay: { name: "Warm charcoal + clay", bg: "#161513", card: "#1c1a18", acc: "#c08068" },
  slate: { name: "Slate + sage", bg: "#121417", card: "#181b1f", acc: "#94ad8e" },
};

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}
function lum(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
function lighten(hex: string, t: number): string {
  return "#" + rgb(hex).map((c) => Math.round((c + (1 - c) * t) * 255).toString(16).padStart(2, "0")).join("");
}

/** A custom accent must keep dark button text readable (4.5:1) and stay visible on cards (3:1); lighten it until it does. */
export function safeAccent(hex: string, card: string): string {
  let c = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#d08b5b";
  for (let i = 0; i < 20 && (contrast(c, "#121212") < 4.5 || contrast(c, card) < 3); i++) c = lighten(c, 0.08);
  return c;
}

export function applyTheme(s: Settings) {
  const root = document.documentElement;
  const p = PRESETS[s.theme];
  root.dataset.theme = s.theme;
  const acc = s.accent ? safeAccent(s.accent, p.card) : p.acc;
  root.style.setProperty("--acc", acc);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", p.bg);
}
