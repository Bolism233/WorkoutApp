import { createEngine } from "../src/engine/engine";
import type { State, Store } from "../src/engine/types";

export function memoryStore(initial: State | null = null) {
  let saved: State | null = initial ? structuredClone(initial) : null;
  let saves = 0;
  const store: Store = {
    load: () => (saved ? structuredClone(saved) : null),
    save: (s) => {
      saved = structuredClone(s);
      saves++;
    },
  };
  return { store, saved: () => saved, saves: () => saves };
}

export function fakeClock(start = Date.UTC(2026, 11, 2, 18, 0)) {
  let t = start;
  return {
    now: () => t,
    advance(ms: number) {
      t += ms;
    },
  };
}

export const HOUR = 3600_000;

export function setup() {
  const mem = memoryStore();
  const clock = fakeClock();
  const engine = createEngine(mem.store, clock);
  return { engine, clock, mem, reopen: () => createEngine(mem.store, clock) };
}

/** Log every working set of an exercise in the current workout at one load and amount. */
export function logAll(engine: ReturnType<typeof createEngine>, exerciseId: string, load: number, amounts: number[]) {
  for (const a of amounts) engine.logSet(exerciseId, { load, amount: a });
}
