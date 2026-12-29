export type LoadKind = "cable" | "dumbbell" | "band" | "vest" | "bodyweight" | "barbell" | "machine";
export type Measure = "reps" | "time";
export type Role = "compound" | "accessory" | "hold";

export const MUSCLES = {
  chest: "Chest",
  "front-delts": "Front shoulders",
  "side-delts": "Side shoulders",
  "rear-delts": "Rear shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms and grip",
  traps: "Traps",
  "upper-back": "Upper back",
  lats: "Lats",
  "lower-back": "Lower back",
  abs: "Abs",
  obliques: "Obliques",
  glutes: "Glutes",
  quads: "Quads",
  hamstrings: "Hamstrings",
  adductors: "Inner thighs",
  calves: "Calves",
} as const;
export type Muscle = keyof typeof MUSCLES;

/** Equipment a place can have, in the order it is always listed. A sturdy box or step counts as a bench. */
export const GEAR = {
  cable: "Cable",
  row: "Row machine",
  bench: "Bench",
  dumbbell: "Dumbbells",
  band: "Bands",
  vest: "Vest",
  bar: "Pull-up bar",
  barbell: "Barbell",
  rack: "Rack",
  legpress: "Leg press",
  legext: "Leg extension",
  legcurl: "Leg curl",
} as const;
export type Gear = keyof typeof GEAR;
/** The gear that is a leg machine, each with a weight range of its own. */
export const LEG_MACHINES = ["legpress", "legext", "legcurl"] as const;
export type LegMachine = (typeof LEG_MACHINES)[number];
export type Place = "home" | "gym";

/** What an exercise needs: every item ("all"), or at least one of them ("any"). No items: nothing. */
export interface GearNeed {
  items: Gear[];
  match: "all" | "any";
}

/** A load value in the ladder's own unit: lb for cable, dumbbell, barbell (bar included) and machine, band index, vest bar count, 0 for bodyweight. */
export type LoadValue = number;

export interface Band {
  name: string;
  minLb: number;
  maxLb: number;
  color: string;
}

export interface Equipment {
  cablePlates: { weight: number; count: number }[];
  dumbbell: { min: number; max: number; step: number };
  vest: { barLb: number; bars: number };
  bands: Band[];
  /** a machine that loads in even steps, as at the gym; when set the cable uses it instead of the plates */
  cableStack?: { max: number; step: number };
  /** the empty bar, the most you can load on it (bar included), and the smallest jump; unset means 45, 405, 5 */
  barbell?: { bar: number; max: number; step: number };
  /** each leg machine's own range; an unset one has its default */
  machines?: Partial<Record<LegMachine, { max: number; step: number }>>;
}

export interface Exercise {
  id: string;
  name: string;
  loadKind: LoadKind;
  measure: Measure;
  /** reps, or seconds when measure is "time" */
  min: number;
  max: number;
  sets: number;
  restSec: number;
  role: Role;
  startLoad: LoadValue;
  /** a harder version to suggest once the ladder runs out */
  harder?: string;
  muscles?: { primary: Muscle[]; secondary: Muscle[] };
  /** two or three short form cues */
  cues?: string[];
  /** unset follows the built-in table or the load kind; see gearOf */
  gear?: GearNeed;
  /** the coach's cues and common mistakes from an imported video, shown as typed */
  videoCues?: string[];
  mistakes?: string[];
  /** the video it was imported from; tStart is seconds into it */
  source?: { url: string; title?: string; platform?: string; tStart?: number };
}

/** One block of a routine: a single exercise, or a superset of 2–3. */
export interface Block {
  exerciseIds: string[];
}

export interface Routine {
  id: string;
  name: string;
  blocks: Block[];
  warmup: string[];
}

export interface SetLog {
  id: string;
  exerciseId: string;
  load: LoadValue;
  /** reps, or seconds for timed exercises */
  amount: number;
  warmup: boolean;
  at: number;
  /** set when this exercise was swapped in for another one today */
  swappedFor?: string;
}

export type WorkoutStatus = "in-progress" | "finished" | "incomplete";

export interface Workout {
  id: string;
  routineId: string;
  startedAt: number;
  lastActivityAt: number;
  /** last time anything about this workout changed, including history edits; decides which copy wins in sync */
  updatedAt?: number;
  endedAt?: number;
  /** a deleted record is kept as a tombstone so the deletion syncs and the online copy can't bring it back */
  deleted?: boolean;
  status: WorkoutStatus;
  sets: SetLog[];
  skipped: string[];
  /** original exercise id → replacement exercise id, for today only */
  swaps: Record<string, string>;
  /** where it was done; unset means home */
  place?: Place;
}

export interface Settings {
  theme: "graphite" | "clay" | "slate";
  accent: string | null;
  warmupChecklist: boolean;
  rampUpSets: boolean;
  restDefaults: Record<Role, number>;
  /** Unset follows the device language. */
  language?: "en" | "zh";
  /** where you are now; unset means home */
  place?: Place;
  /** what each place has; an unset place has the default list */
  gear?: Partial<Record<Place, Gear[]>>;
  /** the gym's dumbbells, cable stack, barbell and leg machines; unset parts have the defaults. Home's are in State.equipment */
  gymWeights?: Partial<Pick<Equipment, "dumbbell" | "cableStack" | "barbell" | "machines">>;
}

export interface State {
  version: 1;
  equipment: Equipment;
  exercises: Record<string, Exercise>;
  /** routines in rotation order */
  routines: Routine[];
  workouts: Workout[];
  settings: Settings;
}

export interface Store {
  load(): State | null;
  save(state: State): void;
}

export interface Clock {
  now(): number;
}
