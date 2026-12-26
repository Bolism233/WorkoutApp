/** Colour palettes. Each has a light and a dark version; the mode (Light, Dark, or follow the phone) is chosen separately.
 *  Both choices are kept on this device only (localStorage), not in the synced settings or backups. */

export type Role =
  | "paper" | "paperDeep" | "card" | "ink" | "inkSoft" | "inkFaint" | "rule"
  | "manna" | "mannaSoft" | "olive" | "calendarSome" | "calendarAll" | "sky" | "danger" | "success";
export type Roles = Record<Role, string>;
export type PaletteId = "warm" | "mono" | "muted" | "sage" | "harbor" | "rosewood";
export type Palette = { name: string; light: Roles; dark: Roles };
export type Mode = "light" | "dark" | "system";
export const MODES: Mode[] = ["light", "dark", "system"];

const ORDER: Role[] = ["paper", "paperDeep", "card", "ink", "inkSoft", "inkFaint", "rule", "manna", "mannaSoft", "olive", "calendarSome", "calendarAll", "sky", "danger", "success"];
/** Builds a role table from the values in ORDER. */
const r = (...v: string[]): Roles => Object.fromEntries(ORDER.map((k, i) => [k, v[i]!])) as Roles;

export const PALETTES: Record<PaletteId, Palette> = {
  warm: {
    name: "Warm",
    light: r("#FBF8F3", "#F3ECE3", "#FFFFFF", "#1C1917", "#57534E", "#A8A29E", "#EAE4DA", "#D68C1F", "#FDF3E0", "#4A5D3A", "#79955F", "#37442C", "#3E6B8A", "#A8332B", "#3F6E4A"),
    dark: r("#16130F", "#2A241D", "#211D18", "#F5F1EA", "#B4ADA3", "#7A736A", "#332D26", "#E8A840", "#2B2115", "#7E9668", "#556A44", "#ADC09D", "#7FA8C4", "#D4695F", "#6E9B79"),
  },
  mono: {
    name: "Monochrome",
    light: r("#F6F6F5", "#EAEAE8", "#FFFFFF", "#161616", "#545454", "#9C9C9C", "#E2E2E0", "#1F1F1F", "#EBEBEA", "#4D4D4D", "#8A8A8A", "#363636", "#3A3A3A", "#A3352D", "#4D4D4D"),
    dark: r("#111111", "#232323", "#1A1A1A", "#F2F2F2", "#AEAEAE", "#757575", "#2C2C2C", "#EDEDED", "#2A2A2A", "#A8A8A8", "#666666", "#C4C4C4", "#CFCFCF", "#D4695F", "#B8B8B8"),
  },
  muted: {
    name: "Muted",
    light: r("#F3F1EC", "#E7E3DB", "#FAF9F6", "#21201D", "#5C5852", "#A29D94", "#E0DCD3", "#985E45", "#F0E5DD", "#5E6E55", "#7D8D73", "#353F2F", "#506A82", "#9A433C", "#566F5B"),
    dark: r("#191816", "#2B2926", "#232220", "#ECE8E0", "#AAA49A", "#77726A", "#33312D", "#CC9C7C", "#2F2620", "#93A287", "#5F6C58", "#BAC6B0", "#97ABBF", "#C97870", "#8EA892"),
  },
  sage: {
    name: "Sage",
    light: r("#F4F5F0", "#E8EAE2", "#FCFCFA", "#1B1E1A", "#535A52", "#9BA198", "#DFE2D9", "#4D6B47", "#E4EBE1", "#8A6A3A", "#A18657", "#423724", "#3E5F80", "#A3352D", "#3F6E4A"),
    dark: r("#121411", "#252822", "#1B1E19", "#EEF0EA", "#AAB0A6", "#747A71", "#2D312B", "#9DBB92", "#222B20", "#C9A978", "#796541", "#D3C6AE", "#93AFCB", "#D4695F", "#8EB096"),
  },
  harbor: {
    name: "Harbor",
    light: r("#F3F4F4", "#E6E9EC", "#FDFDFD", "#161A1F", "#50575F", "#979DA4", "#DDE0E3", "#2C4A6E", "#E1E7EF", "#556B47", "#739064", "#2F3B29", "#2F6A73", "#A8332B", "#3F6E4A"),
    dark: r("#101317", "#222830", "#181C22", "#EDF0F3", "#A7AEB6", "#707780", "#2A3038", "#8FB0D6", "#1C2533", "#94AE86", "#596F4D", "#BECDB7", "#7FBAC2", "#D4695F", "#8EB096"),
  },
  rosewood: {
    name: "Rosewood",
    light: r("#F7F3F1", "#ECE4E0", "#FFFCFB", "#211A1B", "#5E5355", "#A69B9C", "#E6DDD9", "#8C3A4F", "#F3E3E6", "#5E6E55", "#798F6E", "#323B2D", "#506A82", "#B23A1E", "#566F5B"),
    dark: r("#191415", "#2C2425", "#221C1D", "#F1EAEB", "#B3A8AA", "#7B7072", "#352D2E", "#D99AAA", "#33222A", "#93A287", "#5B6C53", "#BFCABA", "#97ABBF", "#E0805F", "#8EA892"),
  },
};

export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];
export const DEFAULT_PALETTE: PaletteId = "warm";
const KEY = "wk.palette.v1";
const MODE_KEY = "wk.mode.v1";

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}
function lum(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
/** Hue in degrees (0–360) of a #rrggbb colour. */
export function hue(hex: string): number {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** The CSS custom properties for one mode of a palette. Names match styles.css. */
function vars(c: Roles): string {
  return [
    `--bg:${c.paper}`, `--raised:${c.paperDeep}`, `--card:${c.card}`, `--deep:${c.card}`,
    `--t1:${c.ink}`, `--t2:${c.inkSoft}`, `--t3:${c.inkFaint}`, `--rule:${c.rule}`,
    `--acc:${c.manna}`, `--acc-soft:${c.mannaSoft}`, `--on-acc:${c.paper}`, `--olive:${c.olive}`,
    `--cal-some:${c.calendarSome}`, `--cal-all:${c.calendarAll}`, `--link:${c.sky}`, `--bad:${c.danger}`, `--ok:${c.success}`,
  ].join(";");
}

/** A stylesheet with the palette's colours: light only, dark only, or (system) light with dark ones when the phone is in dark mode. */
export function paletteCss(id: PaletteId, mode: Mode = "system"): string {
  const p = PALETTES[id];
  if (mode !== "system") return `:root{${vars(p[mode])}}`;
  return `:root{${vars(p.light)}}@media (prefers-color-scheme: dark){:root{${vars(p.dark)}}}`;
}

export function loadPalette(): PaletteId {
  try {
    const v = localStorage.getItem(KEY);
    if (v && v in PALETTES) return v as PaletteId;
  } catch { /* storage blocked: use the default */ }
  return DEFAULT_PALETTE;
}

export function savePalette(id: PaletteId) {
  try { localStorage.setItem(KEY, id); } catch { /* storage blocked: still applies for this visit */ }
}

export function loadMode(): Mode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (MODES.includes(v as Mode)) return v as Mode;
  } catch { /* storage blocked: follow the phone */ }
  return "system";
}

export function saveMode(m: Mode) {
  try { localStorage.setItem(MODE_KEY, m); } catch { /* storage blocked: still applies for this visit */ }
}

const dark = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
let applied: PaletteId = DEFAULT_PALETTE;
let appliedMode: Mode = "system";
let watching = false;

/** The palette's colours for the given mode; system means whatever the phone is set to now. */
export function currentRoles(id: PaletteId, mode: Mode = appliedMode): Roles {
  return PALETTES[id][mode === "system" ? (dark() ? "dark" : "light") : mode];
}

/** Puts the palette's colours on the page and keeps the status bar colour in step with light/dark mode. */
export function applyPalette(id: PaletteId, mode: Mode = appliedMode) {
  applied = id;
  appliedMode = mode;
  let el = document.getElementById("palette") as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = "palette";
    document.head.appendChild(el);
  }
  el.textContent = paletteCss(id, mode);
  const root = document.documentElement;
  root.dataset.palette = id;
  root.dataset.mode = mode;
  root.style.colorScheme = mode === "system" ? "light dark" : mode;
  const bar = () => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", currentRoles(applied, appliedMode).paper);
  bar();
  if (!watching && typeof matchMedia === "function") {
    watching = true;
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", bar);
  }
}
