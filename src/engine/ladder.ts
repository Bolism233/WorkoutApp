import type { Equipment, LoadKind, LoadValue } from "./types";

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

export function ladderFor(kind: LoadKind, eq: Equipment): LadderStep[] {
  switch (kind) {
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
