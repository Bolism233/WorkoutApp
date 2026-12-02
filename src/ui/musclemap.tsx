import type { Muscle } from "../engine/types";
import { MUSCLES } from "../engine/types";

/**
 * A stylized front and back body map. Each region is a simple shape so it reads as a diagram, not an anatomy plate.
 * Primary muscles take the accent, secondary ones a lighter tint of it, the rest stay neutral.
 */
type Shape = { m: Muscle; d: string } | { m: Muscle; e: [number, number, number, number] };

const pair = (m: Muscle, cx: number, cy: number, rx: number, ry: number): Shape[] => [
  { m, e: [60 - cx, cy, rx, ry] },
  { m, e: [60 + cx, cy, rx, ry] },
];

const FRONT: Shape[] = [
  ...pair("side-delts", 35, 58, 5, 9),
  ...pair("front-delts", 27, 54, 8, 8),
  ...pair("chest", 12, 62, 12, 9),
  ...pair("biceps", 34, 80, 6, 12),
  ...pair("forearms", 39, 109, 5, 14),
  { m: "abs", d: "M51 74h18v38q0 6-9 8q-9-2-9-8z" },
  ...pair("obliques", 16, 94, 5, 14),
  ...pair("quads", 11, 152, 9, 26),
  ...pair("adductors", 4, 140, 3.5, 15),
  ...pair("calves", 11, 206, 5.5, 17),
];

const BACK: Shape[] = [
  { m: "traps", d: "M60 30l-20 17l20 18l20-18z" },
  ...pair("rear-delts", 27, 54, 8, 8),
  { m: "upper-back", d: "M49 52h22v20h-22z" },
  ...pair("lats", 15, 82, 9, 17),
  ...pair("triceps", 34, 80, 6, 12),
  ...pair("forearms", 39, 109, 5, 14),
  { m: "lower-back", d: "M52 96h16v16h-16z" },
  ...pair("glutes", 9, 124, 10, 10),
  ...pair("hamstrings", 11, 158, 8.5, 22),
  ...pair("calves", 11, 204, 7, 16),
];

function Body({ shapes, primary, secondary, label }: { shapes: Shape[]; primary: Muscle[]; secondary: Muscle[]; label: string }) {
  const cls = (m: Muscle) => (primary.includes(m) ? "mm p" : secondary.includes(m) ? "mm s" : "mm");
  return (
    <figure class="mmap">
      <svg viewBox="0 0 120 236" role="img" aria-label={`${label} view`}>
        <g class="sil">
          <circle cx="60" cy="16" r="11" />
          <rect x="54" y="25" width="12" height="10" rx="3" />
          <path d="M36 46q24-10 48 0l4 72q-28 10-56 0z" />
          <rect x="16" y="48" width="14" height="78" rx="7" transform="rotate(5 23 48)" />
          <rect x="90" y="48" width="14" height="78" rx="7" transform="rotate(-5 97 48)" />
          <rect x="38" y="118" width="21" height="110" rx="9" />
          <rect x="61" y="118" width="21" height="110" rx="9" />
        </g>
        {shapes.map((s, i) => ("d" in s ? <path key={i} class={cls(s.m)} d={s.d} /> : <ellipse key={i} class={cls(s.m)} cx={s.e[0]} cy={s.e[1]} rx={s.e[2]} ry={s.e[3]} />))}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function MuscleMap({ primary, secondary }: { primary: Muscle[]; secondary: Muscle[] }) {
  return (
    <div class="mmaps">
      <div class="mm-bodies">
        <Body shapes={FRONT} primary={primary} secondary={secondary} label="Front" />
        <Body shapes={BACK} primary={primary} secondary={secondary} label="Back" />
      </div>
      <div class="mm-legend">
        <div><span class="key p" />Primary<b>{primary.map((m) => MUSCLES[m]).join(", ")}</b></div>
        {secondary.length > 0 && <div><span class="key s" />Also works<b>{secondary.map((m) => MUSCLES[m]).join(", ")}</b></div>}
      </div>
    </div>
  );
}
