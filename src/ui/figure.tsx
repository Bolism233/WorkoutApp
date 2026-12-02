import { useEffect, useRef, useState } from "preact/hooks";

/**
 * Movement figures drawn in the app's own style: a side or front view of a simple jointed body,
 * animated between the start and end of the rep, with the equipment it uses.
 *
 * Angles are degrees measured from straight down. In side view the figure faces right, so +90 points forward
 * and 180 points up. In front view +90 points to the image's right.
 */
type Limb = [number, number]; // upper segment, lower segment
interface Pose {
  hip: [number, number];
  torso: number;
  arm: Limb;
  arm2?: Limb; // front view: the other arm; side view: a second (support) arm
  leg: Limb;
  leg2?: Limb;
}
interface Move {
  view: "side" | "front";
  start: Pose;
  end: Pose;
  /** cable or band attachment the hands pull on */
  anchor?: [number, number];
  /** draw the line between both hands instead of to an anchor (band pull-apart) */
  bandBetweenHands?: boolean;
  dumbbell?: boolean;
  vest?: boolean;
  bench?: [number, number, number]; // x, width, height
  box?: [number, number, number];
  bar?: boolean;
}

const G = 186; // ground line
const L = { torso: 50, upper: 26, fore: 24, thigh: 38, shin: 38, head: 9 };

const stand = (x = 120): Pick<Pose, "hip" | "torso" | "leg" | "leg2"> => ({ hip: [x, G - L.thigh - L.shin], torso: 180, leg: [0, 0], leg2: [0, 0] });

export const MOVES: Record<string, Move> = {
  "cable-row": {
    view: "side", anchor: [236, 140], bench: [70, 70, 40],
    start: { hip: [100, G - 42], torso: 160, arm: [92, 92], leg: [88, 10], leg2: [88, 10] },
    end: { hip: [100, G - 42], torso: 181, arm: [-40, 85], leg: [88, 10], leg2: [88, 10] },
  },
  "lat-pulldown": {
    view: "side", anchor: [134, 8],
    start: { hip: [120, G - 40], torso: 176, arm: [172, 178], leg: [0, -90], leg2: [0, -90] },
    end: { hip: [120, G - 40], torso: 170, arm: [12, 165], leg: [0, -90], leg2: [0, -90] },
  },
  "db-row": {
    view: "side", dumbbell: true, bench: [150, 60, 56],
    start: { hip: [100, G - 74], torso: 100, arm: [0, 0], arm2: [20, 20], leg: [12, -6], leg2: [-8, -4] },
    end: { hip: [100, G - 74], torso: 100, arm: [-58, -4], arm2: [20, 20], leg: [12, -6], leg2: [-8, -4] },
  },
  "face-pull": {
    view: "side", anchor: [238, 64],
    start: { ...stand(110), arm: [100, 100] },
    end: { ...stand(110), arm: [-95, 160] },
  },
  "band-pull-apart": {
    view: "front", bandBetweenHands: true,
    start: { ...stand(130), arm: [-35, -70], arm2: [35, 70], leg: [8, 0], leg2: [-8, 0] },
    end: { ...stand(130), arm: [92, 92], arm2: [-92, -92], leg: [8, 0], leg2: [-8, 0] },
  },
  "vest-split-squat": {
    view: "side", vest: true,
    start: { hip: [116, G - 72], torso: 180, arm: [0, 0], leg: [24, -8], leg2: [-26, -22] },
    end: { hip: [116, G - 44], torso: 176, arm: [0, 0], leg: [78, 4], leg2: [-6, -84] },
  },
  "pull-through": {
    view: "side", anchor: [14, G - 8],
    start: { hip: [124, G - 72], torso: 96, arm: [-12, -22], leg: [14, -8], leg2: [14, -8] },
    end: { ...stand(118), arm: [10, 20] },
  },
  woodchop: {
    view: "front", anchor: [238, 20],
    start: { ...stand(130), torso: 174, arm: [140, 140], arm2: [152, 152], leg: [16, 0], leg2: [-16, 0] },
    end: { ...stand(130), torso: 186, arm: [-30, -36], arm2: [-14, -22], leg: [16, 0], leg2: [-16, 0] },
  },
  "farmer-carry": {
    view: "side", dumbbell: true,
    start: { ...stand(110), arm: [4, 0], leg: [22, -4], leg2: [-18, -14] },
    end: { ...stand(130), arm: [-4, 0], leg: [-18, -14], leg2: [22, -4] },
  },
  "vest-step-up": {
    view: "side", vest: true, box: [134, 56, 40],
    start: { hip: [116, G - 66], torso: 172, arm: [-10, 0], leg: [72, -2], leg2: [0, 0] },
    end: { hip: [150, G - 40 - L.thigh - L.shin + 2], torso: 180, arm: [0, 0], leg: [0, 0], leg2: [-14, -40] },
  },
  "vest-push-up": {
    view: "side", vest: true,
    start: { hip: [104, G - 40], torso: 98, arm: [-6, 0], leg: [-82, -84], leg2: [-82, -84] },
    end: { hip: [104, G - 24], torso: 93, arm: [-70, 4], leg: [-87, -88], leg2: [-87, -88] },
  },
  "cable-chest-press": {
    view: "side", anchor: [14, 90],
    start: { ...stand(118), torso: 174, arm: [-62, 92], leg: [18, 0], leg2: [-18, -4] },
    end: { ...stand(118), torso: 174, arm: [88, 90], leg: [18, 0], leg2: [-18, -4] },
  },
  "db-ohp": {
    view: "side", dumbbell: true,
    start: { ...stand(120), arm: [14, 172] },
    end: { ...stand(120), arm: [176, 178] },
  },
  "straight-arm-pulldown": {
    view: "side", anchor: [238, 12],
    start: { ...stand(112), torso: 166, arm: [148, 150], leg: [8, -4], leg2: [8, -4] },
    end: { ...stand(112), torso: 166, arm: [6, 8], leg: [8, -4], leg2: [8, -4] },
  },
  "dead-hang": {
    view: "front", bar: true,
    start: { hip: [130, 132], torso: 180, arm: [168, 176], arm2: [-168, -176], leg: [4, 0], leg2: [-4, 0] },
    end: { hip: [130, 128], torso: 180, arm: [170, 178], arm2: [-170, -178], leg: [4, 0], leg2: [-4, 0] },
  },
};

const rad = (d: number) => (d * Math.PI) / 180;
const step = (p: [number, number], a: number, len: number): [number, number] => [p[0] + len * Math.sin(rad(a)), p[1] + len * Math.cos(rad(a))];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpL = (a: Limb | undefined, b: Limb | undefined, t: number): Limb | undefined => (a && b ? [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] : a);

function mix(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: [lerp(a.hip[0], b.hip[0], t), lerp(a.hip[1], b.hip[1], t)],
    torso: lerp(a.torso, b.torso, t),
    arm: lerpL(a.arm, b.arm, t)!,
    arm2: lerpL(a.arm2, b.arm2, t),
    leg: lerpL(a.leg, b.leg, t)!,
    leg2: lerpL(a.leg2, b.leg2, t),
  };
}

function limb(from: [number, number], l: Limb, a: number, b: number) {
  const mid = step(from, l[0], a);
  return { mid, end: step(mid, l[1], b) };
}

function Body({ m, p, ghost }: { m: Move; p: Pose; ghost?: boolean }) {
  const front = m.view === "front";
  const top = step(p.hip, p.torso, L.torso);
  const headC = step(p.hip, p.torso, L.torso + L.head + 4);
  const sh: [number, number][] = front ? [[top[0] + 13, top[1] + 4], [top[0] - 13, top[1] + 4]] : [[top[0], top[1] + 3], [top[0], top[1] + 3]];
  const hp: [number, number][] = front ? [[p.hip[0] + 8, p.hip[1]], [p.hip[0] - 8, p.hip[1]]] : [p.hip, p.hip];
  const a1 = limb(sh[0]!, p.arm, L.upper, L.fore);
  const a2 = p.arm2 ? limb(sh[1]!, p.arm2, L.upper, L.fore) : null;
  const l1 = limb(hp[0]!, p.leg, L.thigh, L.shin);
  const l2 = p.leg2 ? limb(hp[1]!, p.leg2, L.thigh, L.shin) : null;
  const seg = (a: [number, number], b: [number, number], w: number, key: string, cls = "seg") => <line key={key} class={cls} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke-width={w} />;
  const hands = [a1.end, ...(a2 ? [a2.end] : [])];
  return (
    <g class={ghost ? "ghost" : ""}>
      {m.anchor && !ghost && hands.slice(0, front ? 2 : 1).map((h, i) => <line key={`c${i}`} class="cable" x1={m.anchor![0]} y1={m.anchor![1]} x2={h[0]} y2={h[1]} />)}
      {m.bandBetweenHands && a2 && !ghost && <line class="band" x1={a1.end[0]} y1={a1.end[1]} x2={a2.end[0]} y2={a2.end[1]} />}
      {l2 && [seg(hp[1]!, l2.mid, 11, "t2", "seg far"), seg(l2.mid, l2.end, 9, "s2", "seg far")]}
      {a2 && !front && [seg(sh[1]!, a2.mid, 8, "u2", "seg far"), seg(a2.mid, a2.end, 7, "f2", "seg far")]}
      {seg(p.hip, top, front ? 22 : 15, "torso")}
      {m.vest && seg(step(p.hip, p.torso, 18), step(p.hip, p.torso, 42), front ? 26 : 19, "vest", "vest")}
      <circle class="head" cx={headC[0]} cy={headC[1]} r={L.head} />
      {seg(hp[0]!, l1.mid, 11, "t1")}
      {seg(l1.mid, l1.end, 9, "s1")}
      {a2 && front && [seg(sh[1]!, a2.mid, 8, "u2"), seg(a2.mid, a2.end, 7, "f2")]}
      {seg(sh[0]!, a1.mid, 8, "u1")}
      {seg(a1.mid, a1.end, 7, "f1")}
      {m.dumbbell && !ghost && hands.slice(0, front ? 2 : 1).map((h, i) => (
        <g key={`d${i}`} class="db"><rect x={h[0] - 9} y={h[1] - 2.5} width="18" height="5" rx="2" /><rect x={h[0] - 11} y={h[1] - 6} width="5" height="12" rx="1.5" /><rect x={h[0] + 6} y={h[1] - 6} width="5" height="12" rx="1.5" /></g>
      ))}
    </g>
  );
}

/** The hang bar sits just above the hands of the start pose. */
function barY(m: Move): number {
  const top = step(m.start.hip, m.start.torso, L.torso);
  return limb([top[0] + 13, top[1] + 4], m.start.arm, L.upper, L.fore).end[1] - 3;
}

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Animated start → end of one rep; with reduced motion, the start pose is ghosted behind the end pose. */
export function MoveFigure({ id }: { id: string }) {
  const m = MOVES[id];
  const [t, setT] = useState(0);
  const raf = useRef(0);
  const still = reduceMotion();
  useEffect(() => {
    if (!m || still) return;
    const t0 = performance.now();
    const tick = (now: number) => {
      // 3.2 s loop: hold start, move, hold end, move back
      const c = ((now - t0) % 3200) / 3200;
      const phase = c < 0.15 ? 0 : c < 0.5 ? (c - 0.15) / 0.35 : c < 0.65 ? 1 : 1 - (c - 0.65) / 0.35;
      setT(phase < 0.5 ? 2 * phase * phase : 1 - (-2 * phase + 2) ** 2 / 2);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [id]);
  if (!m) return null;
  const p = still ? m.end : mix(m.start, m.end, t);
  return (
    <svg class="move" viewBox="0 0 260 196" role="img" aria-label="How the movement looks, start to finish">
      <line class="ground" x1="6" x2="254" y1={G + 4} y2={G + 4} />
      {m.anchor && <rect class="tower" x={m.anchor[0] > 130 ? 240 : 6} y="4" width="14" height={G} rx="3" />}
      {m.anchor && <circle class="pulley" cx={m.anchor[0]} cy={m.anchor[1]} r="4" />}
      {m.bench && <rect class="prop" x={m.bench[0]} y={G + 4 - m.bench[2]} width={m.bench[1]} height={m.bench[2]} rx="4" />}
      {m.box && <rect class="prop" x={m.box[0]} y={G + 4 - m.box[2]} width={m.box[1]} height={m.box[2]} rx="4" />}
      {m.bar && <line class="barx" x1="70" x2="190" y1={barY(m)} y2={barY(m)} />}
      {still && <Body m={m} p={m.start} ghost />}
      <Body m={m} p={p} />
    </svg>
  );
}
