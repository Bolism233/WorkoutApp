import { gearOf } from "./gear";
import { LEG_MACHINES, type Equipment, type Exercise, type LegMachine, type LoadKind, type LoadValue } from "./types";

export const DEFAULT_BARBELL: NonNullable<Equipment["barbell"]> = { bar: 45, max: 405, step: 5 };
export const DEFAULT_MACHINES: Required<NonNullable<Equipment["machines"]>> = {
  legpress: { max: 500, step: 10 },
  legext: { max: 200, step: 10 },
  legcurl: { max: 200, step: 10 },
};
/** A machine exercise that names no leg machine. */
const OTHER_MACHINE = { max: 200, step: 10 };

export interface LadderStep {
  value: LoadValue;
  label: string;
}

/** Every distinct sum the plate set can make, with the fewest-plates combination for each. */
function cableCombos(eq: Equipment): Map<number, number[]> {
  // best[sum] = fewest plates (heaviest first) making that sum
  let best = new Map<number, number[]>([[0, []]]);
  for (const { weight, count } of eq.cablePlates) {
    const next = new Map(best);
    for (const [sum, plates] of best) {
      for (let k = 1; k <= count; k++) {
        const s = sum + weight * k;
        const cand = [...plates, ...Array<number>(k).fill(weight)];
        const cur = next.get(s);
        if (!cur || cand.length < cur.length) next.set(s, cand);
      }
    }
    best = next;
  }
  best.delete(0);
  for (const [s, p] of best) best.set(s, [...p].sort((a, b) => b - a));
  return best;
}

export function platesFor(lb: number, eq: Equipment): number[] | null {
  return eq.cableStack ? null : (cableCombos(eq).get(lb) ?? null);
}

export const barbellOf = (eq: Equipment) => eq.barbell ?? DEFAULT_BARBELL;
export const machineOf = (eq: Equipment, machine: LegMachine) => eq.machines?.[machine] ?? DEFAULT_MACHINES[machine];

/** The plates for each side of the bar, heaviest first: [] is the empty bar, null a load that can't be made. */
export function platesPerSide(lb: number, eq: Equipment): number[] | null {
  const { bar, step } = barbellOf(eq);
  // 1.25 lb plates come into it only when the barbell steps need them
  const plates = step % 5 ? [45, 25, 10, 5, 2.5, 1.25] : [45, 25, 10, 5, 2.5];
  let left = (lb - bar) / 2;
  if (left < 0) return null;
  const out: number[] = [];
  for (const p of plates) {
    // the slack covers sums such as 2.5 and 1.25 not landing exactly
    for (; left > p - 1e-6; left -= p) out.push(p);
  }
  return left < 1e-6 ? out : null;
}

/** from, from + step, … up to max. Never empty. */
function evenSteps(from: number, step: number, max: number): LadderStep[] {
  const out: LadderStep[] = [];
  for (let i = 0; step > 0; i++) {
    const v = Math.round((from + i * step) * 100) / 100;
    if (v > max) break;
    out.push({ value: v, label: `${v} lb` });
  }
  return out.length ? out : [{ value: from, label: `${from} lb` }];
}

/** Which loads there are. A machine's range depends on the exercise, so pass the exercise where there is one. */
export function ladderFor(what: LoadKind | Pick<Exercise, "id" | "loadKind" | "gear">, eq: Equipment): LadderStep[] {
  const kind = typeof what === "string" ? what : what.loadKind;
  switch (kind) {
    case "barbell": {
      const { bar, step, max } = barbellOf(eq);
      return evenSteps(bar, step, max);
    }
    case "machine": {
      const items: string[] = typeof what === "string" ? [] : gearOf(what).items;
      const machine = items.find((g): g is LegMachine => (LEG_MACHINES as readonly string[]).includes(g));
      const { step, max } = machine ? machineOf(eq, machine) : OTHER_MACHINE;
      return evenSteps(step, step, max);
    }
    case "cable":
      if (eq.cableStack) {
        const out: LadderStep[] = [];
        for (let v = eq.cableStack.step; v <= eq.cableStack.max; v += eq.cableStack.step) out.push({ value: v, label: `${v} lb` });
        return out;
      }
      return [...cableCombos(eq).keys()].sort((a, b) => a - b).map((v) => ({ value: v, label: `${v} lb` }));
    case "dumbbell": {
      const out: LadderStep[] = [];
      for (let v = eq.dumbbell.min; v <= eq.dumbbell.max; v += eq.dumbbell.step) out.push({ value: v, label: `${v} lb` });
      return out;
    }
    case "band":
      return eq.bands.map((b, i) => ({ value: i, label: b.name }));
    case "vest": {
      const out: LadderStep[] = [];
      for (let n = 0; n <= eq.vest.bars; n++) out.push({ value: n, label: n === 0 ? "No vest" : `+${n * eq.vest.barLb} lb` });
      return out;
    }
    case "bodyweight":
      return [{ value: 0, label: "Bodyweight" }];
  }
}

/** Index of the ladder step at or just below a value. */
export function stepIndex(ladder: LadderStep[], value: LoadValue): number {
  let idx = 0;
  ladder.forEach((s, i) => {
    if (s.value <= value) idx = i;
  });
  return idx;
}

/** Round a raw load down onto the ladder. */
export function roundDown(ladder: LadderStep[], value: number): LadderStep {
  let pick = ladder[0]!;
  for (const s of ladder) if (s.value <= value) pick = s;
  return pick;
}

/** The next step strictly above a value, so a load that isn't on the ladder still moves the right way. Stops at the top. */
export function stepUp(ladder: LadderStep[], value: LoadValue): LadderStep {
  return ladder.find((s) => s.value > value) ?? ladder.at(-1)!;
}

/** The next step strictly below a value. Stops at the bottom. */
export function stepDown(ladder: LadderStep[], value: LoadValue): LadderStep {
  return [...ladder].reverse().find((s) => s.value < value) ?? ladder[0]!;
}
