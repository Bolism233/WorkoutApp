import type { ComponentChildren } from "preact";
import type { Muscle } from "../engine/types";
import { muscleName, t } from "./i18n";

/**
 * Front and back body maps with muscles drawn in their real shapes (pecs fan from the breastbone,
 * delts cap the shoulder, quads split into their heads, lats wing out from the spine).
 * Each side is drawn once for the viewer's left half and mirrored across x = 100.
 * Primary muscles take the accent, secondary ones a lighter tint, the rest stay neutral.
 */
type Part = { m: Muscle; d: string };

// Body outline on an 8-head canon (400 units tall, 50 per head): chin at 50, nipples at 100, navel and
// elbows at 150, crotch and wrists at 200, knees near 295. Left half only, closing on the centre line.
const OUTLINE =
  "M100 60 L91 60 Q90 64 89 66 Q70 68 58 72 Q46 76 44 92 Q42 110 42 124 Q40 140 38 152 Q34 176 32 198 Q28 214 30 230 Q32 238 38 236 Q42 228 42 214 Q44 204 46 198 Q50 176 54 156 Q56 140 58 128 Q60 118 62 112 Q64 130 66 146 Q68 160 70 170 Q66 184 66 196 Q62 220 64 250 Q66 276 70 294 Q66 312 68 336 Q72 362 76 382 Q74 392 80 398 L94 398 Q92 388 92 380 Q94 360 92 336 Q90 316 92 296 Q96 266 98 230 Q99 212 100 204 Z";

const FRONT: Part[] = [
  { m: "traps", d: "M90 66 Q76 70 62 72 L80 74 Q88 72 90 66 Z" },
  { m: "side-delts", d: "M58 73 Q46 78 44 94 Q43 108 46 118 Q48 96 58 73 Z" },
  { m: "front-delts", d: "M61 73 Q54 92 50 116 Q58 106 64 96 Q70 84 82 76 Z" },
  { m: "chest", d: "M99 78 L99 116 Q87 124 74 120 Q64 114 62 104 Q66 88 76 80 Q88 76 99 78 Z" },
  { m: "biceps", d: "M50 118 Q44 132 44 144 Q46 152 50 154 Q56 146 58 134 Q59 124 56 114 Z" },
  { m: "forearms", d: "M44 158 Q38 176 35 194 Q34 200 36 202 L44 202 Q48 184 52 168 Q54 160 52 156 Z" },
  { m: "obliques", d: "M70 122 Q66 146 68 166 Q74 182 82 190 L84 128 Q78 124 70 122 Z" },
  { m: "abs", d: "M87 123 L99 122 L99 138 L86 138 Z" },
  { m: "abs", d: "M86 141 L99 141 L99 157 L86 157 Z" },
  { m: "abs", d: "M86 160 L99 160 L99 176 L86 176 Z" },
  { m: "abs", d: "M86 179 L99 179 L99 208 Q92 204 88 192 Z" },
  { m: "quads", d: "M68 206 Q62 234 64 262 Q66 282 74 292 Q78 268 78 244 Q78 222 76 208 Z" },
  { m: "quads", d: "M79 212 Q77 238 79 262 Q82 276 85 280 Q89 264 89 240 Q89 220 85 212 Z" },
  { m: "quads", d: "M89 254 Q85 270 87 286 Q93 292 95 282 Q97 268 93 256 Z" },
  { m: "adductors", d: "M88 210 Q94 224 96 244 L99 214 Q95 208 88 210 Z" },
  { m: "calves", d: "M70 304 Q64 322 69 342 L74 310 Z" },
  { m: "calves", d: "M76 304 Q73 328 77 362 L83 362 Q85 330 83 304 Z" },
];

const BACK: Part[] = [
  { m: "traps", d: "M100 58 Q93 62 90 66 Q78 70 60 74 Q78 82 92 104 L100 130 Z" },
  { m: "rear-delts", d: "M59 74 Q46 79 44 95 Q43 108 46 118 Q52 100 62 88 Q70 82 78 79 Z" },
  { m: "upper-back", d: "M78 86 Q68 92 68 104 Q75 112 87 114 L91 104 Q85 92 78 86 Z" },
  { m: "lats", d: "M66 108 Q62 128 68 154 Q78 172 92 178 L96 138 Q90 122 88 116 Q76 114 66 108 Z" },
  { m: "lower-back", d: "M93 150 Q90 170 92 190 L99 190 L99 140 Z" },
  { m: "triceps", d: "M48 117 Q43 131 44 145 Q47 153 51 155 Q58 146 58 130 Q57 121 54 114 Z" },
  { m: "forearms", d: "M44 158 Q38 176 35 194 Q34 200 36 202 L44 202 Q48 184 52 168 Q54 160 52 156 Z" },
  { m: "glutes", d: "M99 190 Q82 186 70 198 Q63 214 70 230 Q85 238 99 232 Z" },
  { m: "hamstrings", d: "M69 234 Q64 260 71 288 L79 290 Q81 264 81 238 Z" },
  { m: "hamstrings", d: "M83 238 Q83 266 85 290 L93 288 Q97 262 95 238 Z" },
  { m: "calves", d: "M69 300 Q62 320 69 340 Q75 345 79 336 Q81 318 77 300 Z" },
  { m: "calves", d: "M81 300 Q79 318 83 336 Q89 342 93 334 Q95 316 87 300 Z" },
];

export type Side = "front" | "back";
export const SIDE_MUSCLES: Record<Side, Set<Muscle>> = {
  front: new Set(FRONT.map((p) => p.m)),
  back: new Set(BACK.map((p) => p.m)),
};

type BodyProps = {
  parts: Part[];
  /** class for each muscle's shape, e.g. "mm p" */
  cls: (m: Muscle) => string;
  label: string;
  /** muscle drawn with an outline ring */
  selected?: Muscle | null;
  /** when given, muscles that `tappable` allows get an enlarged invisible hit area */
  onTap?: (m: Muscle) => void;
  tappable?: (m: Muscle) => boolean;
  caption?: boolean;
  /** extra viewBox units on each side, to make room around the body */
  pad?: number;
  /** drawn inside the svg on top of both halves, in the same coordinates */
  children?: ComponentChildren;
};

function Half({ parts, cls, selected, onTap, tappable, mirror }: Omit<BodyProps, "label" | "caption" | "pad" | "children"> & { mirror: boolean }) {
  const hits = onTap ? parts.filter((p) => !tappable || tappable(p.m)) : [];
  return (
    <>
      <path class="sil" d={OUTLINE} />
      {parts.map((p, i) => <path key={i} class={cls(p.m)} d={p.d} />)}
      {selected && parts.filter((p) => p.m === selected).map((p, i) => <path key={`r${i}`} class="mm-ring" d={p.d} />)}
      {hits.map((p, i) => (
        <path
          key={`h${i}`}
          class="mm-hit"
          d={p.d}
          onClick={(e) => { e.stopPropagation(); onTap!(p.m); }}
          {...(mirror
            ? { "aria-hidden": true }
            : {
                role: "button",
                tabIndex: 0,
                "aria-label": muscleName(p.m),
                "aria-pressed": selected === p.m,
                onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap!(p.m); } },
              })}
        />
      ))}
    </>
  );
}

export function Body({ parts, cls, label, selected, onTap, tappable, caption = true, pad = 0, children }: BodyProps) {
  const props = { parts, cls, selected, onTap, tappable };
  return (
    <figure class="mmap">
      <svg viewBox={`${24 - pad} 0 ${152 + 2 * pad} 402`} role={onTap ? "group" : "img"} aria-label={`${label} view`}>
        <ellipse class="sil" cx="100" cy="27" rx="16" ry="23" />
        <Half {...props} mirror={false} />
        <g transform="translate(200 0) scale(-1 1)">
          <Half {...props} mirror />
        </g>
        {children}
      </svg>
      {caption && <figcaption>{label}</figcaption>}
    </figure>
  );
}

export const PARTS: Record<Side, Part[]> = { front: FRONT, back: BACK };

export function MuscleMap({ primary, secondary }: { primary: Muscle[]; secondary: Muscle[] }) {
  const cls = (m: Muscle) => (primary.includes(m) ? "mm p" : secondary.includes(m) ? "mm s" : "mm");
  return (
    <div class="mmaps">
      <div class="mm-bodies">
        <Body parts={FRONT} cls={cls} label={t("Front")} />
        <Body parts={BACK} cls={cls} label={t("Back")} />
      </div>
      <div class="mm-legend">
        <div><span class="key p" />{t("Primary")}<b>{primary.map(muscleName).join(", ")}</b></div>
        {secondary.length > 0 && <div><span class="key s" />{t("Also works")}<b>{secondary.map(muscleName).join(", ")}</b></div>}
      </div>
    </div>
  );
}
