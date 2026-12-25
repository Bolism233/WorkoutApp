import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { t as tr } from "./i18n";

/**
 * Movement figures drawn in the app's own style: a simple jointed body in side or front view,
 * animated between the start and end of one rep, with the equipment it uses.
 *
 * Angles are degrees measured from straight down. In side view the figure faces right, so +90 points
 * forward and 180 points up. In front view +90 points to the image's right.
 *
 * A limb is either two joint angles, or a target point for the hand or foot plus which way the elbow or
 * knee bends. Targets keep planted feet and gripping hands fixed while the body moves, the way they do
 * in the real lift.
 */
type Pt = [number, number];
type Bend = 1 | -1 | "up" | "down";
type Limb = { a: [number, number] } | { to: Pt; bend: Bend };
interface Pose {
  hip: Pt;
  torso: number;
  arm: Limb;
  /** front view: the other arm; side view: the far arm when it does something different */
  arm2?: Limb;
  leg: Limb;
  leg2?: Limb;
  /** length factor for arms pointing toward or away from the viewer (1 = in the picture plane) */
  reach?: number;
  /** length factor for the upper arm only, e.g. elbows flared out to the side in a face pull */
  upperReach?: number;
  /** how far the spine bows away from straight: positive rounds the back up (cat), negative dips it (cow) */
  curve?: number;
  /** length factor for the torso when it points toward the viewer (a push-up seen head-on) */
  torsoScale?: number;
  /** side view: which way the foot points from the ankle, drawn only where the foot matters */
  foot?: number;
  /** head tilt away from the line of the torso, in degrees (a side neck stretch) */
  neck?: number;
  /** length factor for the near shin when it points toward or away from the viewer (pigeon's front shin) */
  shinScale?: number;
  /** side view, detailed figures: which way the far foot points; unset is square to the shin */
  foot2?: number;
  /** stretches: where the head is, when it doesn't simply sit on the neck (cheek on the floor) */
  head?: Pt;
  /** which way the top of the head points, when it differs from torso + neck */
  face?: number;
  /** front view: the face turned toward one side and down, -1 (image left) to 1; with threadArm, past 0.5 shows the face */
  turn?: number;
  /** detailed figures: the near hand bent at the wrist, in degrees from the line of the forearm */
  wrist?: number;
  /** moves the near and far shoulder off the spine (lying on the side, one shoulder dropped) */
  shift?: [Pt, Pt];
  // --- stretches only, for views the plain joints can't draw ---
  /** front view: the spine curves sideways, by this many degrees at the shoulders (positive: toward image left) */
  bend?: number;
  /** hip, knee and ankle of each leg, when the legs point partly at the viewer */
  legPts?: [[Pt, Pt, Pt], [Pt, Pt, Pt]];
  /** upper and forearm length of the second arm, when it is foreshortened on its own */
  lens2?: [number, number];
  /** the top of the neck, when the neck itself curves (chin to chest) */
  nape?: Pt;
  /** a helping far hand: which way the far hand points (an angle), to wrap round what it holds */
  grip2?: number;
}

/**
 * Where a stretch should be felt, drawn as a glow that grows as the body eases in.
 * `at` names a segment of the near limb (or the far one with limb: 2); `side` nudges the glow to one
 * edge of the segment, e.g. the back of the thigh.
 */
export interface Feel {
  at: "thigh" | "shin" | "upper" | "fore" | "hip" | "neck" | "torso" | "shoulder" | "chest";
  limb?: 1 | 2;
  side?: number;
  /** which stretch of the segment glows, 0 to 1 along it */
  span?: [number, number];
  /** moves a round glow off its joint */
  off?: Pt;
}
interface Move {
  view: "side" | "front";
  start: Pose;
  /** optional in-between pose for paths that aren't a straight blend (elbows flaring out to the side) */
  mid?: Pose;
  end: Pose;
  /** cable pulley (or band anchor) the hands pull on */
  anchor?: Pt;
  /** front view: a second pulley on the other side, for the other hand */
  anchor2?: Pt;
  /** angled or raised cushions and their posts: from x,y to x,y, and how thick */
  pads?: [number, number, number, number, number][];
  /** side view: the dumbbell's handle points at the viewer, so only the round end shows (palms-up curl) */
  dumbbellEnd?: boolean;
  /** the dumbbell turns with the forearm (hammer curl) */
  dumbbellTurns?: boolean;
  /** front view: edge the arms so they still show when they cross the body */
  edgedArms?: boolean;
  /** front view: a handle that looks bigger as it is pushed toward the viewer (Pallof press) */
  handle?: boolean;
  /** band stretched between the two hands (pull-apart) */
  bandBetweenHands?: boolean;
  dumbbell?: boolean;
  /** side view: also draw a dumbbell in the far hand (renegade row) */
  dumbbellFar?: boolean;
  /** band across the upper back, ends held under the hands (band push-up) */
  bandOverBack?: boolean;
  /** the legs point away from the viewer and are hidden behind the body (head-on views) */
  hideLegs?: boolean;
  vest?: boolean;
  bench?: [number, number, number]; // x, width, height
  box?: [number, number, number];
  bar?: number; // y of a hang bar
  barX?: number; // side view: the bar is seen end-on, as a dot at this x
  /** side view: a barbell in the hands, seen end-on as one large plate */
  barbell?: boolean;
  /** a leg press footplate that travels with the feet along its rail (a point on it), pushed in this direction; "toes" holds only the balls of the feet */
  footplate?: { push: number; rail: Pt; toes?: boolean };
  /** stretches: where it should be felt */
  feel?: Feel[];
  /** a band or towel from the hands around the near foot (lying hamstring stretch) */
  bandToFoot?: boolean;
  /** an exercise mat on the floor: from x, this wide */
  mat?: [number, number];
  /** a wall or door frame seen edge-on: its x, and how high it reaches above the ground */
  wall?: [number, number];
  /** stretches, side view: chest and face turned to the viewer (lying on the side) */
  faceOn?: boolean;
  /** the head seen from behind */
  back?: boolean;
  /** side view: the far arm crosses in front, so draw it last */
  over2?: boolean;
  /** side view: the far hand holds the near wrist, with the near forearm in front of the far upper arm */
  gripsNear?: boolean;
  /** the near arm passes under the body */
  under1?: boolean;
  /** feet point away from the viewer */
  noShoes?: boolean;
  /** seen from above: a mat filling x, y, width, height, instead of the ground line */
  rug?: [number, number, number, number];
  /** seen from above: a foam roller lying under the spine: x, y, width, height */
  foam?: [number, number, number, number];
  /** a leg machine's padded roller by the ankle, in front of the shin (1) or behind it (-1), on a lever from the knee */
  roller?: 1 | -1;
  /** stretches, side view: the near forearm passes behind the head, the hand shows on it */
  handsBehindHead?: boolean;
  /** stretches, side view: on hands and knees, the far arm slides out from under the chest toward the viewer, palm up */
  threadArm?: boolean;
  /** stretches, side view: the shorts round over the seat, for legs folded right up against the body */
  seat?: boolean;
  /** stretches, from above: folded under the body in child's pose, heels under the hips */
  tucked?: boolean;
  /** stretches, from above: lying on the back with the legs off the floor, above the body, feet bare */
  legsAbove?: boolean;
  /** stretches: the far (second) arm is a helper reaching across, drawn last but still in the far shade */
  farFront?: boolean;
  /** stretches, side view: the far arm stays behind, but its hand wraps round the front of what it holds */
  farHandFront?: boolean;
  /** stretches, side view: the near palm turns up, showing as the arm opens */
  openPalm?: boolean;
  /** stretches, from above: the second leg ends up underneath, darkening into the far shade as the knees fall */
  shadeUnder?: boolean;
  /** stretches, from above: lying on the back, the second leg underneath in the far shade, the first crossed over it */
  crossedAbove?: boolean;
  /** seen from above: turn the whole picture a quarter turn so he lies across the frame, head to the left */
  lie?: boolean;
}

const G = 186; // ground line
export const L = { torso: 46, upper: 28, fore: 28, thigh: 37, shin: 37, head: 10 };
const ARM = L.upper + L.fore;
const LEG = L.thigh + L.shin;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const step = (p: Pt, a: number, len: number): Pt => [p[0] + len * Math.sin(rad(a)), p[1] + len * Math.cos(rad(a))];
const dirOf = (from: Pt, to: Pt) => deg(Math.atan2(to[0] - from[0], to[1] - from[1]));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Two-bone reach from root to target; the middle joint goes to the side `bend` asks for. */
function ik(root: Pt, target: Pt, a: number, b: number, bend: Bend): { mid: Pt; end: Pt } {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(a - b) + 0.01), a + b - 0.01);
  const base = deg(Math.atan2(dx, dy));
  const alpha = deg(Math.acos((a * a + d * d - b * b) / (2 * a * d)));
  const m1 = step(root, base + alpha, a);
  const m2 = step(root, base - alpha, a);
  const pickFirst = bend === 1 ? m1[0] >= m2[0] : bend === -1 ? m1[0] < m2[0] : bend === "up" ? m1[1] <= m2[1] : m1[1] > m2[1];
  const mid = pickFirst ? m1 : m2;
  return { mid, end: step(mid, dirOf(mid, target), b) };
}

function limb(root: Pt, spec: Limb, a: number, b: number) {
  if ("a" in spec) {
    const mid = step(root, spec.a[0], a);
    return { mid, end: step(mid, spec.a[1], b) };
  }
  return ik(root, spec.to, a, b, spec.bend);
}

function mixLimb(x: Limb | undefined, y: Limb | undefined, t: number): Limb | undefined {
  if (!x || !y) return x;
  if ("a" in x && "a" in y) return { a: [lerp(x.a[0], y.a[0], t), lerp(x.a[1], y.a[1], t)] };
  if ("to" in x && "to" in y) return { to: [lerp(x.to[0], y.to[0], t), lerp(x.to[1], y.to[1], t)], bend: x.bend };
  return t < 0.5 ? x : y;
}

const mixPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function mix(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: [lerp(a.hip[0], b.hip[0], t), lerp(a.hip[1], b.hip[1], t)],
    torso: lerp(a.torso, b.torso, t),
    arm: mixLimb(a.arm, b.arm, t)!,
    arm2: mixLimb(a.arm2, b.arm2, t),
    leg: mixLimb(a.leg, b.leg, t)!,
    leg2: mixLimb(a.leg2, b.leg2, t),
    reach: lerp(a.reach ?? 1, b.reach ?? 1, t),
    upperReach: lerp(a.upperReach ?? 1, b.upperReach ?? 1, t),
    curve: lerp(a.curve ?? 0, b.curve ?? 0, t),
    torsoScale: lerp(a.torsoScale ?? 1, b.torsoScale ?? 1, t),
    foot: a.foot === undefined ? undefined : lerp(a.foot, b.foot ?? a.foot, t),
    neck: lerp(a.neck ?? 0, b.neck ?? 0, t),
    shinScale: lerp(a.shinScale ?? 1, b.shinScale ?? 1, t),
    foot2: a.foot2 === undefined ? undefined : lerp(a.foot2, b.foot2 ?? a.foot2, t),
    head: a.head && mixPt(a.head, b.head ?? a.head, t),
    face: a.face === undefined ? undefined : lerp(a.face, b.face ?? a.face, t),
    turn: lerp(a.turn ?? 0, b.turn ?? 0, t),
    wrist: a.wrist === undefined ? undefined : lerp(a.wrist, b.wrist ?? a.wrist, t),
    shift: a.shift && [mixPt(a.shift[0], (b.shift ?? a.shift)[0], t), mixPt(a.shift[1], (b.shift ?? a.shift)[1], t)],
    bend: a.bend === undefined ? undefined : lerp(a.bend, b.bend ?? a.bend, t),
    legPts: a.legPts && (a.legPts.map((l, i) => l.map((q, j) => mixPt(q, (b.legPts ?? a.legPts!)[i]![j]!, t))) as Pose["legPts"]),
    lens2: a.lens2 && mixPt(a.lens2, b.lens2 ?? a.lens2, t),
    nape: a.nape && mixPt(a.nape, b.nape ?? a.nape, t),
    grip2: a.grip2 === undefined ? undefined : lerp(a.grip2, b.grip2 ?? a.grip2, t),
  };
}

/** The pose at t (0 = start, 1 = end), passing through the middle pose when there is one. */
function poseAt(m: Move, t: number): Pose {
  if (!m.mid) return mix(m.start, m.end, t);
  return t < 0.5 ? mix(m.start, m.mid, t * 2) : mix(m.mid, m.end, (t - 0.5) * 2);
}

const ang = (u: number, f: number): Limb => ({ a: [u, f] });
const to = (x: number, y: number, bend: Bend): Limb => ({ to: [x, y], bend });
const shoulderOf = (hip: Pt, torso: number): Pt => step(hip, torso, L.torso - 3);

// --- poses built from the form research ---

/** Push-up: feet and hands planted, body one straight line from heels to head. */
function pushUp(shoulderHeight: number): Pose {
  const feet: Pt = [34, G];
  const len = LEG + L.torso - 3;
  const lift = Math.asin(shoulderHeight / len); // body angle above the floor
  const torso = 90 + deg(lift);
  const hip = step(feet, torso, LEG);
  return { hip, torso, arm: to(146, G, -1), arm2: to(146, G, -1), leg: ang(torso - 180, torso - 180), leg2: ang(torso - 180, torso - 180) };
}


/**
 * A push-up from any setup: feet (or knees) and hands planted, one straight line to the shoulders.
 * `pivot` is the feet, or the knees for a knee push-up; `h` is how far the shoulders sit above the hands.
 * The hands are placed under the shoulders at the top of the rep, shifted by `handDx`.
 */
function pushRep(o: { pivot: Pt; handY: number; top: number; bottom: number; handDx?: number; knees?: boolean }): { start: Pose; end: Pose } {
  const len = (o.knees ? L.thigh : LEG) + L.torso - 3;
  const shoulderAt = (h: number): Pt => {
    const y = o.handY - h;
    const dy = o.pivot[1] - y;
    return [o.pivot[0] + Math.sqrt(len * len - dy * dy), y];
  };
  const handX = shoulderAt(o.top)[0] + (o.handDx ?? 0);
  const pose = (h: number): Pose => {
    const torso = dirOf(o.pivot, shoulderAt(h));
    const hip = step(o.pivot, torso, o.knees ? L.thigh : LEG);
    const leg = o.knees ? ang(torso - 180, -100) : ang(torso - 180, torso - 180);
    return { hip, torso, arm: to(handX, o.handY, -1), arm2: to(handX, o.handY, -1), leg, leg2: leg };
  };
  return { start: pose(o.top), end: pose(o.bottom) };
}

const STAND_Y = G - LEG + 1;

export const MOVES: Record<string, Move> = {
  // --- exercises that routine presets add ---

  // Facing a low pulley, elbows pinned at the sides; only the forearms move.
  "cable-curl": {
    view: "side", anchor: [238, G - 12],
    start: { hip: [118, STAND_Y], torso: 180, arm: ang(4, 10), leg: ang(0, 0), leg2: ang(0, 0) },
    end: { hip: [118, STAND_Y], torso: 180, arm: ang(8, 160), leg: ang(0, 0), leg2: ang(0, 0) },
  },

  // Facing a high pulley, elbows at the sides; push down until the arms are straight.
  "triceps-pushdown": {
    view: "side", anchor: [232, 10],
    start: { hip: [116, STAND_Y], torso: 172, arm: ang(4, 128), leg: ang(0, 0), leg2: ang(0, 0) },
    end: { hip: [116, STAND_Y], torso: 172, arm: ang(4, 6), leg: ang(0, 0), leg2: ang(0, 0) },
  },

  // Forearm plank: elbows under the shoulders, body straight; a slow brace in and out.
  plank: (() => {
    const pose = (h: number): Pose => {
      const feet: Pt = [36, G];
      const len = LEG + L.torso - 3;
      const torso = 90 + deg(Math.asin(h / len));
      return { hip: step(feet, torso, LEG), torso, arm: ang(0, 90), leg: ang(torso - 180, torso - 180), leg2: ang(torso - 180, torso - 180) };
    };
    return { view: "side", vest: true, start: pose(L.upper + 3), end: pose(L.upper + 5) } satisfies Move;
  })(),

  // One dumbbell held upright at the chest; sit down between the heels with the chest up.
  "goblet-squat": {
    view: "side", dumbbell: true,
    start: { hip: [120, STAND_Y], torso: 180, arm: ang(22, 168), leg: to(124, G, 1), leg2: to(120, G, 1) },
    end: { hip: [104, G - 40], torso: 156, arm: ang(46, 172), leg: to(124, G, 1), leg2: to(120, G, 1) },
  },

  // Soft knees, dumbbells hanging straight; hips go back with a flat back, then drive forward to stand.
  "db-rdl": {
    view: "side", dumbbell: true,
    start: { hip: [118, STAND_Y], torso: 180, arm: ang(2, 2), leg: to(122, G, 1), leg2: to(118, G, 1) },
    end: { hip: [100, STAND_Y + 6], torso: 104, arm: ang(0, 0), leg: to(122, G, 1), leg2: to(118, G, 1) },
  },

  // Front view: dumbbells at the sides, raise out to shoulder height with a slight elbow bend.
  "lateral-raise": {
    view: "front", dumbbell: true,
    start: { hip: [130, STAND_Y], torso: 180, arm: ang(10, 8), arm2: ang(-10, -8), leg: ang(5, 0), leg2: ang(-5, 0) },
    end: { hip: [130, STAND_Y], torso: 180, arm: ang(84, 92), arm2: ang(-84, -92), leg: ang(5, 0), leg2: ang(-5, 0) },
  },

  // --- warm-up moves ---

  // Straight arms holding a band wide, sweep from in front of the hips, overhead, to behind the hips.
  "band-dislocate": {
    view: "side",
    start: { hip: [124, STAND_Y], torso: 180, arm: ang(14, 14), leg: ang(0, 0), leg2: ang(0, 0) },
    mid: { hip: [124, STAND_Y], torso: 180, arm: ang(178, 178), leg: ang(0, 0), leg2: ang(0, 0) },
    end: { hip: [124, STAND_Y], torso: 180, arm: ang(338, 340), leg: ang(0, 0), leg2: ang(0, 0) },
  },

  // On hands and knees, hands under shoulders and knees under hips; round the back up, then let it dip.
  "cat-cow": (() => {
    const hip: Pt = [96, G - L.thigh];
    const base = { hip, torso: 90, arm: to(96 + L.torso - 3, G, -1), arm2: to(96 + L.torso - 3, G, -1), leg: ang(0, -90), leg2: ang(0, -90) };
    return { view: "side", start: { ...base, curve: 7 }, end: { ...base, torso: 86, curve: -6 } } satisfies Move;
  })(),

  // Feet planted, sit the hips back and down with the chest up; arms reach forward for balance.
  "bw-squat": {
    view: "side",
    start: { hip: [120, STAND_Y], torso: 180, arm: ang(10, 10), leg: to(124, G, 1), leg2: to(120, G, 1) },
    end: { hip: [98, G - 42], torso: 138, arm: ang(92, 92), leg: to(124, G, 1), leg2: to(120, G, 1) },
  },

  // Soft knees, push the hips back with a flat back, hands sliding down the thighs, then stand tall.
  "hip-hinge": {
    view: "side",
    start: { hip: [118, STAND_Y], torso: 180, arm: ang(4, 4), leg: to(122, G, 1), leg2: to(118, G, 1) },
    end: { hip: [100, STAND_Y + 6], torso: 102, arm: to(128, G - 48, 1), leg: to(122, G, 1), leg2: to(118, G, 1) },
  },

  // Step forward into a lunge, back knee just above the floor, torso upright.
  "walking-lunge": (() => {
    const x = 116;
    return {
      view: "side",
      start: { hip: [x - 14, STAND_Y], torso: 180, arm: ang(0, 0), leg: to(x - 10, G, 1), leg2: to(x - 18, G, 1) },
      end: { hip: [x, G - L.thigh - 4], torso: 178, arm: ang(0, 0), leg: to(x + L.thigh, G, 1), leg2: to(x - L.shin, G - 2, 1) },
    } satisfies Move;
  })(),

  // On your back, knees bent and feet flat; drive the hips up until shoulders, hips and knees line up.
  "glute-bridge": (() => {
    const shoulder: Pt = [70, G - 6];
    const feet: Pt = [168, G];
    const pose = (hip: Pt): Pose => ({ hip, torso: dirOf(hip, shoulder) + 0, arm: ang(90, 90), leg: to(...feet, "up"), leg2: to(...feet, "up") });
    return { view: "side", start: pose([116, G - 8]), end: pose([118, G - 40]) } satisfies Move;
  })(),

  // Arms straight out to the sides, small circles.
  "arm-circles": {
    view: "front",
    start: { hip: [130, STAND_Y], torso: 180, arm: ang(80, 82), arm2: ang(-98, -96), leg: ang(6, 0), leg2: ang(-6, 0) },
    mid: { hip: [130, STAND_Y], torso: 180, arm: ang(100, 102), arm2: ang(-100, -102), leg: ang(6, 0), leg2: ang(-6, 0) },
    end: { hip: [130, STAND_Y], torso: 180, arm: ang(98, 96), arm2: ang(-80, -82), leg: ang(6, 0), leg2: ang(-6, 0) },
  },

  // In a high plank with straight arms, let the chest sink between the shoulder blades, then push the floor away.
  "scap-push-up": { view: "side", start: pushUp(ARM - 1), end: pushUp(ARM - 9) },

  // Sit tall facing a low pulley, legs forward with soft knees; torso stays still, handle comes to the belly.
  "cable-row": (() => {
    const hip: Pt = [84, G - 16];
    const sh = shoulderOf(hip, 178);
    const handleY = sh[1] + 30;
    return {
      view: "side", anchor: [238, handleY], bench: [62, 44, 12],
      start: { hip, torso: 172, arm: to(sh[0] + 4 + ARM - 2, handleY, -1), leg: to(hip[0] + 70, G, 1), leg2: to(hip[0] + 70, G, 1) },
      end: { hip, torso: 180, arm: to(sh[0] + 16, handleY, -1), leg: to(hip[0] + 70, G, 1), leg2: to(hip[0] + 70, G, 1) },
    } satisfies Move;
  })(),

  // Tall-kneeling facing a high pulley; arms reach up, elbows drive down to the ribs, slight lean back.
  "lat-pulldown": (() => {
    const hip: Pt = [116, G - L.thigh - 2];
    const kneel = { leg: ang(0, -88), leg2: ang(0, -88) };
    const top = shoulderOf(hip, 182);
    return {
      view: "side", anchor: [top[0] + 3, 6],
      start: { hip, torso: 182, arm: ang(176, 178), ...kneel },
      mid: { hip, torso: 185, arm: ang(140, 176), upperReach: 0.45, ...kneel },
      end: { hip, torso: 188, arm: ang(14, 160), upperReach: 0.55, ...kneel },
    } satisfies Move;
  })(),

  // Knee and hand on a bench, torso flat; the free arm hangs straight then rows the dumbbell to the hip.
  "db-row": (() => {
    const benchTop = G - 40;
    const hip: Pt = [92, benchTop - L.thigh];
    const torso = 92;
    const sh = shoulderOf(hip, torso);
    const base = {
      hip, torso,
      arm2: to(sh[0] + 14, benchTop, 1), // support hand on the bench
      leg: to(hip[0] - 4, G, 1), // standing foot
      leg2: to(hip[0] - 36, benchTop, 1), // knee on the bench, shin flat
    };
    return {
      view: "side", dumbbell: true, bench: [hip[0] - 46, 116, 40],
      start: { ...base, arm: ang(0, 0) },
      end: { ...base, arm: ang(-96, -6) },
    } satisfies Move;
  })(),

  // Rope at eye level; pull toward the face with elbows high and flared, hands finish beside the ears.
  "face-pull": (() => {
    const hip: Pt = [108, G - LEG + 2];
    const sh = shoulderOf(hip, 180);
    const eye = sh[1] - 16;
    const feet = { leg: to(hip[0] + 8, G, 1), leg2: to(hip[0] - 10, G, 1) };
    return {
      view: "side", anchor: [238, eye],
      start: { hip, torso: 178, arm: ang(97, 96), ...feet },
      mid: { hip, torso: 180, arm: ang(96, 120), upperReach: 0.2, ...feet },
      end: { hip, torso: 182, arm: ang(268, 172), upperReach: 0.45, ...feet },
    } satisfies Move;
  })(),

  // Front view. Arms straight out in front at shoulder height (pointing at you, so they look short),
  // then spread wide until the band touches the chest.
  "band-pull-apart": {
    view: "front", bandBetweenHands: true,
    start: { hip: [130, G - LEG + 1], torso: 180, arm: ang(92, 92), arm2: ang(-92, -92), reach: 0.18, leg: ang(6, 0), leg2: ang(-6, 0) },
    end: { hip: [130, G - LEG + 1], torso: 180, arm: ang(92, 92), arm2: ang(-92, -92), reach: 1, leg: ang(6, 0), leg2: ang(-6, 0) },
  },

  // Staggered stance, torso upright; drop straight down until the front thigh is level and the back knee
  // hovers just above the floor. Feet stay planted.
  "vest-split-squat": (() => {
    const x = 120;
    const front: Pt = [x + L.thigh, G];
    const back: Pt = [x - L.shin, G - 2];
    return {
      view: "side", vest: true,
      start: { hip: [x, G - LEG + 6], torso: 180, arm: ang(0, 0), leg: to(...front, 1), leg2: to(...back, 1) },
      end: { hip: [x, G - L.thigh - 4], torso: 177, arm: ang(0, 0), leg: to(...front, 1), leg2: to(...back, 1) },
    } satisfies Move;
  })(),

  // Facing away from a low pulley, rope between the legs; push the hips back with a flat back,
  // then stand tall by driving the hips forward. Arms stay straight.
  "pull-through": (() => {
    const feet = { leg: to(124, G, 1), leg2: to(118, G, 1) };
    const bottomHip: Pt = [98, G - LEG + 10];
    const topHip: Pt = [118, G - LEG + 2];
    return {
      view: "side", anchor: [12, G - 30],
      start: { hip: bottomHip, torso: 108, arm: to(122, G - 52, 1), ...feet },
      end: { hip: topHip, torso: 182, arm: to(128, topHip[1] + 6, 1), ...feet },
    } satisfies Move;
  })(),

  // Front view, cable high on one side. Long arms pull diagonally down and across to the opposite hip,
  // turning through the hips with a slight knee bend.
  woodchop: {
    view: "front", anchor: [236, 18],
    start: { hip: [130, G - LEG + 1], torso: 176, arm: ang(140, 140), arm2: ang(150, 146), leg: ang(14, -2), leg2: ang(-14, 2) },
    end: { hip: [128, G - LEG + 7], torso: 184, arm: ang(-20, -22), arm2: ang(-30, -30), leg: ang(18, -6), leg2: ang(-20, 8) },
  },

  // Tall walk with heavy dumbbells hanging at the sides.
  "farmer-carry": (() => {
    const y = G - LEG + 4;
    return {
      view: "side", dumbbell: true,
      start: { hip: [104, y], torso: 180, arm: ang(2, 0), leg: to(124, G, 1), leg2: to(88, G, 1) },
      end: { hip: [128, y], torso: 180, arm: ang(-2, 0), leg: to(112, G, 1), leg2: to(150, G, 1) },
    } satisfies Move;
  })(),

  // Knee-height box, whole foot on top; drive through the top leg to stand on the box.
  "vest-step-up": (() => {
    const boxTop = G - 40;
    const onBox: Pt = [158, boxTop];
    return {
      view: "side", vest: true, box: [140, 62, 40],
      start: { hip: [126, G - LEG + 2], torso: 172, arm: ang(-6, 0), leg: to(...onBox, 1), leg2: to(118, G, 1) },
      end: { hip: [156, boxTop - LEG + 1], torso: 180, arm: ang(0, 0), leg: to(...onBox, 1), leg2: to(148, boxTop, 1) },
    } satisfies Move;
  })(),

  // --- push-up variations ---

  // Knees on the floor, one straight line from knees to head; lower the chest, press up.
  "knee-push-up": { view: "side", ...pushRep({ pivot: [62, G - 4], handY: G, top: ARM - 1, bottom: 14, knees: true }) },

  // Hands on a bench or box, body straight; lower the chest to the edge.
  "incline-push-up": (() => {
    const r = pushRep({ pivot: [22, G], handY: G - 44, top: ARM - 1, bottom: 12 });
    const hx = (r.start.arm as { to: Pt }).to[0];
    return { view: "side", box: [hx - 24, 48, 44], ...r } satisfies Move;
  })(),

  // Head-on view: hands wide, elbows bend out to the sides as the body lowers straight down.
  "wide-push-up": {
    view: "front", hideLegs: true,
    start: { hip: [130, G - 52], torso: 0, torsoScale: 0.3, arm: to(182, G, "up"), arm2: to(78, G, "up"), leg: ang(0, 0) },
    end: { hip: [130, G - 33], torso: 0, torsoScale: 0.3, arm: to(182, G, "up"), arm2: to(78, G, "up"), leg: ang(0, 0) },
  },

  // Hands together under the chest; elbows stay tucked along the ribs.
  "diamond-push-up": { view: "side", vest: true, ...pushRep({ pivot: [34, G], handY: G, top: ARM - 1, bottom: 18, handDx: -8 }) },

  // Feet up on a box, hands on the floor; lower until the head nearly touches.
  "decline-push-up": (() => {
    const r = pushRep({ pivot: [44, G - 34], handY: G, top: ARM - 1, bottom: 18 });
    return { view: "side", vest: true, box: [18, 40, 34], ...r } satisfies Move;
  })(),

  // Upside-down V: hips high, head travels down to just in front of the hands, elbows back.
  "pike-push-up": (() => {
    const feet: Pt = [62, G];
    const hands: Pt = [146, G];
    const legs = { leg: to(...feet, 1), leg2: to(...feet, 1) };
    return {
      view: "side",
      start: { hip: [96, G - 66], torso: 74, arm: to(...hands, -1), arm2: to(...hands, -1), ...legs },
      end: { hip: [104, G - 62], torso: 48, arm: to(...hands, -1), arm2: to(...hands, -1), ...legs },
    } satisfies Move;
  })(),

  // Hands on two dumbbells as handles, so the chest can sink below the hands.
  "deficit-push-up": { view: "side", vest: true, dumbbell: true, dumbbellFar: true, ...pushRep({ pivot: [34, G], handY: G - 7, top: ARM - 1, bottom: 4 }) },

  // Head-on view: hands very wide; shift down over one hand while the other arm stays straight.
  "archer-push-up": {
    view: "front", hideLegs: true,
    start: { hip: [130, G - 55], torso: 0, torsoScale: 0.3, arm: to(178, G, "up"), arm2: to(82, G, "up"), leg: ang(0, 0) },
    end: { hip: [150, G - 33], torso: 0, torsoScale: 0.3, arm: to(178, G, "up"), arm2: to(82, G, "up"), leg: ang(0, 0) },
  },

  // A normal push-up with a band across the upper back, its ends pinned under the hands.
  "band-push-up": { view: "side", bandOverBack: true, ...pushRep({ pivot: [34, G], handY: G, top: ARM - 1, bottom: 16 }) },

  // High plank on two dumbbells; row one to the hip while the other arm holds you up.
  "renegade-row": (() => {
    const r = pushRep({ pivot: [34, G], handY: G - 7, top: ARM - 2, bottom: ARM - 2 });
    const hand = (r.start.arm as { to: Pt }).to;
    const hip = r.start.hip;
    return {
      view: "side", dumbbell: true, dumbbellFar: true,
      start: { ...r.start, arm: to(hand[0], hand[1], -1) },
      end: { ...r.start, arm: to(hip[0] + 22, hip[1] - 4, "up") },
    } satisfies Move;
  })(),

  // Hands under the shoulders, one straight line from heels to head; lower until the chest nearly touches.
  "vest-push-up": { view: "side", vest: true, start: pushUp(ARM - 1), end: pushUp(16) },

  // Facing away from a chest-height pulley in a split stance; press the handles forward from the chest.
  "cable-chest-press": (() => {
    const hip: Pt = [112, G - LEG + 3];
    const sh = shoulderOf(hip, 176);
    const chest = sh[1] + 12;
    const feet = { leg: to(hip[0] + 18, G, 1), leg2: to(hip[0] - 22, G, 1) };
    return {
      view: "side", anchor: [12, chest],
      start: { hip, torso: 176, arm: to(sh[0] + 8, chest, -1), ...feet },
      end: { hip, torso: 176, arm: to(sh[0] + ARM - 4, chest, -1), ...feet },
    } satisfies Move;
  })(),

  // Dumbbells at the shoulders with forearms vertical and elbows slightly forward; press straight up.
  "db-ohp": {
    view: "side", dumbbell: true,
    start: { hip: [120, G - LEG + 1], torso: 180, arm: ang(24, 180), leg: ang(0, 0), leg2: ang(0, 0) },
    end: { hip: [120, G - LEG + 1], torso: 180, arm: ang(176, 178), leg: ang(0, 0), leg2: ang(0, 0) },
  },

  // Hinge about 30–45° with soft knees; nearly straight arms sweep from head height down to the thighs.
  "straight-arm-pulldown": (() => {
    const feet = { leg: to(118, G, 1), leg2: to(114, G, 1) };
    const hip: Pt = [106, G - LEG + 2];
    return {
      view: "side", anchor: [238, 16],
      start: { hip, torso: 146, arm: ang(132, 140), ...feet },
      end: { hip, torso: 146, arm: ang(2, 10), ...feet },
    } satisfies Move;
  })(),

  // Front view: hanging from a bar, hands shoulder-width, feet off the floor; shoulders gently pulled down.
  "dead-hang": {
    view: "front", bar: 6,
    start: { hip: [130, 112], torso: 180, arm: to(144, 6, 1), arm2: to(116, 6, -1), leg: ang(8, -20), leg2: ang(-8, -16) },
    end: { hip: [130, 108], torso: 180, arm: to(144, 6, 1), arm2: to(116, 6, -1), leg: ang(8, -20), leg2: ang(-8, -16) },
  },

  // Front view: overhand grip wider than the shoulders; pull until the chin clears the bar, elbows down and out.
  "pull-up": {
    view: "front", bar: 24,
    start: { hip: [130, 122], torso: 180, arm: to(160, 24, 1), arm2: to(100, 24, -1), leg: ang(8, -50), leg2: ang(-8, -46) },
    end: { hip: [130, 71], torso: 180, arm: to(160, 24, 1), arm2: to(100, 24, -1), leg: ang(8, -50), leg2: ang(-8, -46) },
  },

  // Side view (facing right): the bar is seen end-on. Full hang, then chest to the bar with the elbows down and in front.
  "chin-up": {
    view: "side", bar: 24, barX: 158,
    start: { hip: [146, 122], torso: 180, arm: to(158, 24, 1), leg: ang(2, -35), leg2: ang(-2, -30) },
    end: { hip: [140, 68], torso: 195, arm: to(158, 24, "down"), leg: ang(2, -35), leg2: ang(-2, -30) },
  },
};

// --- bench, cable and machine exercises ---

/** A cushion alongside the torso: on the chest side (+1) or the back side (-1), from `a` to `b` along it from the hip. */
function padAlong(hip: Pt, torso: number, side: 1 | -1, a: number, b: number): [number, number, number, number, number] {
  const off = (q: Pt) => step(q, torso - 90 * side, 13);
  const from = off(step(hip, torso, a)), to_ = off(step(hip, torso, b));
  return [from[0], from[1], to_[0], to_[1], 11];
}

/** A flat bench: lying on your back with the head to the left, feet planted past the end. */
function onBench(arm: Limb): Pose {
  const hip: Pt = [134, G - 49];
  return { hip, torso: 270, arm, leg: to(172, G, "up"), leg2: to(168, G, "up") };
}
const FLAT_BENCH: [number, number, number] = [54, 90, 44];

function curl(extra: Partial<Move>): Move {
  const stand = { hip: [124, STAND_Y] as Pt, torso: 180, leg: ang(0, 0), leg2: ang(0, 0) };
  return { view: "side", dumbbell: true, ...extra, start: { ...stand, arm: ang(2, 6) }, end: { ...stand, arm: ang(6, 156) } };
}

// Sitting with the chest against the pad; arms reach forward, elbows drive back past the ribs.
MOVES["machine-row"] = (() => {
  const hip: Pt = [104, G - 40];
  const torso = 171;
  const sh = shoulderOf(hip, torso);
  const legs = { leg: to(146, G, 1), leg2: to(142, G, 1) };
  const y = sh[1] + 20;
  return {
    view: "side", anchor: [238, y],
    pads: [padAlong(hip, torso, 1, 8, 42), [126, G - 60, 126, G + 3, 6], [88, G - 30, 116, G - 30, 8], [100, G - 28, 100, G + 3, 6]],
    start: { hip, torso, arm: to(sh[0] + ARM - 3, y, "down"), ...legs },
    end: { hip, torso, arm: to(sh[0] + 9, y, "down"), ...legs },
  };
})();

// Chest down on a low incline, arms hanging; elbows row back toward the hips.
MOVES["chest-supported-row"] = (() => {
  const hip: Pt = [104, G - 54];
  const torso = 130;
  const base = { hip, torso, leg: to(62, G, 1), leg2: to(58, G, 1) };
  const pad = padAlong(hip, torso, 1, 0, 44);
  return {
    view: "side", dumbbell: true,
    pads: [pad, [128, G - 49, 128, G + 3, 6]],
    start: { ...base, arm: ang(0, 0) },
    end: { ...base, arm: ang(-62, 4) },
  };
})();

// Split stance facing a chest-height cable; one arm rows while the other rests by the side.
MOVES["single-arm-cable-row"] = (() => {
  const hip: Pt = [104, G - LEG + 5];
  const sh = shoulderOf(hip, 176);
  const y = sh[1] + 18;
  const base = { hip, arm2: ang(-8, 14), leg: to(130, G, 1), leg2: to(80, G, 1) };
  return {
    view: "side", anchor: [238, y],
    start: { ...base, torso: 173, arm: to(sh[0] + ARM - 2, y, "down") },
    end: { ...base, torso: 180, arm: to(sh[0] + 8, y, "down") },
  };
})();

// Sitting under a high pulley, palms facing; elbows drive down in front to the sides.
MOVES["close-grip-pulldown"] = (() => {
  const hip: Pt = [106, G - 40];
  const legs = { leg: to(142, G, 1), leg2: to(138, G, 1) };
  return {
    view: "side", anchor: [134, 6], bench: [86, 40, 36],
    start: { hip, torso: 183, arm: ang(160, 165), ...legs },
    end: { hip, torso: 193, arm: ang(26, 162), ...legs },
  };
})();

// Lying on the bench, one dumbbell in both hands: from over the chest to behind the head and back.
MOVES["db-pullover"] = {
  view: "side", dumbbell: true, bench: FLAT_BENCH,
  start: onBench(ang(180, 174)),
  end: onBench(ang(276, 290)),
};

// Lying flat: dumbbells beside the chest with forearms upright, press to straight arms over the shoulders.
MOVES["db-bench-press"] = {
  view: "side", dumbbell: true, bench: FLAT_BENCH,
  start: onBench(ang(58, 180)),
  end: onBench(ang(180, 180)),
};

// The same press leaning back on a raised bench.
MOVES["incline-db-press"] = (() => {
  const hip: Pt = [134, G - 44];
  const torso = 232;
  const base = { hip, torso, leg: to(172, G, "up"), leg2: to(168, G, "up") };
  return {
    view: "side", dumbbell: true,
    pads: [padAlong(hip, torso, -1, 4, 62), [122, G - 32, 146, G - 32, 8], [134, G - 30, 134, G + 3, 6], [100, G - 46, 100, G + 3, 6]],
    start: { ...base, arm: ang(48, 178) },
    end: { ...base, arm: ang(178, 180) },
  };
})();

// Sitting tall against an upright back rest; press from the shoulders to straight arms.
MOVES["seated-db-press"] = (() => {
  const hip: Pt = [112, G - 40];
  const base = { hip, torso: 180, leg: to(150, G, 1), leg2: to(146, G, 1) };
  return {
    view: "side", dumbbell: true,
    pads: [padAlong(hip, 180, -1, 2, 40), [96, G - 30, 130, G - 30, 8], [112, G - 28, 112, G + 3, 6]],
    start: { ...base, arm: ang(30, 178) },
    end: { ...base, arm: ang(174, 178) },
  };
})();

// Front view, a cable each side: arms open wide with soft elbows, then hug together in front of the chest.
MOVES["cable-fly"] = (() => {
  const hip: Pt = [130, STAND_Y + 1];
  const y = hip[1] - (L.torso - 3);
  const base = { hip, torso: 180, leg: ang(10, 2), leg2: ang(-10, -2) };
  return {
    view: "front", anchor: [236, y - 6], anchor2: [24, y - 6], edgedArms: true,
    start: { ...base, arm: to(194, y + 3, "down"), arm2: to(66, y + 3, "down") },
    end: { ...base, reach: 0.55, arm: to(133, y + 17, "down"), arm2: to(127, y + 17, "down") },
  };
})();

// Facing away from a low pulley, elbows up and forward; only the forearms move, from behind the head to overhead.
MOVES["cable-triceps-extension"] = (() => {
  const base = { hip: [120, G - LEG + 5] as Pt, torso: 170, leg: to(142, G, 1), leg2: to(96, G, 1) };
  return {
    view: "side", anchor: [12, G - 24],
    start: { ...base, arm: ang(148, 304) },
    end: { ...base, arm: ang(146, 150) },
  };
})();

MOVES["db-curl"] = curl({ dumbbellEnd: true });
MOVES["hammer-curl"] = curl({ dumbbellTurns: true });

// Back foot up on the bench, front foot well forward; drop the back knee toward the floor.
MOVES["bulgarian-split-squat"] = (() => {
  const legs = { leg: to(146, G, 1), leg2: to(66, G - 34, "down") };
  return {
    view: "side", dumbbell: true, bench: [46, 36, 34],
    start: { hip: [118, G - LEG + 7], torso: 174, arm: ang(0, 0), ...legs },
    end: { hip: [110, G - 37], torso: 164, arm: ang(0, 0), ...legs },
  };
})();

// Shoulder blades on the edge of the bench, dumbbell on the hips; drive up until level, shins upright.
MOVES["db-hip-thrust"] = (() => {
  const sh: Pt = [86, G - 48];
  const pose = (a: number): Pose => {
    const hip = step(sh, a, L.torso - 3);
    const feet = sh[0] + L.torso - 3 + L.thigh - 1;
    const hands = to(hip[0] - 1, hip[1] - 10, "down");
    return { hip, torso: a + 180, arm: hands, leg: to(feet, G, "up"), leg2: to(feet, G, "up") };
  };
  return { view: "side", dumbbell: true, dumbbellEnd: true, bench: [52, 38, 44], start: pose(40), mid: pose(65), end: pose(91) };
})();

// Front view, side-on to the cable: hands press from the chest straight out toward you and the body stays square.
MOVES["pallof-press"] = (() => {
  const hip: Pt = [130, G - LEG + 3];
  const y = hip[1] - (L.torso - 3);
  const base = { hip, torso: 180, leg: ang(13, -1), leg2: ang(-13, 1) };
  return {
    view: "front", anchor: [236, y + 12], handle: true, edgedArms: true,
    start: { ...base, arm: to(133, y + 14, "down"), arm2: to(127, y + 14, "down") },
    end: { ...base, reach: 0.27, arm: to(131, y + 8, "down"), arm2: to(129, y + 8, "down") },
  };
})();

// Kneeling under a high pulley, hands by the head; curl the ribs toward the hips without moving the hips.
MOVES["cable-crunch"] = (() => {
  const hip: Pt = [104, G - L.thigh - 2];
  const pose = (torso: number, curve: number): Pose => {
    const head = step(hip, torso, L.torso + L.head + 3);
    return { hip, torso, curve, arm: to(head[0] + 11, head[1] + 4, "down"), leg: ang(0, -88), leg2: ang(0, -88) };
  };
  return { view: "side", anchor: [220, 8], start: pose(168, 0), mid: pose(137, 5), end: pose(102, 9) };
})();

// --- barbell lifts and leg machines ---

const PLATE_R = 14;
const FOOT = 14;

/** Lying on the bench: the bar touches the lower chest with the elbows below it, then goes to straight arms over the shoulders. */
MOVES["barbell-bench-press"] = {
  view: "side", barbell: true, bench: FLAT_BENCH,
  start: { ...onBench(to(101, G - 62, "down")), upperReach: 0.75 },
  end: onBench(ang(180, 180)),
};

// Bar across the upper back and over the middle of the feet; sit down between the hips and stand again.
MOVES["barbell-squat"] = (() => {
  const feet = { leg: to(122, G, 1), leg2: to(118, G, 1) };
  const pose = (barX: number, hipY: number, torso: number): Pose => {
    const off = step(step([0, 0], torso, L.torso - 6), torso + 90, 8);
    const hip: Pt = [barX - off[0], hipY];
    return { hip, torso, arm: to(barX, hipY + off[1], "down"), reach: 0.7, ...feet };
  };
  return { view: "side", barbell: true, start: pose(123, STAND_Y, 174), mid: pose(125, G - 56, 154), end: pose(126, G - 35, 140) } satisfies Move;
})();

// The bar starts on the floor against the shins and travels close up the legs to the hips; arms stay straight.
MOVES["barbell-deadlift"] = (() => {
  const feet = { leg: to(122, G, 1), leg2: to(118, G, 1) };
  return {
    view: "side", barbell: true,
    start: { hip: [92, G - 49], torso: 114, arm: to(126, G + 4 - PLATE_R, -1), ...feet },
    mid: { hip: [102, G - 62], torso: 135, arm: to(129, G - 37, -1), ...feet },
    end: { hip: [123, STAND_Y], torso: 180, arm: to(128, G - 61, -1), ...feet },
  };
})();

// Hinged forward with soft knees, back flat and still; the bar goes from straight arms to the lower ribs.
MOVES["barbell-row"] = (() => {
  const base = { hip: [96, G - 64] as Pt, torso: 118, leg: to(122, G, 1), leg2: to(118, G, 1) };
  return {
    view: "side", barbell: true,
    start: { ...base, arm: to(134, G - 29, "up") },
    end: { ...base, arm: to(122, G - 66, "up") },
  };
})();

// Bar at the upper chest with the elbows just in front; press it overhead, moving the head back out of the way.
MOVES["barbell-ohp"] = (() => {
  const legs = { leg: ang(0, 0), leg2: ang(0, 0) };
  const hip: Pt = [120, STAND_Y];
  return {
    view: "side", barbell: true,
    start: { hip, torso: 182, arm: ang(26, 178), ...legs },
    mid: { hip, torso: 186, arm: ang(108, 180), ...legs },
    end: { hip, torso: 180, arm: ang(176, 180), ...legs },
  };
})();

/** Sitting in the leg press: the back pad reclined, the seat, and the rail the footplate slides on. */
const PRESS_HIP: Pt = [96, G - 28];
const PRESS_RAIL: Pt = [122, G - 6];
const PRESS_PADS: NonNullable<Move["pads"]> = [
  padAlong(PRESS_HIP, 232, -1, -2, 54),
  [PRESS_HIP[0] - 14, G - 15, PRESS_HIP[0] + 8, G - 15, 8],
  [PRESS_HIP[0] - 4, G - 13, PRESS_HIP[0] - 4, G + 3, 6],
  [62, G - 34, 62, G + 3, 6],
  [...PRESS_RAIL, PRESS_RAIL[0] + 62, PRESS_RAIL[1] - 62, 4],
  [170, G - 54, 170, G + 3, 6],
];
function press(ankle: Pt, foot: number): Pose {
  return { hip: PRESS_HIP, torso: 232, arm: to(PRESS_HIP[0] + 8, PRESS_HIP[1] - 2, "down"), leg: to(...ankle, "up"), leg2: to(...ankle, "up"), foot };
}
const pressAt = (d: number): Pt => step(PRESS_HIP, 135, d);

// Feet flat on the plate: from legs almost straight, lower until the knees are about square, and push back.
MOVES["leg-press"] = {
  view: "side", pads: PRESS_PADS, footplate: { push: 135, rail: PRESS_RAIL },
  start: press(pressAt(50), 215),
  end: press(pressAt(71), 215),
};

// Legs stay almost straight; only the ankles move, pushing the plate with the balls of the feet.
MOVES["leg-press-calf-raise"] = {
  view: "side", pads: PRESS_PADS, footplate: { push: 135, rail: PRESS_RAIL, toes: true },
  start: press(pressAt(71), 252),
  end: press(pressAt(71), 168),
};

/** Sitting upright on a leg machine, knees at the front edge of the seat. */
const SEAT_HIP: Pt = [96, G - 46];
const SEAT_PADS: NonNullable<Move["pads"]> = [
  padAlong(SEAT_HIP, 188, -1, 0, 44),
  [SEAT_HIP[0] - 12, SEAT_HIP[1] + 12, SEAT_HIP[0] + 30, SEAT_HIP[1] + 12, 8],
  [SEAT_HIP[0] + 4, SEAT_HIP[1] + 14, SEAT_HIP[0] + 4, G + 3, 7],
];
const seated = (shin: number, hands: Limb): Pose => ({ hip: SEAT_HIP, torso: 188, arm: hands, leg: ang(90, shin), leg2: ang(90, shin) });

// Shins hang, roller on top of the ankles; straighten the knees.
MOVES["leg-extension"] = (() => {
  const hands = to(SEAT_HIP[0] + 14, SEAT_HIP[1] + 4, -1);
  return { view: "side", pads: SEAT_PADS, roller: 1, start: seated(-8, hands), end: seated(86, hands) };
})();

// Legs out in front with the roller behind the ankles and a pad over the thighs; curl the heels down and back.
MOVES["leg-curl"] = (() => {
  const hands = to(SEAT_HIP[0] + 22, SEAT_HIP[1] - 13, -1);
  return { view: "side", pads: [...SEAT_PADS, [SEAT_HIP[0] + 19, SEAT_HIP[1] - 11, SEAT_HIP[0] + 33, SEAT_HIP[1] - 11, 9]], roller: -1, start: seated(78, hands), end: seated(-32, hands) };
})();

/** The footplate's two ends and middle for a pose: square to the push, just beyond the foot. */
function footplateOf(f: NonNullable<Move["footplate"]>, ankle: Pt, foot: number) {
  const toe = step(ankle, foot, FOOT);
  // across the push, up and back towards the body; calf raises hold the plate's bottom edge only
  const up = f.push + 90;
  const at = step(f.toes ? toe : step(ankle, foot, FOOT / 2), f.push, 6);
  const low = step(at, up, f.toes ? -4 : -15);
  const high = step(at, up, f.toes ? 27 : 17);
  return { toe, low, high, mid: step(low, up, dist(low, high) / 2) };
}
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Where the roller sits for a shin from knee to ankle. */
function rollerAt(knee: Pt, ankle: Pt, side: 1 | -1): Pt {
  const a = dirOf(knee, ankle);
  return step(step(knee, a, L.shin - 5), a + 90 * side, 10);
}

/** A spine curving sideways: little at the waist, more through the ribs and shoulders. s runs hip 0 to top 1. */
function bentSpine(hip: Pt, torso: number, bend: number, len: number) {
  const angle = (s: number) => torso + bend * s ** 1.3;
  return (s: number): { c: Pt; a: number } => {
    let c = hip;
    for (let i = 0; i < 12; i++) c = step(c, angle((s * (i + 0.5)) / 12), (s * len) / 12);
    return { c, a: angle(s) };
  };
}

/** Every joint position of a pose. */
function skeleton(m: Move, p: Pose, shoulderHalf = 14, hipHalf = 7) {
  const front = m.view === "front";
  const tl = L.torso * (p.torsoScale ?? 1);
  const spine = p.bend === undefined ? undefined : bentSpine(p.hip, p.torso, p.bend, tl);
  const top = spine ? spine(1).c : step(p.hip, p.torso, tl);
  const headC = p.head ?? step(top, p.torso + (p.bend ?? 0) + (p.neck ?? 0), L.head + 3);
  const shY = step(p.hip, p.torso, tl - 3);
  let sh: Pt[] = front ? [[shY[0] + shoulderHalf, shY[1]], [shY[0] - shoulderHalf, shY[1]]] : [shY, shY];
  if (spine) {
    const at = spine((tl - 3) / tl);
    // a spine curved in side view (threading the needle, cobra) keeps the shoulders on it
    const half = front ? shoulderHalf : 0;
    sh = [step(at.c, at.a - 90, half), step(at.c, at.a + 90, half)];
  }
  if (p.shift) p.shift.forEach(([dx, dy], i) => (sh[i] = [sh[i]![0] + dx, sh[i]![1] + dy]));
  const hp: Pt[] = front ? [[p.hip[0] + hipHalf, p.hip[1]], [p.hip[0] - hipHalf, p.hip[1]]] : [p.hip, p.hip];
  const ru = L.upper * (p.reach ?? 1) * (p.upperReach ?? 1);
  const rf = L.fore * (p.reach ?? 1);
  const a1 = limb(sh[0]!, p.arm, ru, rf);
  const [u2, f2] = p.lens2 ?? (front ? [ru, rf] : [L.upper, L.fore]);
  const a2 = p.arm2 ? limb(sh[1]!, p.arm2, u2, f2) : !front ? a1 : null;
  let l1 = limb(hp[0]!, p.leg, L.thigh, L.shin * (p.shinScale ?? 1));
  let l2 = p.leg2 ? limb(hp[1]!, p.leg2, L.thigh, L.shin * (m.noShoes ? p.shinScale ?? 1 : 1)) : null;
  if (p.legPts) {
    const [x, y] = p.legPts;
    hp[0] = x[0];
    hp[1] = y[0];
    l1 = { mid: x[1], end: x[2] };
    l2 = { mid: y[1], end: y[2] };
  }
  return { front, top, headC, sh, hp, a1, a2, l1, l2, spine, nape: p.nape };
}

/** A viewBox that hugs the body through the whole rep, the props, and the ground, at a steady 4:3. */
function tightBox(m: Move): string {
  const pts: Pt[] = [];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const k = skeleton(m, poseAt(m, t));
    pts.push(k.top, [k.headC[0], k.headC[1] - L.head], k.a1.mid, k.a1.end, ...k.sh, ...k.hp);
    if (!m.hideLegs) pts.push(k.l1.end);
    if (k.a2) pts.push(k.a2.end, k.a2.mid);
    if (k.l2 && !m.hideLegs) pts.push(k.l2.end);
  }
  for (const t of m.barbell || m.footplate || m.roller ? [0, 0.25, 0.5, 0.75, 1] : []) {
    const p = poseAt(m, t);
    const k = skeleton(m, p);
    if (m.barbell) pts.push([k.a1.end[0] - PLATE_R, k.a1.end[1] - PLATE_R], [k.a1.end[0] + PLATE_R, k.a1.end[1]]);
    if (m.footplate) { const f = footplateOf(m.footplate, k.l1.end, p.foot ?? 0); pts.push(f.low, f.high); }
    if (m.roller) { const r = rollerAt(k.l1.mid, k.l1.end, m.roller); pts.push([r[0] - 7, r[1] - 7], [r[0] + 7, r[1]]); }
  }
  if (m.bench) pts.push([m.bench[0], G], [m.bench[0] + m.bench[1], G]);
  if (m.mat) pts.push([m.mat[0], G], [m.mat[0] + m.mat[1], G]);
  for (const r of [m.rug, m.foam]) if (r) pts.push([r[0], r[1]], [r[0] + r[2], r[1] + r[3]]);
  if (m.wall) pts.push([m.wall[0], G - m.wall[1]], [m.wall[0] + 8, G]);
  if (m.box) pts.push([m.box[0], G], [m.box[0] + m.box[1], G]);
  for (const [x1, y1, x2, y2] of m.pads ?? []) pts.push([x1, y1], [x2, Math.min(y2, G)]);
  if (m.bar !== undefined) pts.push(m.barX !== undefined ? [m.barX, m.bar] : [100, m.bar], m.barX !== undefined ? [m.barX, m.bar] : [160, m.bar]);
  pts.push([pts[0]![0], G + 4]);
  let x0 = Math.min(...pts.map((q) => q[0])) - 12, x1 = Math.max(...pts.map((q) => q[0])) + 12;
  let y0 = Math.min(...pts.map((q) => q[1])) - 10, y1 = G + 8;
  // widen or heighten to 4:3 around the centre
  const w = x1 - x0, h = y1 - y0;
  if (w / h < 4 / 3) { const nw = (h * 4) / 3; x0 -= (nw - w) / 2; x1 = x0 + nw; }
  else { const nh = (w * 3) / 4; y0 -= nh - h; }
  return `${x0.toFixed(1)} ${y0.toFixed(1)} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}`;
}

/** A bowed torso, bending perpendicular to the hip→shoulder line (up is toward the top of the screen). */
function Spine({ from, to, curve }: { from: Pt; to: Pt; curve: number }) {
  const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2;
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len, ny = dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; } // make the normal point up the screen
  return <path class="seg" d={`M${from[0]} ${from[1]} Q${mx + nx * curve * 2} ${my + ny * curve * 2} ${to[0]} ${to[1]}`} fill="none" stroke-width={15} stroke-linecap="round" />;
}

/** The glow for one Feel: a short accent stroke along the segment, or a soft spot at the hip. */
function feelMark(f: Feel, k: ReturnType<typeof skeleton>, depth: number, i: number) {
  const leg = f.limb === 2 && k.l2 ? k.l2 : k.l1;
  const arm = f.limb === 2 && k.a2 ? k.a2 : k.a1;
  const hip = k.hp[f.limb === 2 ? 1 : 0]!;
  const sh = k.sh[f.limb === 2 ? 1 : 0]!;
  const op = (0.2 + 0.8 * depth).toFixed(2);
  const spot = (c: Pt, r: number, key: string) => <circle key={key} class="feel spot soft" cx={c[0]} cy={c[1]} r={r} opacity={op} />;
  const moved = (c: Pt): Pt => (f.off ? [c[0] + f.off[0], c[1] + f.off[1]] : c);
  if (f.at === "hip") return <circle key={`fl${i}`} class="feel spot" cx={moved(hip)[0]} cy={moved(hip)[1]} r={9} opacity={op} />;
  if (f.at === "shoulder") return spot(moved(sh), 8.5, `fl${i}`);
  if (f.at === "torso" && k.spine) {
    // along one side of the curve, inside the outline
    const [s, e] = f.span ?? [0.18, 0.82];
    const pts = [0, 1, 2, 3, 4, 5, 6].map((j) => { const at = k.spine!(lerp(s, e, j / 6)); return step(at.c, at.a - 90, (f.side ?? 0) * 11); });
    return <path key={`fl${i}`} class="feel" fill="none" d={`M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}${curveThrough(pts)}`} opacity={op} />;
  }
  if (f.at === "neck" && k.nape) {
    // down the back of a curved neck
    return <path key={`fl${i}`} class="feel nape" fill="none" d={`M${k.top[0] - 4} ${k.top[1] + 1} Q${k.top[0] - 3} ${k.nape[1] + 1} ${k.nape[0] - 2} ${k.nape[1] - 3}`} opacity={op} />;
  }
  if (f.at === "chest") {
    const c = along(k.hp[0]!, k.top, 0.66);
    const mx = (k.hp[0]![0] + k.hp[1]![0]) / 2 - k.hp[0]![0];
    return [-1, 1].map((sd) => spot([c[0] + mx + sd * 9, c[1]], 7.5, `fl${i}${sd}`));
  }
  const waist: Pt = [(k.hp[0]![0] + k.hp[1]![0]) / 2, k.hp[0]![1]];
  const [a, b]: [Pt, Pt] =
    f.at === "torso" ? [waist, k.top] : f.at === "thigh" ? [hip, leg.mid] : f.at === "shin" ? [leg.mid, leg.end] : f.at === "upper" ? [sh, arm.mid] : f.at === "fore" ? [arm.mid, arm.end]
    : [sh, step(k.headC, dirOf(k.headC, sh), L.head)]; // neck: shoulder to the edge of the head
  // shorten a little at both ends and push toward one edge
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const off = (f.side ?? 0) * (f.at === "torso" ? (k.front ? 11 : 6) : 3.5);
  const nx = (-dy / len) * off, ny = (dx / len) * off;
  const [s, e] = f.span ?? [0.18, 0.82];
  return <line key={`fl${i}`} class="feel" x1={a[0] + dx * s + nx} y1={a[1] + dy * s + ny} x2={a[0] + dx * e + nx} y2={a[1] + dy * e + ny} opacity={op} />;
}

function Body({ m, p, ghost, depth, detail }: { m: Move; p: Pose; ghost?: boolean; depth?: number; detail?: boolean }) {
  const k = skeleton(m, p);
  const { front, top, headC, sh, hp, a1, a2, l1, l2 } = k;
  // detailed figures: hands, feet and a face
  const hand = (at: Pt, key: string, cls = "hand") => (detail ? <circle key={key} class={cls} cx={at[0]} cy={at[1]} r={4.6} /> : null);
  const footSeg = (leg: { mid: Pt; end: Pt }, given: number | undefined, side: 1 | -1, key: string, cls: string) => {
    if (!detail) return null;
    const scale = key === "ft1" ? p.shinScale ?? 1 : 1;
    if (scale < 0.7) return null; // a shin pointing at the viewer hides its foot behind it
    // side view: square to the shin, toes forward; front view: a short foot turned slightly out
    const a = front ? (side > 0 ? 100 : -100) : given ?? dirOf(leg.mid, leg.end) + 90;
    return seg(leg.end, step(leg.end, a, (front ? 6 : FOOT) ), 7, key, cls);
  };
  const face = () => {
    if (!detail) return null;
    const axis = p.torso + (p.neck ?? 0);
    const up = (d: number) => step(headC, axis, d);
    if (front) {
      const c = up(1.5);
      return [-1, 1].map((sd) => {
        const e = step(c, axis + 90 * sd, 3.6);
        return <circle key={`eye${sd}`} class="eye" cx={e[0]} cy={e[1]} r={1.3} />;
      });
    }
    const facing = axis - 90;
    const eye = step(up(2.5), facing, 5);
    const nose = step(up(-0.5), facing, L.head + 0.5);
    return [<circle key="nose" class="head" cx={nose[0]} cy={nose[1]} r={2.4} />, <circle key="eye" class="eye" cx={eye[0]} cy={eye[1]} r={1.3} />];
  };
  const seg = (a: Pt, b: Pt, w: number, key: string, cls = "seg") => <line key={key} class={cls} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke-width={w} />;
  const hands: Pt[] = front && a2 ? [a1.end, a2.end] : [a1.end];
  const showFar = !front && p.arm2;
  const dbHands: Pt[] = m.dumbbellFar && a2 ? [a2.end, a1.end] : hands;
  const hideLegs = m.hideLegs;
  return (
    <g class={ghost ? "ghost" : ""}>
      {m.anchor && !ghost && hands.map((h, i) => {
        const from = i && m.anchor2 ? m.anchor2 : m.anchor!;
        return <line key={`c${i}`} class="cable" x1={from[0]} y1={from[1]} x2={h[0]} y2={h[1]} />;
      })}
      {m.bandBetweenHands && a2 && !ghost && <line class="band" x1={a1.end[0]} y1={a1.end[1]} x2={a2.end[0]} y2={a2.end[1]} />}
      {m.barbell && !ghost && <g class="bb"><circle class="plate" cx={a1.end[0]} cy={a1.end[1]} r={PLATE_R} /><circle class="rim" cx={a1.end[0]} cy={a1.end[1]} r={PLATE_R - 5} /></g>}
      {m.footplate && !ghost && (() => {
        const f = footplateOf(m.footplate, l1.end, p.foot ?? 0);
        // straight down from the plate to the rail it slides on
        const { push, rail } = m.footplate;
        const across = step([0, 0], push - 90, 1);
        const carriage = step(f.mid, push - 90, (rail[0] - f.mid[0]) * across[0] + (rail[1] - f.mid[1]) * across[1]);
        return <g class="sled"><line class="strut" x1={f.mid[0]} y1={f.mid[1]} x2={carriage[0]} y2={carriage[1]} /><line class="face" x1={f.low[0]} y1={f.low[1]} x2={f.high[0]} y2={f.high[1]} /></g>;
      })()}
      {!hideLegs && l2 && [seg(hp[1]!, l2.mid, 11, "t2", front ? "seg" : "seg far"), seg(l2.mid, l2.end, 9, "s2", front ? "seg" : "seg far"), footSeg(l2, p.foot2, -1, "ft2", front ? "seg" : "seg far")]}
      {showFar && a2 && [seg(sh[1]!, a2.mid, 8, "u2", "seg far"), seg(a2.mid, a2.end, 7, "f2", "seg far"), hand(a2.end, "h2", "hand far")]}
      {p.curve ? <Spine from={p.hip} to={top} curve={p.curve} /> : seg(p.hip, top, front ? 22 : 15, "torso")}
      {m.vest && seg(step(p.hip, p.torso, 18), step(p.hip, p.torso, 40), front ? 26 : 19, "vest", "vest")}
      <circle class="head" cx={headC[0]} cy={headC[1]} r={L.head} />
      {face()}
      {!hideLegs && seg(hp[0]!, l1.mid, 11, "t1")}
      {!hideLegs && seg(l1.mid, l1.end, 9, "s1")}
      {!hideLegs && footSeg(l1, p.foot, 1, "ft1", "seg")}
      {m.edgedArms && !ghost && a2 && [seg(sh[1]!, a2.mid, 11, "e1", "edge"), seg(a2.mid, a2.end, 10, "e2", "edge"), seg(sh[0]!, a1.mid, 11, "e3", "edge"), seg(a1.mid, a1.end, 10, "e4", "edge")]}
      {front && a2 && [seg(sh[1]!, a2.mid, 8, "u2"), seg(a2.mid, a2.end, 7, "f2"), hand(a2.end, "h2")]}
      {seg(sh[0]!, a1.mid, 8, "u1")}
      {seg(a1.mid, a1.end, 7, "f1")}
      {hand(a1.end, "h1")}
      {m.bandOverBack && !ghost && (() => {
        const back = step(p.hip, p.torso, L.torso - 22);
        return <path class="band" fill="none" d={`M${a1.end[0]} ${a1.end[1]} Q${a1.end[0] - 14} ${back[1] - 24} ${back[0]} ${back[1] - 7}`} />;
      })()}
      {p.foot !== undefined && !detail && seg(l1.end, step(l1.end, p.foot, FOOT), 7, "foot")}
      {m.roller && !ghost && (() => {
        const r = rollerAt(l1.mid, l1.end, m.roller);
        return <g class="roller"><line x1={l1.mid[0]} y1={l1.mid[1]} x2={r[0]} y2={r[1]} /><circle class="pivot" cx={l1.mid[0]} cy={l1.mid[1]} r="3" /><circle class="pad" cx={r[0]} cy={r[1]} r="7" /></g>;
      })()}
      {m.barbell && !ghost && <g class="bb"><circle class="hub" cx={a1.end[0]} cy={a1.end[1]} r="4" /></g>}
      {m.bandToFoot && !ghost && (() => {
        const toe = p.foot !== undefined ? step(l1.end, p.foot, FOOT * 0.6) : l1.end;
        return <polyline class="band strap" fill="none" points={`${a1.end[0]},${a1.end[1]} ${toe[0]},${toe[1]} ${a1.end[0] + 2},${a1.end[1] + 3}`} />;
      })()}
      {m.feel && !ghost && depth !== undefined && m.feel.map((f, i) => feelMark(f, k, depth, i))}
      {m.handle && !ghost && <circle class="grip" cx={(a1.end[0] + (a2 ?? a1).end[0]) / 2} cy={a1.end[1]} r={3 + (1 - (p.reach ?? 1)) * 8} />}
      {m.dumbbell && !ghost && dbHands.map((h, i) => m.dumbbellEnd ? (
        <g key={`d${i}`} class="db"><circle cx={h[0]} cy={h[1]} r="6.5" /><circle class="hub" cx={h[0]} cy={h[1]} r="2" /></g>
      ) : (
        <g key={`d${i}`} class="db" transform={m.dumbbellTurns ? `rotate(${-dirOf(a1.mid, a1.end)} ${h[0]} ${h[1]})` : undefined}><rect x={h[0] - 9} y={h[1] - 2.5} width="18" height="5" rx="2" /><rect x={h[0] - 11} y={h[1] - 6} width="5" height="12" rx="1.5" /><rect x={h[0] + 6} y={h[1] - 6} width="5" height="12" rx="1.5" /></g>
      ))}
    </g>
  );
}

// --- illustrated person: the same skeleton, drawn as a person with human proportions ---
//
// Each body part is an outline built along its bone: a table of how far the front and the back of the
// part sit from the bone at points along it (calf bulging behind the shin, chest in front of the ribs,
// buttocks behind the hips), joined into one smooth curve. The back half gets a soft shadow.

/** [position along the bone 0–1, distance of the front edge, distance of the back edge] */
type Profile = [number, number, number][];
const P = {
  thigh: [[0, 9.6, 9.4], [0.25, 9.8, 8.8], [0.55, 8.6, 7.6], [0.85, 6.3, 5.8], [1, 5.7, 5.5]] as Profile,
  shin: [[0, 5.4, 5.4], [0.18, 4.8, 7.4], [0.4, 4.2, 6.6], [0.7, 3.4, 4], [1, 2.9, 2.9]] as Profile,
  upper: [[0, 6.6, 6.8], [0.4, 6.5, 6.2], [0.8, 4.7, 4.6], [1, 4.1, 4.1]] as Profile,
  fore: [[0, 4.1, 4.2], [0.25, 4.9, 4.8], [0.7, 3.5, 3.4], [1, 2.7, 2.7]] as Profile,
  torsoSide: [[0, 8, 9.8], [0.12, 8, 9], [0.32, 7.6, 7.2], [0.55, 8.6, 8.4], [0.74, 11.4, 9.8], [0.9, 9.6, 9], [1, 7, 7]] as Profile,
  torsoFront: [[0, 15.5, 15.5], [0.3, 15, 15], [0.6, 17, 17], [0.85, 20.5, 20.5], [1, 18.5, 18.5]] as Profile,
};
const SHOULDER_HALF = 19; // front view: half the width across the shoulders (the plain figures use 14)
const HIP_HALF = 8;

/** The front and back distances at t, read from a profile. */
function widthAt(prof: Profile, t: number): [number, number] {
  for (let i = 1; i < prof.length; i++) {
    const [t0, f0, b0] = prof[i - 1]!, [t1, f1, b1] = prof[i]!;
    if (t <= t1 || i === prof.length - 1) {
      const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)));
      return [lerp(f0, f1, u), lerp(b0, b1, u)];
    }
  }
  return [prof[0]![1], prof[0]![2]];
}

/** A smooth curve on through the points after the first (Catmull-Rom turned into Béziers), ends held straight. */
function curveThrough(pts: Pt[]): string {
  const n = pts.length;
  const at = (i: number) => pts[Math.min(n - 1, Math.max(0, i))]!;
  let d = "";
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
/** A band between two smooth edges, joined straight across at both ends. */
function bandPath(edgeA: Pt[], edgeB: Pt[]): string {
  const rb = [...edgeB].reverse();
  const f = (q: Pt) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  return `M${f(edgeA[0]!)}${curveThrough(edgeA)} L${f(rb[0]!)}${curveThrough(rb)}Z`;
}

/**
 * One body part from a to b. `front` is the direction (an angle) the front edge faces. `from`/`to` cut out
 * a stretch of it (a sleeve, shorts over the top of the thigh); `pad` makes clothing sit a little proud.
 */
function Part({ a, b, prof, front, cls, from = 0, to = 1, pad = 0, shade = true }: { a: Pt; b: Pt; prof: Profile; front: number; cls: string; from?: number; to?: number; pad?: number; shade?: boolean }) {
  const nf = step([0, 0], front, 1);
  const N = 9;
  const fr: Pt[] = [], bk: Pt[] = [], bone: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = lerp(from, to, i / N);
    const c = along(a, b, t);
    const [wf, wb] = widthAt(prof, t);
    fr.push([c[0] + nf[0] * (wf + pad), c[1] + nf[1] * (wf + pad)]);
    bk.push([c[0] - nf[0] * (wb + pad), c[1] - nf[1] * (wb + pad)]);
    bone.push([c[0] - nf[0] * (wb + pad) * 0.15, c[1] - nf[1] * (wb + pad) * 0.15]);
  }
  return (
    <g class={cls}>
      <path d={bandPath(fr, bk)} />
      {shade && <path class="shade" d={bandPath(bone, bk)} />}
    </g>
  );
}
/** The torso's Part, built along a curved spine. */
function BentPart({ spine, prof, cls, from = 0, to = 1, pad = 0, shade = true }: { spine: NonNullable<ReturnType<typeof skeleton>["spine"]>; prof: Profile; cls: string; from?: number; to?: number; pad?: number; shade?: boolean }) {
  const fr: Pt[] = [], bk: Pt[] = [], bone: Pt[] = [];
  for (let i = 0; i <= 9; i++) {
    const s = lerp(from, to, i / 9);
    const { c, a } = spine(s);
    const [wf, wb] = widthAt(prof, s);
    fr.push(step(c, a - 90, wf + pad));
    bk.push(step(c, a + 90, wb + pad));
    bone.push(step(c, a + 90, (wb + pad) * 0.15));
  }
  return (
    <g class={cls}>
      <path d={bandPath(fr, bk)} />
      {shade && <path class="shade" d={bandPath(bone, bk)} />}
    </g>
  );
}

/** A shoe's sole, or a bare foot, seen from above behind or below the ankle. */
function FlatFoot({ at, turn, bare }: { at: Pt; turn: number; bare?: boolean }) {
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${turn.toFixed(1)})`}>
      {bare ? (
        <g class="skin"><path d="M-3.4 -6 C-3 -8 3 -8 3.4 -6 C4 -1 5 3 4.4 6 C3.6 9 -3.6 9 -4.4 6 C-5 3 -4 -1 -3.4 -6 Z" /></g>
      ) : (
        <g class="shoe"><ellipse class="upper" rx={5.4} ry={10} /><ellipse class="sole" rx={3.8} ry={8.2} /></g>
      )}
    </g>
  );
}

const along = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const Dot = ({ c, r, cls }: { c: Pt; r: number; cls: string }) => <circle class={cls} cx={c[0].toFixed(1)} cy={c[1].toFixed(1)} r={r} />;

/** The head in its own frame: up is -y, the face looks toward +x. A profile from the side, a face from the front. */
function Head({ c, axis, front, turn = 0, back }: { c: Pt; axis: number; front: boolean; turn?: number; back?: boolean }) {
  return (
    <g transform={`translate(${c[0].toFixed(1)} ${c[1].toFixed(1)}) rotate(${(180 - axis).toFixed(1)})`}>
      {back ? (
        <>
          <ellipse class="skin" cx={-9.4} cy={1.2} rx={2} ry={3} />
          <ellipse class="skin" cx={9.4} cy={1.2} rx={2} ry={3} />
          <ellipse class="skin" cx={0} cy={0} rx={9.6} ry={11.4} />
          <path class="hair" d="M0 -13.4 C6.4 -13.4 10.8 -10 9.8 -1.4 C9.4 4 6 7.6 0 7.6 C-6 7.6 -9.4 4 -9.8 -1.4 C-10.8 -10 -6.4 -13.4 0 -13.4 Z" />
        </>
      ) : front ? (
        <>
          <ellipse class="skin" cx={-9.4} cy={1.2} rx={2} ry={3} />
          <ellipse class="skin" cx={9.4} cy={1.2} rx={2} ry={3} />
          <path class="skin" d="M0 -11.4 C6.8 -11.4 9.8 -6.6 9.6 0 C9.5 5 8.2 8.4 5.2 10.4 C3 11.6 -3 11.6 -5.2 10.4 C-8.2 8.4 -9.5 5 -9.6 0 C-9.8 -6.6 -6.8 -11.4 0 -11.4 Z" />
          <path class="hair" d="M-9.8 -1.4 C-10.8 -10 -6.4 -13.4 0 -13.4 C6.4 -13.4 10.8 -10 9.8 -1.4 C9.2 -5.6 7.2 -7.8 3.6 -8.2 C0.6 -7.6 -3.4 -7.8 -6.6 -8.2 C-8.4 -6.8 -9.4 -4.4 -9.8 -1.4 Z" />
          <g transform={`translate(${(turn * 3.2).toFixed(1)} ${(Math.abs(turn) * 2).toFixed(1)})`}>
          <path class="brow thick" d="M-5.8 -2.8 L-1.8 -3 M1.8 -3 L5.8 -2.8" />
          <circle class="eye" cx={-3.6} cy={0.6} r={1.15} />
          <circle class="eye" cx={3.6} cy={0.6} r={1.15} />
          <path class="nose" d="M0 1.6 L-0.9 4.6 L0.6 4.9" />
          <path class="mouth" d="M-2.2 7.2 Q0 8.4 2.2 7.2" />
          </g>
        </>
      ) : (
        <>
          <path class="skin" d="M-6.4 5 C-5.6 10.4 1.6 12.2 6.6 11 C9.2 10.4 9.8 8.4 9.6 5.8 L10.8 5.2 C11.2 4.6 10.4 3.4 10 2.6 L11.8 0.6 C10.8 -0.8 10.4 -2.4 10.4 -4 C10 -9 6 -12 0 -12 C-6.4 -12 -10.6 -7.6 -10.4 -1.6 C-10.2 1.6 -8.6 3.8 -6 5 Z" />
          <path class="hair" d="M9 -8.2 C4.6 -13.6 -6.6 -14.2 -10.6 -7.4 C-11.8 -4.8 -11.6 -1.2 -10.4 1.8 L-8.2 1.4 C-8.6 -1.8 -7.4 -4.2 -4.6 -4.8 C-1.4 -7 4 -7 9 -8.2 Z" />
          <ellipse class="ear" cx={-2.6} cy={0.8} rx={2} ry={3} />
          <path class="brow thick" d="M4.2 -3.8 L8.6 -3.4" />
          <circle class="eye" cx={6.4} cy={-1.2} r={1.15} />
          <path class="mouth" d="M9.4 6.8 Q8.4 7.4 7.2 7" />
        </>
      )}
    </g>
  );
}

/** A trainer from the ankle along the foot, sole on the side away from the shin. */
function Shoe({ ankle, dir, front, out }: { ankle: Pt; dir: number; front: boolean; out: 1 | -1 }) {
  if (front) {
    const c: Pt = [ankle[0] + out * 2, ankle[1] + 2.4];
    return (
      <g class="shoe">
        <ellipse class="sock" cx={ankle[0]} cy={ankle[1] - 1.5} rx={3.6} ry={2.4} />
        <path class="upper" d={`M${c[0] - 6} ${c[1] + 2} C${c[0] - 6} ${c[1] - 4} ${c[0] + 6} ${c[1] - 4} ${c[0] + 6} ${c[1] + 2} Z`} />
        <rect class="sole" x={c[0] - 6.4} y={c[1] + 1.4} width={12.8} height={2.6} rx={1.3} />
      </g>
    );
  }
  const heel = step(ankle, dir + 180, 4), toe = step(ankle, dir, 13);
  const prof: Profile = [[0, 4, 3], [0.25, 4.6, 3], [0.6, 3.4, 3], [1, 2, 2.4]];
  const top = dir + 90;
  const nb = step([0, 0], top, -1);
  return (
    <g class="shoe">
      <Dot c={step(ankle, top, 1)} r={3.4} cls="sock" />
      <Part a={heel} b={toe} prof={prof} front={top} cls="upper" shade={false} />
      <Part a={[heel[0] + nb[0] * 2.6, heel[1] + nb[1] * 2.6]} b={[toe[0] + nb[0] * 2.2, toe[1] + nb[1] * 2.2]} prof={[[0, 1.2, 1.2], [1, 1.1, 1.1]]} front={top} cls="sole" shade={false} />
    </g>
  );
}

function PersonBody({ m, p, depth, ghost }: { m: Move; p: Pose; depth?: number; ghost?: boolean }) {
  const k = skeleton(m, p, SHOULDER_HALF, HIP_HALF);
  const { front, top, headC, sh, hp, a1, a2, l1, l2, spine, nape } = k;
  const axis = p.face ?? p.torso + (p.bend ?? 0) + (p.neck ?? 0);
  const faceOn = front || !!m.faceOn;
  const tl = L.torso * (p.torsoScale ?? 1);
  const lean = p.torso + (p.bend ?? 0);
  const neckBase = spine ? spine((tl - 2) / tl).c : step(p.hip, p.torso, tl - 2);
  // which way the front of each part faces: legs and arms forward of the bone, the torso toward the face
  const limbFront = (from: Pt, to: Pt, out: 1 | -1) => (front ? dirOf(from, to) + 90 * out : dirOf(from, to) + 90);

  const leg = (h: Pt, l: { mid: Pt; end: Pt }, given: number | undefined, out: 1 | -1, scale: number, key: string) => {
    const dir = given ?? dirOf(l.mid, l.end) + 90;
    const ft = limbFront(h, l.mid, out), fs = limbFront(l.mid, l.end, out);
    return (
      <g key={key}>
        <Part a={l.mid} b={l.end} prof={P.shin} front={fs} cls="skin" />
        <Dot c={l.mid} r={5.4} cls="skin" />
        <Part a={h} b={l.mid} prof={P.thigh} front={ft} cls="skin" />
        <Part a={h} b={l.mid} prof={P.thigh} front={ft} cls="shorts" to={0.5} pad={0.8} />
        {!m.noShoes && (front || scale >= 0.7) && <Shoe ankle={l.end} dir={dir} front={front} out={out} />}
      </g>
    );
  };
  const arm = (s0: Pt, a: { mid: Pt; end: Pt }, out: 1 | -1, key: string, wrist?: number, only?: "upper" | "lower" | "hand") => {
    const upperToo = !only || only === "upper";
    const fd = dirOf(a.mid, a.end) + (wrist ?? 0);
    const handC = step(a.end, fd, 3);
    const thumb = step(step(a.end, fd, 1.6), fd + 90, 2.8);
    const fingers = wrist === undefined ? null : step(a.end, fd, 7);
    return (
      <g key={key}>
        {(!only || only === "lower") && <Part a={a.mid} b={a.end} prof={P.fore} front={limbFront(a.mid, a.end, out)} cls="skin" />}
        {only !== "hand" && <Dot c={a.mid} r={3.9} cls="skin" />}
        {upperToo && <Part a={s0} b={a.mid} prof={P.upper} front={limbFront(s0, a.mid, out)} cls="skin" />}
        {only !== "upper" && (<>
        <ellipse class="skin" cx={thumb[0]} cy={thumb[1]} rx={1.4} ry={2.6} transform={`rotate(${(160 - fd).toFixed(1)} ${thumb[0].toFixed(1)} ${thumb[1].toFixed(1)})`} />
        <ellipse class="skin" cx={handC[0]} cy={handC[1]} rx={3.3} ry={4.6} transform={`rotate(${(180 - fd).toFixed(1)} ${handC[0].toFixed(1)} ${handC[1].toFixed(1)})`} />
        {fingers && <ellipse class="skin" cx={fingers[0]} cy={fingers[1]} rx={2} ry={4.4} transform={`rotate(${(180 - fd).toFixed(1)} ${fingers[0].toFixed(1)} ${fingers[1].toFixed(1)})`} />}
        </>)}
        {upperToo && <Dot c={step(s0, dirOf(s0, a.mid), 1.5)} r={6.8} cls="skin" />}
      </g>
    );
  };
  const tFront = lean - 90;
  const prof = faceOn ? P.torsoFront : P.torsoSide;
  const chin = step(headC, axis + 180, 4);
  const neckPart = (a: Pt, b: Pt, front: number) => <Part a={a} b={b} prof={[[0, 4.4, 4.6], [1, 3.6, 3.8]]} front={front} cls="skin" />;
  const torso = (
    <g key="torso">
      {nape ? (
        <>
          {neckPart(neckBase, nape, dirOf(neckBase, nape) - 90)}
          <Dot c={nape} r={4.2} cls="skin" />
          {neckPart(nape, chin, dirOf(nape, chin) - 90)}
        </>
      ) : neckPart(neckBase, chin, tFront)}
      {spine ? (
        <>
          <BentPart spine={spine} prof={prof} cls="shirt" from={0.1} />
          <BentPart spine={spine} prof={prof} cls="shorts" to={0.2} pad={0.6} />
        </>
      ) : (
        <>
          <Part a={p.hip} b={top} prof={prof} front={tFront} cls="shirt" from={0.1} />
          <Part a={p.hip} b={top} prof={prof} front={tFront} cls="shorts" to={0.2} pad={0.6} />
        </>
      )}
      {front && !m.back && <path class="collar" transform={spine ? `rotate(${(180 - lean).toFixed(1)} ${neckBase[0].toFixed(1)} ${neckBase[1].toFixed(1)})` : undefined} d={`M${(neckBase[0] - 4.6).toFixed(1)} ${(neckBase[1] - 0.6).toFixed(1)} Q${neckBase[0].toFixed(1)} ${(neckBase[1] + 7).toFixed(1)} ${(neckBase[0] + 4.6).toFixed(1)} ${(neckBase[1] - 0.6).toFixed(1)}`} />}
    </g>
  );
  const head = <Head key="head" c={headC} axis={axis} front={faceOn || (!!m.threadArm && (p.turn ?? 0) > 0.5)} turn={m.threadArm ? 0 : p.turn} back={m.back} />;
  const hideLegs = m.hideLegs;
  // threading the needle: the planted arm crosses the chest and head, so it gets a soft edge
  const near = m.threadArm
    ? <g key="a1" class="lifted">{arm(sh[0]!, a1, 1, "a1", p.wrist)}</g>
    : arm(sh[0]!, a1, 1, "a1", p.wrist);
  // a helping arm that reaches across the body: on top, but in the far shade so the two arms stay apart
  const helper = () => m.farFront && a2 && (
    <g key="helper" class="lifted"><g class="far">{arm(sh[1]!, a2, front ? -1 : 1, "a2", p.grip2 === undefined ? undefined : p.grip2 - dirOf(a2.mid, a2.end))}</g></g>
  );
  const glow = m.feel && !ghost && depth !== undefined && m.feel.map((f, i) => feelMark(f, k, depth, i));

  /** A leg given by its joints: thigh, then whatever of the shin and foot can be seen. */
  const jointLeg = (h: Pt, l: { mid: Pt; end: Pt }, out: 1 | -1, key: string) => (
    <g key={key}>
      <Part a={h} b={l.mid} prof={P.thigh} front={dirOf(h, l.mid) + 90 * out} cls="skin" />
      <Part a={h} b={l.mid} prof={P.thigh} front={dirOf(h, l.mid) + 90 * out} cls="shorts" to={0.65} pad={0.8} />
      <Dot c={l.mid} r={m.legsAbove ? 7 : 6} cls="skin" />
      {dist(l.mid, l.end) > 1 && (
        <>
          <Part a={l.mid} b={l.end} prof={P.shin} front={dirOf(l.mid, l.end) + 90 * out} cls="skin" />
          <FlatFoot at={step(l.end, dirOf(l.mid, l.end), 5)} turn={-dirOf(l.mid, l.end)} bare />
        </>
      )}
    </g>
  );

  // child's pose from above: soles behind the hips, knees showing either side of the waist
  const tucked = () => [
    ...[-1, 1].map((sd) => <FlatFoot key={`sole${sd}`} at={[p.hip[0] + sd * 7, p.hip[1] + 15]} turn={-sd * 12} />),
    ...[-1, 1].map((sd) => jointLeg([p.hip[0] + sd * 8, p.hip[1]], { mid: [p.hip[0] + sd * 21, p.hip[1] - 23], end: [p.hip[0] + sd * 21, p.hip[1] - 23] }, sd as 1 | -1, `knee${sd}`)),
    torso,
    <g key="seat" class="shorts">{[-1, 1].map((sd) => <ellipse key={sd} cx={p.hip[0] + sd * 7} cy={p.hip[1]} rx={9.5} ry={10} />)}</g>,
    <path key="cleft" class="seam" d={`M${p.hip[0]} ${p.hip[1] - 5} L${p.hip[0]} ${p.hip[1] + 8}`} />,
    head,
    near,
    a2 && arm(sh[1]!, a2, -1, "a2"),
  ];

  // the far arm threading under the chest: behind the torso but in front of the legs, still in the far
  // shade so left and right stay apart; once it has set off, its palm turns up
  const thread = () => {
    if (!m.threadArm || !a2) return null;
    const turned = (p.turn ?? 0) > 0.15;
    // the fingers lie along the floor however steeply the arm comes down to it
    const along = dirOf(a2.mid, a2.end), flat = -76;
    const palm = step(a2.end, flat, 4);
    return (
      <g key="thread" class="lifted">
        <g class="far">
          {arm(sh[1]!, a2, 1, "a2", turned ? flat - along : p.wrist)}
          {turned && <ellipse class="palm" cx={palm[0]} cy={palm[1]} rx={1.9} ry={3.6} transform={`rotate(${180 - flat} ${palm.join(" ")})`} />}
        </g>
      </g>
    );
  };
  // the figure four from above. Underneath: the far hand, the helping hand and the lower leg. The near arm
  // reaches through the gap of the "4", over its thigh and under its shin; fingers show round both sides.
  const crossed = () => {
    if (!l2 || !a2) return null;
    const grip = Math.max(0, (depth ?? 0) * 4 - 3).toFixed(2);
    const fingers = ([[a1, 1], [a2, -1]] as const).map(([a, sd]) => {
      const c = along(hp[1]!, l2.mid, (a.end[1] - hp[1]![1]) / (l2.mid[1] - hp[1]![1] || 1));
      return [-3, 0, 3].map((dy) => <ellipse key={`${sd}${dy}`} cx={c[0] + sd * 7} cy={a.end[1] + dy} rx={3} ry={1.35} />);
    });
    return [
      torso,
      head,
      arm(sh[1]!, a2, -1, "a2"),
      arm(sh[0]!, a1, 1, "a1h", undefined, "hand"),
      <g key="under" class="far">{jointLeg(hp[1]!, l2, -1, "l2")}</g>,
      <g key="top-thigh" class="lifted">{jointLeg(hp[0]!, { mid: l1.mid, end: l1.mid }, 1, "l1")}</g>,
      arm(sh[0]!, a1, 1, "a1u", undefined, "upper"),
      arm(sh[0]!, a1, 1, "a1l", undefined, "lower"),
      <g key="fingers" class="skin lifted" opacity={grip}>{fingers}</g>,
      <g key="top-shin" class="lifted">
        <Part a={l1.mid} b={l1.end} prof={P.shin} front={dirOf(l1.mid, l1.end) + 90} cls="skin" />
        <Dot c={l1.mid} r={6} cls="skin" />
        <g transform={`translate(${step(l1.end, -145, 7).join(" ")}) scale(1.2)`}><FlatFoot at={[0, 0]} turn={145} bare /></g>
      </g>,
    ];
  };
  const parts = m.crossedAbove
    ? crossed()
    : m.tucked
    ? tucked()
    : m.legsAbove
    ? [torso, head, near, a2 && arm(sh[1]!, a2, -1, "a2"), l2 && <g key="under" style={m.shadeUnder ? { filter: `brightness(${(1 - 0.34 * (depth ?? 0)).toFixed(2)})` } : undefined}>{jointLeg(hp[1]!, l2, -1, "l2")}</g>, <g key="top-leg" class={m.shadeUnder ? "lifted" : undefined}>{jointLeg(hp[0]!, l1, 1, "l1")}</g>]
    : front
    ? [
        !hideLegs && l2 && leg(hp[1]!, l2, undefined, -1, 1, "l2"),
        !hideLegs && leg(hp[0]!, l1, undefined, 1, 1, "l1"),
        m.under1 && near,
        torso,
        head,
        !m.under1 && near,
        m.farFront ? helper() : a2 && arm(sh[1]!, a2, -1, "a2"),
      ]
    : [
        !hideLegs && l2 && <g key="far-l" class="far">{leg(hp[1]!, l2, p.foot2, -1, 1, "l2")}</g>,
        p.arm2 && a2 && !m.over2 && !m.threadArm && !m.farFront && <g key="far-a" class="far">{arm(sh[1]!, a2, 1, "a2", p.grip2 === undefined ? undefined : p.grip2 - dirOf(a2.mid, a2.end))}</g>,
        m.under1 && near,
        m.threadArm && !hideLegs && leg(hp[0]!, l1, p.foot, 1, p.shinScale ?? 1, "l1"),
        thread(),
        torso,
        m.seat && <Dot key="seat" c={along(p.hip, top, 0.04)} r={10} cls="shorts" />,
        m.handsBehindHead && <g key="behind" class="behind">{near}</g>,
        m.threadArm && glow,
        head,
        !m.threadArm && !hideLegs && leg(hp[0]!, l1, p.foot, 1, p.shinScale ?? 1, "l1"),
        !m.under1 && !m.handsBehindHead && !m.gripsNear && near,
        m.handsBehindHead && arm(sh[0]!, a1, 1, "a1u", undefined, "upper"),
        m.handsBehindHead && arm(sh[0]!, a1, 1, "a1h", p.wrist, "hand"),
        p.arm2 && a2 && m.over2 && !m.gripsNear && <g key="over-a" class="over">{arm(sh[1]!, a2, 1, "a2")}</g>,
        // the top hand holds the near wrist: its upper arm lies behind the near forearm, the hand in front
        m.gripsNear && a2 && <g key="grip-u" class="over">{arm(sh[1]!, a2, 1, "a2u", undefined, "upper")}</g>,
        m.gripsNear && near,
        m.gripsNear && a2 && <g key="grip-l" class="over">{arm(sh[1]!, a2, 1, "a2l", undefined, "lower")}</g>,
        helper(),
        m.farHandFront && a2 && <g key="far-hand" class="far">{arm(sh[1]!, a2, 1, "a2h", p.grip2 === undefined ? undefined : p.grip2 - dirOf(a2.mid, a2.end), "hand")}</g>,
        m.openPalm && <ellipse key="palm" class="palm" cx={along(a1.mid, a1.end, 1.2)[0]} cy={along(a1.mid, a1.end, 1.2)[1]} rx={1.9} ry={3.6} opacity={(depth ?? 0).toFixed(2)} transform={`rotate(${(180 - dirOf(a1.mid, a1.end)).toFixed(1)} ${along(a1.mid, a1.end, 1.2).join(" ")})`} />,
      ];
  return (
    <g class={`person ${ghost ? "ghost" : ""}`}>
      {parts}
      {m.bandToFoot && !ghost && (() => {
        const toe = step(l1.end, p.foot ?? 0, 8);
        return <polyline class="band strap" fill="none" points={`${a1.end[0]},${a1.end[1]} ${toe[0]},${toe[1]} ${a1.end[0] + 2},${a1.end[1] + 3}`} />;
      })()}
      {!m.threadArm && glow}
    </g>
  );
}

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Scene({ m, children }: { m: Move; children: preact.ComponentChildren }) {
  return (
    <>
      {!m.rug && <line class="ground" x1="-200" x2="460" y1={G + 4} y2={G + 4} />}
      {m.rug && <rect class="mat" x={m.rug[0]} y={m.rug[1]} width={m.rug[2]} height={m.rug[3]} rx="12" />}
      {m.foam && <rect class="prop pad" x={m.foam[0]} y={m.foam[1]} width={m.foam[2]} height={m.foam[3]} rx={m.foam[2] / 2} />}
      {[m.anchor, m.anchor2].map((a, i) => a && <rect key={`w${i}`} class="tower" x={a[0] > 130 ? 240 : 6} y="2" width="14" height={G + 2} rx="3" />)}
      {[m.anchor, m.anchor2].map((a, i) => a && <circle key={`p${i}`} class="pulley" cx={a[0]} cy={a[1]} r="4" />)}
      {m.wall && <rect class="prop" x={m.wall[0]} y={G + 4 - m.wall[1]} width="8" height={m.wall[1]} rx="2" />}
      {m.mat && <rect class="mat" x={m.mat[0]} y={G} width={m.mat[1]} height="5" rx="2.5" />}
      {m.bench && <rect class="prop" x={m.bench[0]} y={G + 4 - m.bench[2]} width={m.bench[1]} height={m.bench[2]} rx="4" />}
      {m.box && <rect class="prop" x={m.box[0]} y={G + 4 - m.box[2]} width={m.box[1]} height={m.box[2]} rx="4" />}
      {m.pads?.map(([x1, y1, x2, y2, w], i) => (
        <rect key={`a${i}`} class="prop pad" x={x1} y={y1 - w / 2} width={Math.hypot(x2 - x1, y2 - y1)} height={w} rx="3" transform={`rotate(${deg(Math.atan2(y2 - y1, x2 - x1))} ${x1} ${y1})`} />
      ))}
      {m.bar !== undefined && m.barX === undefined && <line class="barx" x1="70" x2="190" y1={m.bar} y2={m.bar} />}
      {children}
      {m.bar !== undefined && m.barX !== undefined && <circle class="barring" cx={m.barX} cy={m.bar} r="7" />}
    </>
  );
}

MOVES["vest-walking-lunge"] = { ...MOVES["walking-lunge"]!, vest: true };

/** Which figure to show for a warm-up item, matched on its wording so edited checklists still find one. */
export function warmupMove(item: string): string | null {
  const t = item.toLowerCase();
  const map: [RegExp, string][] = [
    [/pull[- ]?apart/, "band-pull-apart"],
    [/dislocate|pass[- ]?through/, "band-dislocate"],
    [/cat[- ]?cow/, "cat-cow"],
    [/face pull/, "face-pull"],
    [/squat/, "bw-squat"],
    [/hinge|good ?morning/, "hip-hinge"],
    [/lunge/, "walking-lunge"],
    [/bridge|hip thrust/, "glute-bridge"],
    [/arm circle/, "arm-circles"],
    [/scap/, "scap-push-up"],
    [/push[- ]?up/, "vest-push-up"],
    [/press/, "cable-chest-press"],
    [/row/, "cable-row"],
  ];
  return map.find(([re]) => re.test(t))?.[1] ?? null;
}

/** One frame of a move at t (0 = start, 1 = end). Used for checking poses. */
export function MoveFrame({ id, t }: { id: string; t: number }) {
  const m = MOVES[id];
  if (!m) return null;
  return (
    <svg class="move" viewBox="0 0 260 196">
      <Scene m={m}><Body m={m} p={poseAt(m, t)} /></Scene>
    </svg>
  );
}

/** The rep clock shared by every animated figure: t runs 0 → 1 → 0 on a 3.2 s loop; `still` means reduced motion. */
export function useRepPhase(key: string, enabled = true): { t: number; still: boolean } {
  const [t, setT] = useState(0);
  const raf = useRef(0);
  const still = reduceMotion();
  useEffect(() => {
    if (!enabled || still) return;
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
  }, [key, enabled, still]);
  return { t, still };
}

/** Animated start → end of one rep; with reduced motion, the start pose is ghosted behind the end pose. */
export function MoveFigure({ id, compact }: { id: string; compact?: boolean }) {
  const m = MOVES[id];
  const { t, still } = useRepPhase(id, !!m);
  if (!m) return null;
  const p = still ? m.end : poseAt(m, t);
  return (
    <svg class={`move ${compact ? "compact" : ""}`} viewBox={compact ? tightBox(m) : "0 0 260 196"} role="img" aria-label="How the movement looks, start to finish">
      <Scene m={m}>
        {still && <Body m={m} p={m.start} ghost />}
        <Body m={m} p={p} />
      </Scene>
    </svg>
  );
}

// --- stretches: ease into the position, hold, ease out ---

/** Lying on the back, head to the left: a band round the near foot raises the straight leg toward vertical. */
function lyingHamstring(): Move {
  const hip: Pt = [150, G - 9];
  const shoulder = shoulderOf(hip, 270);
  const pose = (a: number): Pose => {
    const foot = step(hip, a, LEG);
    const hand = step(shoulder, dirOf(shoulder, foot), 46);
    return { hip, torso: 270, arm: to(hand[0], hand[1], "up"), leg: ang(a, a), leg2: ang(90, 90), foot: a + 90 };
  };
  return { view: "side", bandToFoot: true, mat: [62, 176], feel: [{ at: "thigh", side: 1 }], start: pose(118), end: pose(172) };
}

/** Front shin folded under the body, back leg long behind; from upright on the hands down onto the forearms. */
function pigeon(): Move {
  const front = ang(75, -96);
  const back = ang(-68, -90);
  return {
    view: "side",
    mat: [30, 176],
    feel: [{ at: "hip" }],
    start: { hip: [118, G - 14], torso: 172, arm: to(130, G - 2, 1), leg: front, leg2: back, shinScale: 0.5, foot2: -90 },
    end: { hip: [116, G - 12], torso: 112, arm: ang(4, 90), leg: front, leg2: back, shinScale: 0.5, foot2: -90 },
  };
}

/** Standing tall, the hand rests on the head while the ear tilts toward that shoulder; the other arm reaches down. */
function sideNeck(): Move {
  const hip: Pt = [130, STAND_Y];
  const top = step(hip, 180, L.torso);
  const pose = (neck: number, reach: number): Pose => {
    const head = step(top, 180 + neck, L.head + 3);
    return { hip, torso: 180, neck, arm: ang(reach, reach - 2), arm2: to(head[0] + 4, head[1] - 9, -1), leg: ang(5, 0), leg2: ang(-5, 0) };
  };
  return { view: "front", feel: [{ at: "neck" }], start: pose(0, 4), end: pose(40, 14) };
}

/** Both legs straight under a standing body, side view. */
const STAND_LEGS = { leg: ang(0, 0), leg2: ang(-3, -1) };
/** A spot a little further along from a shoulder, for hands placed relative to the body. */
const off = (p: Pt, dx: number, dy: number): Pt => [p[0] + dx, p[1] + dy];
/** Both knees on the floor in side view, hips at `hip`: shins flat behind, toes back. */
const KNEEL = { foot: -90, foot2: -90 };

// --- neck ---

/**
 * Sitting tall, hands clasped behind the head. The head nods about the top of the neck: the chin comes down
 * to the chest, the back of the head rises and the back of the neck lengthens. Elbows point forward.
 */
function chinToChest(): Move {
  const hip: Pt = [116, G - 40];
  const top = step(hip, 180, L.torso);
  const sh = off(shoulderOf(hip, 180), 0, 5);
  const pose = (flex: number, neck: number, elbow: Pt, hand: Pt, wrist: number): Pose => {
    const nape = step(top, 180 - neck, 8);
    // the skull's centre sits above and a little ahead of the joint it nods on
    const head = step(step(nape, 180 - flex, 9), 90 - flex, 2);
    const e = off(top, elbow[0], elbow[1]);
    const h = off(top, hand[0], hand[1]);
    const fore = dist(e, h) / L.fore;
    return {
      hip, torso: 180, nape, head, face: 180 - flex, shift: [[0, 5], [0, 5]], wrist,
      reach: fore, upperReach: dist(sh, e) / (L.upper * fore), arm: ang(dirOf(sh, e), dirOf(e, h)), leg: to(154, G, 1), leg2: to(148, G, 1),
    };
  };
  return { view: "side", box: [92, 36, 31], seat: true, handsBehindHead: true, feel: [{ at: "neck" }], start: pose(-3, 0, [15, -3], [-6, -15], -68), end: pose(48, 24, [19, 5], [4, -17], -88) };
}

/** Turn the face toward one armpit and look down, that hand drawing the back of the head along. */
function lookDownNeck(): Move {
  const hip: Pt = [130, STAND_Y];
  const top = step(hip, 180, L.torso);
  const pose = (neck: number, turn: number, drop: number): Pose => {
    const head = off(step(top, 180 + neck, L.head + 3), 0, drop);
    return { hip, torso: 180, neck, head, turn, arm: to(head[0] + 3, head[1] - 9, 1), arm2: ang(-9, -5), leg: ang(5, 0), leg2: ang(-5, 0) };
  };
  return { view: "front", feel: [{ at: "neck", limb: 2 }], start: pose(0, 0, 0), end: pose(-30, 1, 3) };
}

// --- shoulders ---

/** One straight arm across the chest, the other forearm hooked above its elbow drawing it closer. */
function crossBody(): Move {
  const hip: Pt = [130, STAND_Y];
  const y = hip[1] - (L.torso - 3);
  const base = { hip, torso: 180, leg: ang(5, 0), leg2: ang(-5, 0) };
  return {
    view: "front", edgedArms: true, farFront: true, feel: [{ at: "shoulder" }],
    start: { ...base, arm: ang(-35, -68), arm2: ang(6, 112) },
    end: { ...base, reach: 0.95, arm: ang(-91, -92), arm2: ang(20, 157) },
  };
}

/**
 * Lying on the bottom shoulder, facing us. The bottom upper arm points out at us (so it looks short), the
 * elbow square; the top hand takes that wrist and presses the forearm down toward the feet.
 */
function sleeper(): Move {
  const hip: Pt = [142, G - 17];
  const sh = shoulderOf(hip, 270);
  const low = off(sh, 0, 6), high = off(sh, 2, -12);
  const elbow: Pt = [sh[0] + 16, G - 9];
  const pose = (a: number, topElbow: Pt): Pose => {
    const wrist = step(elbow, a, L.fore);
    const grip = off(wrist, -1, -2);
    return {
      hip, torso: 270, upperReach: dist(low, elbow) / L.upper, shift: [[0, 6], [2, -12]], head: [sh[0] - 17, G - 13], face: 262,
      arm: ang(dirOf(low, elbow), a), arm2: ang(dirOf(high, topElbow), dirOf(topElbow, grip)), lens2: [dist(high, topElbow), dist(topElbow, grip)],
      leg: ang(80, 96), leg2: ang(72, 102), foot: 40, foot2: 40,
    };
  };
  return { view: "side", faceOn: true, gripsNear: true, mat: [46, 180], feel: [{ at: "shoulder", off: [-2, -1] }], start: pose(180, off(sh, 25, -29)), end: pose(124, off(sh, 28, -29)) };
}

/**
 * From the side, on hands and knees: the hips stay over the knees while the far arm slides out from under
 * the chest toward the knees, until the shoulders and the side of the head rest down. The near hand stays
 * planted and its arm stays nearly straight, so it looks shorter as the shoulder comes down to it.
 */
function threadNeedle(): Move {
  const hip: Pt = [100, G - 42];
  const base = { hip, leg: ang(0, -90), leg2: ang(5, -90), ...KNEEL };
  // the far shoulder drops to the underside of the chest, where the threading arm comes out
  const under = (x: number, y: number): [Pt, Pt] => [[0, 0], [x, y]];
  return {
    view: "side", threadArm: true, seat: true, mat: [46, 136], feel: [{ at: "torso", side: -0.45, span: [0.58, 0.82] }],
    start: { ...base, torso: 93, bend: 0, head: [158, G - 40], face: 93, turn: 0, wrist: 90, shift: under(0, 0), reach: 0.66, arm: to(143, G - 3, -1), lens2: [18.5, 18.5], arm2: to(139, G - 3, -1) },
    mid: { ...base, torso: 80, bend: -10, head: [158, G - 23], face: 87, turn: 0.4, wrist: 80, shift: under(-3, 7), reach: 0.55, arm: to(142, G - 3, -1), lens2: [17.5, 17.5], arm2: to(110, G - 3, -1) },
    end: { ...base, torso: 66, bend: -18, head: [158, G - 8], face: 93, turn: 1, wrist: 68, shift: [[-2, -4], [-6, 7]], reach: 0.4, arm: to(141, G - 2, -1), lens2: [21, 21], arm2: to(87, G, -1) },
  };
}

/** Hands clasped behind the back: shoulders draw back and the straight arms lift a little, standing tall. */
function handClasp(): Move {
  const pose = (a: number, torso: number, back: number): Pose => ({
    hip: [124, STAND_Y], torso, shift: [[-back, -back / 3], [-back, -back / 3]], arm: ang(a, a + 3), arm2: ang(a - 3, a), ...STAND_LEGS,
  });
  return { view: "side", feel: [{ at: "torso", side: 0.9, span: [0.6, 0.9] }, { at: "shoulder", off: [4, 2] }], start: pose(-12, 180, 0), end: pose(-38, 181, 3.5) };
}

// --- chest ---

/** Forearm up the door frame, elbow at shoulder height; step through until the chest opens. */
function doorwayChest(): Move {
  const elbowX = 92;
  const pose = (x: number, front: number, reach: number): Pose => {
    const hip: Pt = [x, G - LEG + 5];
    const sh = shoulderOf(hip, 179);
    const upper = dirOf(sh, [elbowX, sh[1]]);
    return { hip, torso: 179, upperReach: reach, arm: ang(upper, 180), arm2: ang(4, 8), leg: to(front, G, 1), leg2: to(97, G, 1), foot: 90, foot2: 90 };
  };
  return {
    view: "side", wall: [elbowX - 12, 152], feel: [{ at: "torso", side: -1, span: [0.55, 0.9] }],
    start: pose(107, 114, 0.55), end: pose(120, 147, 1),
  };
}

/**
 * Lying on a roller that runs from the tailbone to the back of the head, knees bent: the arms fall from
 * pointing at the ceiling out to the sides, palms up, until the backs of the hands rest near the mat.
 */
function chestOpener(): Move {
  const hip: Pt = [142, G - 17];
  const base = { hip, torso: 270, leg: to(182, G, "up"), leg2: to(178, G, "up"), foot: 90 };
  return {
    view: "side", openPalm: true, mat: [56, 162], bench: [72, 80, 11], feel: [{ at: "chest" }],
    start: { ...base, arm: ang(180, 180), arm2: ang(178, 178), lens2: [28, 28] },
    mid: { ...base, reach: 0.72, arm: ang(262, 252), arm2: ang(222, 226), lens2: [23, 23] },
    // arms out toward us and away from us, so both look short
    end: { ...base, reach: 0.6, arm: ang(338, 283), arm2: ang(252, 262), lens2: [19, 19] },
  };
}

// --- upper back ---

/** Sitting back on the heels, the chest sinks toward the floor and the arms walk far forward. */
function childsPose(): Move {
  const hip: Pt = [92, G - 17];
  const legs = { leg: ang(70, -90), leg2: ang(70, -90), ...KNEEL };
  const sh = shoulderOf([90, G - 17], 93);
  return {
    view: "side", mat: [44, 170], feel: [{ at: "torso", side: 1, span: [0.35, 0.9] }],
    start: { hip, torso: 166, arm: to(124, G - 18, -1), arm2: to(120, G - 18, -1), ...legs },
    end: { hip: [90, G - 17], torso: 93, neck: -18, arm: to(sh[0] + 53, G - 2, "up"), arm2: to(sh[0] + 48, G - 2, "up"), ...legs },
  };
}

/** Child's pose from above: hips back on the heels, and both hands walk to one side so the back curves after them. */
function sideReach(): Move {
  const hip: Pt = [122, G - 30];
  const base = { hip, torso: 180, torsoScale: 1.22, leg: ang(180, 0), leg2: ang(180, 0) };
  return {
    view: "front", back: true, tucked: true, hideLegs: true, rug: [62, G - 164, 160, 168], feel: [{ at: "torso", side: -1, span: [0.2, 0.9] }],
    start: { ...base, bend: 0, neck: 0, arm: ang(174, 181), arm2: ang(186, 179) },
    end: { ...base, bend: -42, neck: -4, arm: ang(136, 132), arm2: ang(150, 130) },
  };
}

// --- lower back ---

/** On the back, pulling both thighs down onto the chest with the arms round the shins. */
function kneesToChest(): Move {
  const hip: Pt = [136, G - 9];
  const base = { torso: 270 };
  return {
    view: "side", seat: true, mat: [62, 126], feel: [{ at: "torso", side: -1, span: [0.04, 0.42] }],
    start: { ...base, hip, lens2: [28, 28], arm: to(147, G - 3, "up"), arm2: to(145, G - 3, "up"), leg: ang(148, 8), leg2: ang(145, 7), foot: 90, foot2: 90 },
    mid: { ...base, hip, lens2: [28, 28], arm: to(132, G - 40, "up"), arm2: to(129, G - 39, "up"), leg: ang(188, 42), leg2: ang(184, 40), foot: 132, foot2: 130 },
    // the tailbone lifts a little as the thighs come past upright
    end: { ...base, hip: [136, G - 12], reach: 0.85, lens2: [23.8, 23.8], arm: to(130, G - 37, "up"), arm2: to(128, G - 37, "up"), leg: ang(222, 80), leg2: ang(219, 78), foot: 160, foot2: 158, wrist: -55 },
  };
}

/**
 * Seen from above, lying on the back with the arms out wide. The knees start over the hips, then both fall
 * to one side, one on the other, while the face turns the other way.
 */
function lyingTwist(): Move {
  const hip: Pt = [130, G - 72];
  const at = (x: number, y: number): Pt => off(hip, x, y);
  const base = { hip, torso: 180, arm: ang(90, 90), arm2: ang(-90, -90), leg: ang(0, 0) };
  return {
    view: "front", legsAbove: true, shadeUnder: true, noShoes: true, rug: [48, G - 156, 164, 160], feel: [{ at: "hip", off: [3, -3] }, { at: "torso", side: 1, span: [0.05, 0.45] }],
    start: { ...base, turn: 0, legPts: [[at(8, 0), at(7, -20), at(7, 9)], [at(-8, 0), at(-7, -20), at(-7, 9)]] },
    end: { ...base, turn: 1.5, legPts: [[at(5, -3), at(-35, -5), at(-31, 30)], [at(-6, 3), at(-39, 7), at(-41, 41)]] },
  };
}

/**
 * Face down, hands under the shoulders, elbows by the ribs; press the chest up while the hips stay on the
 * floor, the back arching smoothly from low down to the shoulders.
 */
function cobra(): Move {
  const hip: Pt = [106, G - 7];
  const legs = { leg: ang(-90, -90), leg2: ang(-90, -90), foot: -90, foot2: -90 };
  const hands = { arm: to(148, G - 2, -1), arm2: to(144, G - 2, -1) };
  return {
    view: "side", mat: [20, 166], feel: [{ at: "torso", side: -0.6, span: [0.08, 0.55] }],
    start: { hip, torso: 93, bend: 0, neck: 6, ...hands, ...legs },
    end: { hip, torso: 110, bend: 62, neck: -2, torsoScale: 1.08, reach: 0.84, ...hands, ...legs },
  };
}

/**
 * One arm overhead, bending sideways away from it: hips level, the spine curving, the top arm carrying on
 * the curve over the head and the lower hand sliding down the outside of the thigh.
 */
function sideBend(): Move {
  const base = { hip: [130, STAND_Y] as Pt, torso: 180, leg: ang(8, 2), leg2: ang(-8, -2) };
  return {
    view: "front", feel: [{ at: "torso", side: 1, span: [0.15, 0.85] }],
    start: { ...base, bend: 0, neck: 0, arm: ang(176, 183), arm2: to(108, STAND_Y + 12.5, -1) },
    end: { ...base, bend: 42, neck: 6, arm: ang(200, 254), arm2: to(110, STAND_Y + 25.5, -1) },
  };
}

// --- hips ---

/**
 * Seen from above, lying on the back: one ankle crossed over the other knee, that knee out to the side, so
 * the legs make a "4". Both hands reach behind the lower thigh and draw it toward the chest.
 */
function figureFour(): Move {
  const hip: Pt = [130, G - 84];
  const at = (x: number, y: number): Pt => off(hip, x, y);
  // knee and foot of the top leg (image right), then of the leg underneath, then the two hands
  const pose = (knee: Pt, ankle: Pt, underKnee: Pt, underAnkle: Pt, hand: Pt, hand2: Pt): Pose => ({
    hip, torso: 180, arm: to(...at(...hand), -1), arm2: to(...at(...hand2), 1), leg: ang(0, 0),
    legPts: [[at(8, 0), at(...knee), at(...ankle)], [at(-8, 0), at(...underKnee), at(...underAnkle)]],
  });
  const start = pose([42, 31], [-19, 35], [-21, 48], [-19, 70], [40, 4], [-40, 4]);
  const end = pose([43, 16], [-20, 21], [-23, 35], [-20, 53], [-7, 13], [-23, 12]);
  return {
    view: "front", lie: true, crossedAbove: true, noShoes: true, rug: [67, G - 160, 126, 164], feel: [{ at: "hip", off: [8, 1] }],
    start, mid: pose([43, 24], [-20, 28], [-22, 42], [-20, 62], [24, 2], [-38, 8]), end,
  };
}

/** Sitting with the soles together and knees out, holding the feet and leaning in from the hips. */
function butterfly(): Move {
  const hip: Pt = [130, G - 12];
  const ankle: Pt = [135, G - 3];
  const pose = (thigh: number, lean: number): Pose => {
    const knee = step(off(hip, HIP_HALF, 0), thigh, L.thigh);
    const shin = dirOf(knee, ankle);
    return {
      hip, torso: 180, torsoScale: lean, head: [130, hip[1] - L.torso * lean - 11 + (1 - lean) * 22],
      arm: to(133, G - 7, 1), arm2: to(127, G - 7, -1), leg: ang(thigh, shin), leg2: ang(-thigh, -shin),
    };
  };
  return { view: "front", mat: [66, 128], feel: [{ at: "thigh", span: [0.15, 0.7] }, { at: "thigh", limb: 2, span: [0.15, 0.7] }], start: pose(112, 1), end: pose(86, 0.68) };
}

// --- quads and hip flexors ---

/** Standing on one leg, a hand on the wall; the other hand draws the heel to the seat, knees together. */
function standingQuad(): Move {
  const hip: Pt = [122, STAND_Y];
  const pose = (thigh: number, shin: number): Pose => {
    const ankle = step(step(hip, thigh, L.thigh), shin, L.shin);
    const sh = shoulderOf(hip, 180);
    return { hip, torso: 180, arm: to(ankle[0], ankle[1], -1), arm2: to(166, sh[1] + 12, "down"), leg: ang(thigh, shin), leg2: ang(0, 0) };
  };
  return { view: "side", wall: [168, 150], feel: [{ at: "thigh", side: -1 }], start: pose(-4, -78), end: pose(-12, -166) };
}

/** Kneeling on one knee with the other foot flat in front; squeeze and glide the hips forward, staying upright. */
function hipFlexor(): Move {
  const pose = (x: number, y: number): Pose => {
    const hip: Pt = [x, y];
    const hands = to(x + 5, y - 8, -1);
    return { hip, torso: 180, arm: hands, arm2: hands, leg: to(73, G - 3, "down"), leg2: to(160, G, "up"), foot: -90 };
  };
  return { view: "side", mat: [50, 130], feel: [{ at: "thigh", side: -1, span: [0, 0.65] }], start: pose(108, G - 41), end: pose(127, G - 35) };
}

/** Back foot up against a couch, other foot forward; lift the chest from leaning to upright. */
function couchStretch(): Move {
  const pose = (x: number, y: number, torso: number): Pose => {
    const hip: Pt = [x, y];
    const hands = torso < 165 ? to(142, G - 40, -1) : to(x + 8, y - 8, -1);
    return { hip, torso, arm: hands, arm2: hands, leg: to(76, G - 36, "down"), leg2: to(148, G, "up"), foot: -100 };
  };
  return { view: "side", box: [38, 42, 36], mat: [84, 90], feel: [{ at: "thigh", side: -1, span: [0.1, 0.85] }], start: pose(106, G - 37, 138), end: pose(108, G - 39, 180) };
}

// --- hamstrings ---

/** One heel on a knee-high box, that leg straight and toes up; hinge from the hips, flat back, hands on the thigh. */
function standingHamstring(): Move {
  const pose = (hip: Pt, torso: number, hands: Pt): Pose => ({
    hip, torso, arm: to(hands[0], hands[1], -1), arm2: to(hands[0] - 3, hands[1], -1),
    leg: to(157, G - 38, "up"), leg2: to(99, G, 1), foot: 162,
  });
  return {
    view: "side", box: [148, 36, 36], feel: [{ at: "thigh", side: 1 }],
    start: pose([93, G - 72.5], 176, [107, G - 73]), end: pose([90.5, G - 71.5], 124, [116, G - 65]),
  };
}

/** Sitting with both legs straight, tip forward from the hips and reach for the shins. */
function forwardFold(): Move {
  const hip: Pt = [88, G - 9];
  const legs = { leg: ang(90, 90), leg2: ang(90, 90), foot: 178, foot2: 178 };
  return {
    view: "side", mat: [66, 118], feel: [{ at: "thigh", side: 1 }],
    start: { hip, torso: 180, reach: 0.94, lens2: [26, 26], arm: to(126, G - 19, -1), arm2: to(123, G - 19, -1), ...legs },
    end: { hip, torso: 115, neck: -4, reach: 0.63, lens2: [17.5, 17.5], arm: to(157, G - 14, "down"), arm2: to(156, G - 16, "down"), ...legs },
  };
}

// --- calves ---
const CALF_WALL = 176;

/** Hands on the wall, lean in with the back heel down and that leg straight. */
function wallCalf(): Move {
  const pose = (hip: Pt, torso: number): Pose => {
    const sh = shoulderOf(hip, torso);
    const hands = to(CALF_WALL - 3, sh[1] + 2, "down");
    return { hip, torso, arm: hands, arm2: hands, leg: to(82, G, 1), leg2: to(140, G, 1), foot: 90, foot2: 90 };
  };
  return { view: "side", wall: [CALF_WALL, 150], feel: [{ at: "shin", side: 1, span: [0.05, 0.65] }], start: pose([109, G - 68], 171), end: pose([123, G - 61], 153) };
}

/** The same stance, but the back knee bends and the hips sink, moving the stretch low by the ankle. */
function bentKneeCalf(): Move {
  const pose = (hip: Pt, torso: number): Pose => {
    const sh = shoulderOf(hip, torso);
    const hands = to(CALF_WALL - 3, sh[1] + 2, "down");
    return { hip, torso, arm: hands, arm2: hands, leg: to(96, G, 1), leg2: to(144, G, 1), foot: 90, foot2: 90 };
  };
  return { view: "side", wall: [CALF_WALL, 150], feel: [{ at: "shin", side: 1, span: [0.45, 0.98] }], start: pose([112, G - 69], 170), end: pose([115, G - 53], 164) };
}

/** Ball of one foot on a step, the heel sinking below it; a hand on the wall for balance. */
function stepCalf(): Move {
  const toe: Pt = [147, G - 22];
  const pose = (foot: number): Pose => {
    const ankle = step(toe, foot + 180, 11);
    const hip: Pt = [ankle[0] + 1, ankle[1] - LEG + 0.5];
    const sh = shoulderOf(hip, 180);
    const hands = to(169, sh[1] + 14, "down");
    return { hip, torso: 180, arm: hands, arm2: hands, leg: ang(dirOf(hip, ankle), dirOf(hip, ankle)), leg2: to(ankle[0] - 16, ankle[1] - 9, 1), foot, foot2: 60 };
  };
  return { view: "side", box: [142, 30, 22], wall: [172, 170], feel: [{ at: "shin", side: 1, span: [0.05, 0.75] }], start: pose(76), end: pose(122) };
}

// --- arms and wrists ---

/** Elbow to the ceiling, hand down the back; the other hand eases the elbow further back. */
function overheadTriceps(): Move {
  const hip: Pt = [124, STAND_Y];
  const sh = shoulderOf(hip, 180);
  const pose = (upper: number, fore: number): Pose => {
    const elbow = step(sh, upper, L.upper);
    return { hip, torso: 180, neck: -8, arm: ang(upper, fore), arm2: to(elbow[0] + 3, elbow[1] - 1, 1), ...STAND_LEGS };
  };
  return { view: "side", feel: [{ at: "upper" }], start: pose(188, 340), end: pose(207, 352) };
}

/** Palm on the wall behind at shoulder height, arm straight; turn and step the body away from it. */
function bicepsWall(): Move {
  const hand: Pt = [73, G - LEG - 42];
  const pose = (x: number, torso: number): Pose => ({ hip: [x, STAND_Y + 1], torso, arm: to(hand[0], hand[1], "down"), arm2: ang(6, 12), leg: to(x - 6, G, 1), leg2: to(x + 10, G, 1), foot: 90, foot2: 90 });
  return { view: "side", wall: [hand[0] - 11, 152], feel: [{ at: "upper" }, { at: "shoulder" }], start: pose(122, 178), end: pose(130, 182) };
}

/** One arm straight out; the other hand draws the hand down (fingers for the palm-up, its back for the palm-down). */
function wrist(palmUp: boolean): Move {
  const hip: Pt = [108, STAND_Y];
  const sh = shoulderOf(hip, 180);
  const pose = (bend: number): Pose => {
    const base = { hip, torso: 180, wrist: bend, arm: ang(90, 90), ...STAND_LEGS };
    if (palmUp) {
      // at the fingertips
      const at = step(step(sh, 90, ARM * 0.92), 90 + bend, 10);
      return { ...base, reach: 0.92, arm2: to(at[0], at[1] + 3, "down") };
    }
    // the helper comes across from the other shoulder, under the arm, and folds over the back of the hand,
    // leaving the fingers showing past it
    const hand = step(step(sh, 90, ARM * 0.88), 90 + bend, 2.5);
    const at = step(hand, 180 + bend, 8.5);
    return { ...base, reach: 0.88, shift: [[0, 0], [1, 13]], lens2: [30.5, 30.5], arm2: to(at[0], at[1], "down"), grip2: bend };
  };
  return { view: "side", farHandFront: !palmUp, feel: [{ at: "fore" }], start: pose(palmUp ? -10 : 0), end: pose(-88) };
}

export const STRETCH_FIGS: Record<string, Move> = {
  "neck-side-tilt": sideNeck(),
  "chin-to-chest": chinToChest(),
  "look-down-neck": lookDownNeck(),
  "cross-body-shoulder": crossBody(),
  sleeper: sleeper(),
  "thread-the-needle": threadNeedle(),
  "hand-clasp": handClasp(),
  "doorway-chest": doorwayChest(),
  "lying-chest-opener": chestOpener(),
  "childs-pose": childsPose(),
  "side-reach-childs-pose": sideReach(),
  "knees-to-chest": kneesToChest(),
  "lying-twist": lyingTwist(),
  cobra: cobra(),
  "standing-side-bend": sideBend(),
  "figure-four": figureFour(),
  pigeon: pigeon(),
  butterfly: butterfly(),
  "standing-quad": standingQuad(),
  "kneeling-hip-flexor": hipFlexor(),
  "couch-stretch": couchStretch(),
  "standing-hamstring": standingHamstring(),
  "lying-hamstring": lyingHamstring(),
  "seated-forward-fold": forwardFold(),
  "wall-calf": wallCalf(),
  "bent-knee-calf": bentKneeCalf(),
  "step-calf": stepCalf(),
  "overhead-triceps": overheadTriceps(),
  "biceps-wall": bicepsWall(),
  "wrist-flexor": wrist(true),
  "wrist-extensor": wrist(false),
};

/** The stretch clock: hold the start, ease in, hold the stretch with a slight breath, ease back out. 7 s a loop. */
function useStretchPhase(key: string, enabled = true, hold = false): { t: number; still: boolean } {
  const [t, setT] = useState(0);
  const raf = useRef(0);
  const still = reduceMotion();
  useEffect(() => {
    if (!enabled || still) return;
    const t0 = performance.now();
    const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
    const tick = (now: number) => {
      const c = ((now - t0) % 7000) / 7000;
      // held: stay in the stretch, breathing slowly
      const v = hold ? 1 - 0.04 * Math.sin(c * Math.PI * 2) ** 2 : c < 0.12 ? 0 : c < 0.4 ? ease((c - 0.12) / 0.28) : c < 0.86 ? 1 - 0.04 * Math.sin(((c - 0.4) / 0.46) * Math.PI * 2) ** 2 : 1 - ease((c - 0.86) / 0.14);
      setT(v);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [key, enabled, still, hold]);
  return { t, still };
}

/** A stretch drawn moving into position and holding; with reduced motion, the start is ghosted behind the stretch. */
export function StretchFigure({ id, mirror, hold }: { id: string; mirror?: boolean; hold?: boolean }) {
  const m = STRETCH_FIGS[id];
  // animate only while on screen: a plan can list seven figures
  const ref = useRef<SVGSVGElement>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [id]);
  const { t, still } = useStretchPhase(id, !!m && seen, hold);
  const frame = useMemo(() => (m ? stretchFrame(m) : { box: "" }), [m]);
  if (!m) return null;
  const { box, turn } = frame;
  const [x0, , w] = box.split(" ").map(Number) as [number, number, number];
  return (
    <svg ref={ref} class="move stretch" viewBox={box} role="img" aria-label={tr("How the stretch looks")}>
      <g transform={mirror ? `translate(${2 * x0 + w} 0) scale(-1 1)` : undefined}>
        <g transform={turn}>
          <Scene m={m}>
            {still && <PersonBody m={m} p={m.start} ghost />}
            <PersonBody m={m} p={still ? m.end : poseAt(m, t)} depth={still ? 1 : t} />
          </Scene>
        </g>
      </g>
    </svg>
  );
}

/** The viewBox for a stretch, and the transform that lays a top-down figure across the frame. */
function stretchFrame(m: Move): { box: string; turn?: string } {
  if (!m.lie || !m.rug) return { box: tightBox(m) };
  // frame the mat itself after a quarter turn anticlockwise: (px, py) -> (py, -px)
  const [x, y, w, h] = m.rug;
  const pad = 4;
  return { box: `${y - pad} ${-(x + w) - pad} ${h + 2 * pad} ${w + 2 * pad}`, turn: "rotate(-90)" };
}

/** One frame of a stretch at t, for checking poses. */
export function StretchFrame({ id, t }: { id: string; t: number }) {
  const m = STRETCH_FIGS[id];
  if (!m) return null;
  const { box, turn } = stretchFrame(m);
  return (
    <svg class="move stretch" viewBox={box}>
      <g transform={turn}><Scene m={m}><PersonBody m={m} p={poseAt(m, t)} depth={t} /></Scene></g>
    </svg>
  );
}
