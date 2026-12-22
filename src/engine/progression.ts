import { ladderFor, platesFor, roundDown, stepIndex, type LadderStep } from "./ladder";
import type { Equipment, Exercise, LoadValue, SetLog, Workout } from "./types";

export interface Target {
  load: LoadValue;
  loadLabel: string;
  amount: number;
  sets: number;
  /** cable only: plates to load, heaviest first */
  plates: number[] | null;
  /** the load went up a step since last time */
  movedUp: boolean;
  /** the exercise is at the top of its ladder */
  top: boolean;
  hint: string | null;
}

export interface LastTime {
  load: LoadValue;
  loadLabel: string;
  amounts: number[];
  at: number;
}

export function increment(ex: Exercise): number {
  return ex.measure === "time" ? 5 : 1;
}

/** Sets that count toward progression: not warm-ups, not done as a one-day swap. */
export function workingSets(sets: SetLog[], exerciseId: string): SetLog[] {
  return sets.filter((s) => s.exerciseId === exerciseId && !s.warmup && !s.swappedFor);
}

export function lastTime(ex: Exercise, eq: Equipment, history: Workout[]): LastTime | null {
  // history is in the order workouts were started; walk it newest first
  for (const w of [...history].reverse()) {
    if (w.skipped.includes(ex.id)) continue;
    const sets = workingSets(w.sets, ex.id);
    if (!sets.length) continue;
    // the session's load is the first working set's; sets adjusted to another load don't count at this one
    const load = sets[0]!.load;
    const atLoad = sets.filter((s) => s.load === load);
    return { load, loadLabel: labelFor(ex, eq, load), amounts: atLoad.map((s) => s.amount), at: w.startedAt };
  }
  return null;
}

export function labelFor(ex: Exercise, eq: Equipment, load: LoadValue): string {
  const ladder = ladderFor(ex, eq);
  const step = ladder.find((s) => s.value === load);
  if (ex.loadKind === "band") {
    const b = eq.bands[load];
    return b ? b.name : `Band ${load}`;
  }
  return step?.label ?? `${load} lb`;
}

function make(ex: Exercise, eq: Equipment, step: LadderStep, amount: number, movedUp: boolean, top: boolean): Target {
  return {
    load: step.value,
    loadLabel: labelFor(ex, eq, step.value),
    amount,
    sets: ex.sets,
    plates: ex.loadKind === "cable" ? platesFor(step.value, eq) : null,
    movedUp,
    top,
    hint: top ? topHint(ex) : null,
  };
}

function topHint(ex: Exercise): string {
  const more = ex.measure === "time" ? "add 5 s per set" : "add a rep per set";
  return ex.harder ? `Top of your equipment: ${more}, or try ${ex.harder.toLowerCase()}` : `Top of your equipment: ${more}, or add a 4th set`;
}

/** Double progression: stay at a load until every working set reaches the top of the range, then step up. */
export function targetFor(ex: Exercise, eq: Equipment, history: Workout[]): Target {
  const ladder = ladderFor(ex, eq);
  const inc = increment(ex);
  const last = lastTime(ex, eq, history);
  if (!last) {
    const start = ladder[stepIndex(ladder, ex.startLoad)]!;
    return make(ex, eq, start, ex.min, false, false);
  }
  const idx = stepIndex(ladder, last.load);
  const step = ladder[idx]!;
  const atLoad = last.amounts;
  const best = Math.max(...atLoad);
  const allHit = atLoad.length >= ex.sets && atLoad.every((a) => a >= ex.max);
  const isTop = idx === ladder.length - 1;

  // timed exercises progress by adding seconds, never load
  if (allHit && ex.measure === "time") return make(ex, eq, step, best + inc, false, isTop);
  if (allHit && !isTop) return make(ex, eq, ladder[idx + 1]!, ex.min, true, false);
  if (allHit && isTop) return make(ex, eq, step, best + inc, false, true);
  return make(ex, eq, step, Math.min(ex.max, Math.max(ex.min, best + inc)), false, false);
}

/** Warm-up sets before the first heavy exercise: about 50% × 8 and 75% × 4, rounded down onto the ladder. */
export function rampUpFor(ex: Exercise, eq: Equipment, target: Target): { load: LoadValue; loadLabel: string; amount: number }[] {
  const ladder = ladderFor(ex, eq);
  if (ladder.length < 2) return [];
  // loads in lb ramp by share of the weight; band levels and vest bars by share of the steps
  const byValue = ex.loadKind !== "band" && ex.loadKind !== "vest" && ex.loadKind !== "bodyweight";
  const idx = stepIndex(ladder, target.load);
  const pick = (pct: number) => (byValue ? roundDown(ladder, target.load * pct) : ladder[Math.floor(idx * pct)]!);
  const out: { load: LoadValue; loadLabel: string; amount: number }[] = [];
  for (const [pct, amount] of [[0.5, 8], [0.75, 4]] as const) {
    const s = pick(pct);
    if (s.value >= target.load) continue;
    if (out.some((o) => o.load === s.value)) continue;
    out.push({ load: s.value, loadLabel: labelFor(ex, eq, s.value), amount });
  }
  return out;
}
