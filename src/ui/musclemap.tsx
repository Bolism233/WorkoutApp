import type { Muscle } from "../engine/types";
import { MUSCLES } from "../engine/types";

/**
 * Front and back body maps with muscles drawn in their real shapes (pecs fan from the breastbone,
 * delts cap the shoulder, quads split into their heads, lats wing out from the spine).
 * Each side is drawn once for the viewer's left half and mirrored across x = 100.
 * Primary muscles take the accent, secondary ones a lighter tint, the rest stay neutral.
 */
type Part = { m: Muscle; d: string };

// Body outline, left half, closing on the centre line. The head is drawn separately.
const OUTLINE =
  "M100 60 L90 61 Q88 71 83 77 Q63 79 53 86 Q42 94 42 112 Q42 140 45 160 Q40 182 34 210 Q28 238 29 256 Q27 268 31 277 Q37 282 42 273 Q45 262 49 254 Q57 228 60 198 Q62 182 64 168 Q66 152 68 142 Q70 170 72 198 Q65 216 63 238 Q61 272 65 302 Q66 316 68 327 Q61 350 67 372 Q69 384 71 393 L88 395 Q88 381 88 369 Q92 349 90 327 Q94 301 96 271 Q98 251 100 239 Z";

const FRONT: Part[] = [
  { m: "traps", d: "M89 63 Q80 73 62 80 L84 80 Q89 72 89 63 Z" },
  { m: "side-delts", d: "M58 82 Q45 87 44 105 Q45 117 50 124 Q51 104 58 82 Z" },
  { m: "front-delts", d: "M61 81 Q55 100 52 124 Q60 113 66 101 Q72 89 84 82 Z" },
  { m: "chest", d: "M98 85 L98 128 Q86 137 72 131 Q62 125 61 113 Q65 97 75 88 Q86 83 98 85 Z" },
  { m: "biceps", d: "M53 127 Q46 141 46 157 Q48 168 54 172 Q60 164 62 150 Q63 135 60 124 Z" },
  { m: "forearms", d: "M46 177 Q38 197 34 226 Q33 243 37 251 L49 251 Q53 227 57 201 Q59 185 56 175 Z" },
  { m: "obliques", d: "M72 136 Q66 162 70 190 Q76 206 84 214 L84 141 Q78 137 72 136 Z" },
  { m: "abs", d: "M87 136 Q86 135 98 135 L98 153 L86 153 Z" },
  { m: "abs", d: "M86 157 L98 157 L98 175 L86 175 Z" },
  { m: "abs", d: "M86 179 L98 179 L98 197 L86 197 Z" },
  { m: "abs", d: "M86 201 L98 201 L98 232 Q91 228 88 216 Z" },
  { m: "quads", d: "M70 228 Q62 262 64 297 Q68 317 76 325 Q80 301 80 271 Q80 245 78 230 Z" },
  { m: "quads", d: "M81 232 Q78 263 80 293 Q83 309 86 313 Q90 297 90 267 Q90 243 86 234 Z" },
  { m: "quads", d: "M90 281 Q86 301 88 317 Q94 323 96 313 Q98 297 94 283 Z" },
  { m: "adductors", d: "M89 236 Q95 252 96 274 L99 244 Q95 238 89 236 Z" },
  { m: "calves", d: "M70 336 Q63 354 69 374 L74 342 Z" },
  { m: "calves", d: "M77 336 Q73 358 77 386 L83 386 Q85 358 83 336 Z" },
];

const BACK: Part[] = [
  { m: "traps", d: "M100 60 Q93 64 89 68 Q77 76 60 82 Q78 90 92 113 L100 142 Z" },
  { m: "rear-delts", d: "M59 83 Q46 87 44 105 Q45 117 50 124 Q55 106 63 95 Q70 89 77 87 Z" },
  { m: "upper-back", d: "M77 93 Q66 101 66 113 Q74 123 87 125 L91 113 Q84 98 77 93 Z" },
  { m: "lats", d: "M66 117 Q62 141 70 171 Q80 191 93 197 L97 152 Q90 133 88 127 Q76 125 66 117 Z" },
  { m: "lower-back", d: "M93 168 Q90 190 92 212 L99 212 L99 158 Z" },
  { m: "triceps", d: "M51 125 Q44 141 46 159 Q50 170 56 173 Q62 161 62 141 Q60 129 56 123 Z" },
  { m: "forearms", d: "M46 177 Q38 197 34 226 Q33 243 37 251 L49 251 Q53 227 57 201 Q59 185 56 175 Z" },
  { m: "glutes", d: "M98 214 Q80 211 70 223 Q63 241 72 255 Q86 263 98 257 Z" },
  { m: "hamstrings", d: "M70 260 Q64 289 72 317 L80 319 Q82 291 82 263 Z" },
  { m: "hamstrings", d: "M84 263 Q84 293 86 319 L94 317 Q98 289 96 263 Z" },
  { m: "calves", d: "M70 331 Q62 353 70 373 Q76 377 80 369 Q82 349 78 331 Z" },
  { m: "calves", d: "M82 331 Q80 351 84 369 Q90 375 94 367 Q96 347 88 331 Z" },
];

function Half({ parts, cls }: { parts: Part[]; cls: (m: Muscle) => string }) {
  return (
    <>
      <path class="sil" d={OUTLINE} />
      {parts.map((p, i) => <path key={i} class={cls(p.m)} d={p.d} />)}
    </>
  );
}

function Body({ parts, primary, secondary, label }: { parts: Part[]; primary: Muscle[]; secondary: Muscle[]; label: string }) {
  const cls = (m: Muscle) => (primary.includes(m) ? "mm p" : secondary.includes(m) ? "mm s" : "mm");
  return (
    <figure class="mmap">
      <svg viewBox="20 6 160 392" role="img" aria-label={`${label} view`}>
        <ellipse class="sil" cx="100" cy="34" rx="17" ry="22" />
        <Half parts={parts} cls={cls} />
        <g transform="translate(200 0) scale(-1 1)">
          <Half parts={parts} cls={cls} />
        </g>
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function MuscleMap({ primary, secondary }: { primary: Muscle[]; secondary: Muscle[] }) {
  return (
    <div class="mmaps">
      <div class="mm-bodies">
        <Body parts={FRONT} primary={primary} secondary={secondary} label="Front" />
        <Body parts={BACK} primary={primary} secondary={secondary} label="Back" />
      </div>
      <div class="mm-legend">
        <div><span class="key p" />Primary<b>{primary.map((m) => MUSCLES[m]).join(", ")}</b></div>
        {secondary.length > 0 && <div><span class="key s" />Also works<b>{secondary.map((m) => MUSCLES[m]).join(", ")}</b></div>}
      </div>
    </div>
  );
}
