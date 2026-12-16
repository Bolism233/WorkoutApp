import { useRepPhase } from "./figure";
import { t as tr } from "./i18n";

/** How one push-up looks from directly above. Distances are in drawing units; `w` is hand spread in shoulder half-widths. */
export type TopSpec = {
  w: number; // hands' distance from the midline, in shoulder half-widths
  fx: number; // hands ahead (+) or behind (-) the shoulders, toward the head
  elbow?: readonly [number, number]; // bottom: elbow sits this far outside, and toward the feet from, the hand
  tuck?: number; // bottom: elbow instead sits this far back along the ribs from the shoulder (diamond)
  tl?: number; // torso length (shorter when the hips are piked up)
  ll?: number; // leg length
  knees?: boolean;
  vest?: boolean;
  box?: "hands" | "feet";
  db?: boolean;
  band?: boolean;
  diamond?: boolean;
  shift?: number; // archer: how far the body slides toward the near hand at the bottom
  straightFar?: boolean; // archer: the far arm stays straight
};

const base: TopSpec = { w: 1.45, fx: -18 };

export const TOP: Record<string, TopSpec> = {
  "vest-push-up": { ...base, vest: true },
  "knee-push-up": { ...base, knees: true },
  "incline-push-up": { ...base, box: "hands" },
  "decline-push-up": { ...base, box: "feet" },
  "wide-push-up": { ...base, w: 2.3, fx: -4 },
  "diamond-push-up": { ...base, w: 0.3, tuck: 0.8, diamond: true },
  "deficit-push-up": { ...base, db: true },
  "archer-push-up": { ...base, w: 2.9, fx: -4, shift: 0.25, straightFar: true },
  "band-push-up": { ...base, band: true },
  "pike-push-up": { ...base, w: 1.3, fx: 6, elbow: [8, 16], tl: 36, ll: 40 },
};

type Pt = readonly [number, number];
type Pair = readonly [Pt, Pt];
const CY = 98; // body midline
const S = 24; // shoulder half-width
const UPPER = 32; // drawn upper-arm length

type Placed = TopSpec & { sx: number; tl: number; ll: number };
/** Fill in the body lengths and slide the whole figure so it sits centred on the page. */
function place(sp: TopSpec): Placed {
  const tl = sp.tl ?? 56;
  const ll = sp.ll ?? 62;
  const left = tl + ll + (sp.knees ? 20 : 0);
  return { ...sp, tl, ll, sx: 130 + (left - 40) / 2 };
}

export function TopFigure({ id }: { id: string }) {
  const spec = TOP[id];
  const { t, still } = useRepPhase("top-" + id, !!spec);
  if (!spec) return null;
  const sp = place(spec);
  const hands: Pair = [[sp.sx + sp.fx, CY - sp.w * S], [sp.sx + sp.fx, CY + sp.w * S]];
  const hx = sp.sx + sp.fx;
  return (
    <svg class="move" viewBox="0 12 260 172" role="img" aria-label={tr("How the movement looks from above, start to finish")}>
      {sp.box === "hands" && <rect class="prop" x={hx - 22} y={CY - sp.w * S - 14} width="44" height={sp.w * S * 2 + 28} rx="5" />}
      {sp.box === "feet" && <rect class="prop" x={sp.sx - sp.tl - sp.ll - 16} y={CY - 30} width="34" height="60" rx="5" />}
      {[-1, 1].map((side) => (
        <line key={side} x1={Math.min(sp.sx, hx - 8)} x2={Math.max(hx + 20, sp.sx + 20)} y1={CY + side * S} y2={CY + side * S} stroke="var(--line2)" stroke-width="1.5" stroke-dasharray="3 4" />
      ))}
      {sp.db && hands.map(([x, y]: Pt) => <g key={y} class="db"><rect x={x - 17} y={y - 9} width="34" height="18" rx="3" /></g>)}
      {sp.band && <path class="band" fill="none" d={`M${hx} ${hands[0][1]} Q${2 * (sp.sx - 36) - hx} ${CY} ${hx} ${hands[1][1]}`} />}
      {still && <Pose sp={sp} t={0} hands={hands} ghost />}
      <Pose sp={sp} t={still ? 1 : t} hands={hands} />
      {[...hands].map(([x, y]: Pt) => <rect key={y} fill="var(--t1)" x={x - 7} y={y - 6} width="19" height="12" rx="5" />)}
      {sp.diamond && <path d={`M${hx + 6} ${CY} L${hx + 18} ${CY - 8} L${hx + 30} ${CY} L${hx + 18} ${CY + 8} Z`} fill="none" stroke="var(--t1)" stroke-width="1.5" />}
    </svg>
  );
}


function Pose({ sp, t, hands, ghost }: { sp: Placed; t: number; hands: Pair; ghost?: boolean }) {
  const dy = (sp.shift ?? 0) * (hands[1][1] - hands[0][1]) * t; // archer slides toward the near hand (bottom of the picture)
  const { tl, ll } = sp;
  const sx = sp.sx;
  const cy = CY + dy;
  const hip = sx - tl;
  const head: Pt = [sx + 28, cy];
  const shoulders: Pair = [[sx, cy - S], [sx, cy + S]];
  const arms = [-1, 1].map((side, i) => {
    const sh = shoulders[i as 0 | 1];
    const hand = hands[i as 0 | 1];
    const straight = sp.straightFar && side < 0;
    const top: Pt = [(sh[0] + hand[0]) / 2, (sh[1] + hand[1]) / 2];
    const [out, back] = sp.elbow ?? [6, 2];
    const bottom: Pt = straight ? top : sp.tuck ? [sh[0] - sp.tuck * UPPER, sh[1] + side * 5] : [hand[0] - back, hand[1] + side * out];
    const elbow: Pt = [top[0] + (bottom[0] - top[0]) * t, top[1] + (bottom[1] - top[1]) * t];
    return { sh, elbow, hand };
  });
  return (
    <g class={ghost ? "ghost" : ""}>
      {!ghost && <ellipse cx={sx - 18} cy={cy} rx={46 + 10 * t} ry={30 + 5 * t} fill="var(--line2)" opacity={0.25 + 0.2 * t} />}
      {[-1, 1].map((side) => {
        const foot: Pt = [hip - ll, cy + side * (sp.knees ? 10 : 12)];
        return (
          <g key={side}>
            <line class="seg" stroke-width="14" x1={hip} y1={cy + side * 10} x2={foot[0]} y2={foot[1]} />
            {sp.knees && <line class="seg far" stroke-width="11" x1={foot[0]} y1={foot[1]} x2={foot[0] - 16} y2={foot[1]} />}
          </g>
        );
      })}
      <line class="seg" stroke-width="34" x1={hip} y1={cy} x2={sx - 4} y2={cy} />
      {sp.vest && <line class="vest" stroke-width="42" x1={sx - 44} y1={cy} x2={sx - 10} y2={cy} />}
      <line class="seg" stroke-width="12" x1={sx} y1={cy - S} x2={sx} y2={cy + S} />
      {arms.map((a, i) => (
        <g key={i}>
          <line class="seg" stroke-width="11" x1={a.sh[0]} y1={a.sh[1]} x2={a.elbow[0]} y2={a.elbow[1]} />
          <line class="seg" stroke-width="9" x1={a.elbow[0]} y1={a.elbow[1]} x2={a.hand[0]} y2={a.hand[1]} />
        </g>
      ))}
      <circle class="head" cx={head[0]} cy={head[1]} r="14" />
    </g>
  );
}
