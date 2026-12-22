import { catalogExercises, starterExercises } from "./seed";
import type { Equipment, Exercise, Gear, GearNeed, LoadKind, Place } from "./types";

export const DEFAULT_GEAR: Record<Place, Gear[]> = {
  home: ["cable", "bench", "dumbbell", "band", "vest", "bar"],
  gym: ["cable", "row", "bench", "dumbbell", "bar", "barbell", "rack", "legpress", "legext", "legcurl"],
};

/** The gym's dumbbells and cable until they are changed in Setup. Barbell and machine defaults are in ladder.ts. */
export const DEFAULT_GYM_WEIGHTS: Required<Pick<Equipment, "dumbbell" | "cableStack">> = {
  dumbbell: { min: 5, max: 100, step: 5 },
  cableStack: { max: 200, step: 10 },
};

const all = (...items: Gear[]): GearNeed => ({ items, match: "all" });

/** Built-in exercises whose load kind doesn't say enough. */
const BUILTIN: Record<string, GearNeed> = {
  "cable-row": { items: ["cable", "row"], match: "any" },
  "vest-step-up": all("bench", "vest"),
  "incline-push-up": all("bench"),
  "decline-push-up": all("bench"),
  "pull-up": all("bar"),
  "chin-up": all("bar"),
  "dead-hang": all("bar"),
  // the vest is optional on these
  "vest-push-up": all(),
  "wide-push-up": all(),
  "diamond-push-up": all(),
  "archer-push-up": all(),
  plank: all(),
  "deficit-push-up": all("dumbbell"),
  "machine-row": all("row"),
  "chest-supported-row": all("dumbbell", "bench"),
  "db-pullover": all("dumbbell", "bench"),
  "db-bench-press": all("dumbbell", "bench"),
  "incline-db-press": all("dumbbell", "bench"),
  "seated-db-press": all("dumbbell", "bench"),
  "bulgarian-split-squat": all("dumbbell", "bench"),
  "db-hip-thrust": all("dumbbell", "bench"),
  "barbell-bench-press": all("bench", "barbell", "rack"),
  "barbell-squat": all("barbell", "rack"),
  "barbell-ohp": all("barbell", "rack"),
  "leg-press": all("legpress"),
  "leg-extension": all("legext"),
  "leg-curl": all("legcurl"),
  "leg-press-calf-raise": all("legpress"),
};

const BUILTIN_KIND = new Map([...starterExercises(), ...catalogExercises()].map((e) => [e.id, e.loadKind]));

// "machine" doesn't say which machine, so it asks for nothing
const BY_KIND: Record<LoadKind, Gear[]> = { cable: ["cable"], dumbbell: ["dumbbell"], band: ["band"], vest: ["vest"], bodyweight: [], barbell: ["barbell"], machine: [] };

/** The exercise's own choice; else the built-in table while its load kind is unchanged; else what the load kind implies. */
export function gearOf(ex: Pick<Exercise, "id" | "loadKind" | "gear">): GearNeed {
  if (ex.gear) return ex.gear;
  const builtin = BUILTIN[ex.id];
  if (builtin && BUILTIN_KIND.get(ex.id) === ex.loadKind) return builtin;
  return all(...BY_KIND[ex.loadKind]);
}

export function canDo(need: GearNeed, have: readonly Gear[]): boolean {
  if (!need.items.length) return true;
  const owned = (g: Gear) => have.includes(g);
  return need.match === "any" ? need.items.some(owned) : need.items.every(owned);
}
