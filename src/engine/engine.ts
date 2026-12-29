import { DEFAULT_GEAR, DEFAULT_GYM_WEIGHTS, canDo, gearOf } from "./gear";
import { DEFAULT_BARBELL, DEFAULT_MACHINES, ladderFor } from "./ladder";
import { labelFor, lastTime, rampUpFor, targetFor, workingSets, type LastTime, type Target } from "./progression";
import * as edit from "./routineEdit";
import { draftNumbers, matchExercises, parseImport, type ImportChoices, type ImportPreview, type ImportResult } from "./videoImport";
import { stretchAreaFor, stretchAreas, stretchPlan, stretchSeconds, stretchSteps } from "./stretch";
import { PRESETS, STARTER_INFO, catalogExercises, seedState, starterExercises, type Preset } from "./seed";
import { GEAR, type Block, type Clock, type Equipment, type Exercise, type Gear, type GearNeed, type LoadKind, type LoadValue, type Muscle, type Place, type Routine, type SetLog, type Settings, type State, type Store, type Workout } from "./types";

export const AUTO_CLOSE_MS = 12 * 3600_000;

/** Weights that differ from place to place, so targets and progress are kept for each. */
const PER_PLACE: LoadKind[] = ["cable", "dumbbell", "barbell", "machine"];
/** Of those, where the same number on another place's equipment isn't the same effort. */
const MACHINES: LoadKind[] = ["cable", "machine"];

export interface ExerciseView {
  exercise: Exercise;
  /** id of the routine's exercise this one replaces today */
  swappedFrom: string | null;
  skipped: boolean;
  target: Target;
  last: LastTime | null;
  logged: SetLog[];
  rampUp: { load: LoadValue; loadLabel: string; amount: number }[];
  done: boolean;
  /** a cable or machine exercise never done at this place, only at the other one */
  firstHere: boolean;
}

export interface WorkoutView {
  workout: Workout;
  routine: Routine;
  warmup: string[];
  blocks: { superset: boolean; exercises: ExerciseView[] }[];
}

export interface Summary {
  routineName: string;
  workingSets: number;
  minutes: number;
  movedUp: string[];
}

export interface HistoryItem {
  id: string;
  routineName: string;
  startedAt: number;
  minutes: number;
  status: Workout["status"];
  workingSets: number;
  place: Place;
}

export interface ProgressPoint {
  at: number;
  load: LoadValue;
  loadLabel: string;
  best: number;
  /** a comparable number for charting: lb for weighted kinds, band level, or reps/seconds for bodyweight */
  y: number;
  /** true when the load never changed, so y is reps or seconds instead */
  byAmount?: boolean;
}

let counter = 0;
function newId(now: number): string {
  counter = (counter + 1) % 1e6;
  return `${now.toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

import { BackupError } from "./backup";

function parseBackup(data: any) {
  if (!data || data.app !== "workout-app") throw new BackupError("That isn't a backup from this app.");
  const s = data.state;
  if (!s || !Array.isArray(s.workouts) || !Array.isArray(s.routines) || !s.exercises || typeof s.exercises !== "object" || Array.isArray(s.exercises) || !s.equipment || !s.settings) {
    throw new BackupError("This backup is missing some data.");
  }
  return {
    workouts: (s.workouts as Workout[]).filter((w) => !w.deleted).length,
    routines: s.routines.length as number,
    exercises: Object.keys(s.exercises).length,
    exportedAt: Number(data.exportedAt) || 0,
    state: s as State,
  };
}

export type Engine = ReturnType<typeof createEngine>;

export function createEngine(store: Store, clock: Clock) {
  let state: State = store.load() ?? seedState();
  fillStarterInfo();
  autoClose();
  save();

  function save() {
    store.save(state);
  }

  /** Data saved before muscles and cues existed gets them for the starter exercises. */
  function fillStarterInfo() {
    for (const [id, info] of Object.entries(STARTER_INFO)) {
      const e = state.exercises[id];
      if (e && !e.muscles) state.exercises[id] = { ...e, muscles: { primary: info.primary, secondary: info.secondary }, cues: info.cues };
    }
  }

  function autoClose() {
    const now = clock.now();
    for (const w of state.workouts) {
      if (w.status === "in-progress" && now - w.lastActivityAt > AUTO_CLOSE_MS) {
        w.status = "incomplete";
        w.endedAt = w.lastActivityAt;
        w.updatedAt = now;
      }
    }
  }

  /** Workouts that still exist: deleted ones stay in the state only as tombstones for sync. */
  const live = () => state.workouts.filter((w) => !w.deleted);
  const current = () => live().find((w) => w.status === "in-progress") ?? null;
  const routine = (id: string) => {
    const r = state.routines.find((x) => x.id === id);
    if (!r) throw new Error(`No routine ${id}`);
    return r;
  };
  const exercise = (id: string) => {
    const e = state.exercises[id];
    if (!e) throw new Error(`No exercise ${id}`);
    return e;
  };
  const pastFor = (exclude?: Workout) => live().filter((w) => w !== exclude);

  function nextRoutine(): Routine {
    // workouts are stored in the order they were started, so the last ended one is the latest
    const lastId = live().filter((w) => w.status !== "in-progress").at(-1)?.routineId;
    const i = state.routines.findIndex((r) => r.id === lastId);
    return state.routines[(i + 1) % state.routines.length] ?? state.routines[0]!;
  }

  /** Keep state.workouts ordered by start time: last-time and the rotation read it in that order. */
  function insertSorted(w: Workout) {
    let i = state.workouts.length;
    while (i > 0 && state.workouts[i - 1]!.startedAt > w.startedAt) i--;
    state.workouts.splice(i, 0, w);
  }

  function touch(w: Workout) {
    w.lastActivityAt = clock.now();
    w.updatedAt = w.lastActivityAt;
  }
  function edited(w: Workout) {
    w.updatedAt = clock.now();
  }

  function requireCurrent(): Workout {
    const w = current();
    if (!w) throw new Error("No workout in progress");
    return w;
  }

  function findSet(setId: string): { w: Workout; i: number } {
    for (const w of live()) {
      const i = w.sets.findIndex((s) => s.id === setId);
      if (i >= 0) return { w, i };
    }
    throw new Error(`No set ${setId}`);
  }

  function blockOf(r: Routine, w: Workout, exerciseId: string): Block | undefined {
    return r.blocks.find((b) => b.exerciseIds.some((id) => id === exerciseId || w.swaps[id] === exerciseId));
  }

  const placeOfWorkout = (w: Workout): Place => w.place ?? "home";
  const settingPlace = (): Place => state.settings.place ?? "home";
  /** A workout in progress says where you are; otherwise the setting does. */
  const place = (): Place => {
    const w = current();
    return w ? placeOfWorkout(w) : settingPlace();
  };

  function setPlace(p: Place) {
    const w = current();
    let changed = false;
    // only what actually differs is written, so tapping where you already are doesn't stamp anything as newer
    if (settingPlace() !== p) {
      state.settings = { ...state.settings, place: p };
      changed = true;
    }
    if (w && placeOfWorkout(w) !== p) {
      w.place = p;
      touch(w);
      changed = true;
    }
    if (changed) save();
  }

  // the same object is handed out until something in it changes, so screens can cache what they work out from it
  let gymCache: { home: Equipment; weights: Settings["gymWeights"]; gym: Equipment } | null = null;
  function equipment(p: Place = place()): Equipment {
    const home = state.equipment;
    if (p === "home") return home;
    const weights = state.settings.gymWeights;
    if (gymCache?.home !== home || gymCache.weights !== weights) {
      // the barbell and machines are set even when the gym has none saved, so home's don't show through
      gymCache = { home, weights, gym: { ...home, ...DEFAULT_GYM_WEIGHTS, barbell: DEFAULT_BARBELL, ...weights, machines: { ...DEFAULT_MACHINES, ...weights?.machines } } };
    }
    return gymCache.gym;
  }

  /**
   * The past workouts that count toward an exercise's targets at a place. A cable or a machine only counts the
   * same place (machines differ). A dumbbell or a barbell weighs the same anywhere, so with nothing here it
   * carries on from the other place.
   */
  function pastAt(ex: Exercise, p: Place, past: Workout[]): Workout[] {
    if (!PER_PLACE.includes(ex.loadKind)) return past;
    const here = past.filter((w) => placeOfWorkout(w) === p);
    if (MACHINES.includes(ex.loadKind)) return here;
    return lastTime(ex, equipment(p), here) ? here : past;
  }

  function progress(exerciseId: string, p?: Place): ProgressPoint[] {
    const ex = exercise(exerciseId);
    const eq = equipment(p ?? "home");
    return live()
      .filter((w) => w.status !== "in-progress" && (!p || placeOfWorkout(w) === p))
      .sort((a, b) => a.startedAt - b.startedAt)
      .flatMap((w) => {
        const sets = workingSets(w.sets, exerciseId);
        if (!sets.length) return [];
        const top = sets.reduce((m, s) => (s.load > m.load || (s.load === m.load && s.amount > m.amount) ? s : m));
        const y =
          PER_PLACE.includes(ex.loadKind) ? top.load
          : ex.loadKind === "vest" ? top.load * eq.vest.barLb
          : ex.loadKind === "band" ? top.load
          : top.amount;
        return [{ at: w.startedAt, load: top.load, loadLabel: labelFor(ex, eq, top.load), best: top.amount, y }];
      })
      .map((q, _i, all) => (all.every((r) => r.load === all[0]!.load) && ex.loadKind !== "bodyweight" ? { ...q, y: q.best, byAmount: true } : q));
  }

  /** What a place has, in GEAR order. Reading never writes the default into the settings. */
  function gearAt(p: Place = place()): Gear[] {
    const have = state.settings.gear?.[p] ?? DEFAULT_GEAR[p];
    return (Object.keys(GEAR) as Gear[]).filter((g) => have.includes(g));
  }

  /** Everything you can pick: your library, then built-in exercises you haven't used yet. */
  function exerciseChoices(): Exercise[] {
    const extra = catalogExercises()
      .filter((e) => !state.exercises[e.id])
      .map((e) => ({ ...e, restSec: state.settings.restDefaults[e.role] }));
    return [...Object.values(state.exercises), ...extra];
  }

  /** Bring a built-in exercise into the library without saving. Already there: false. */
  function bringIn(id: string): boolean {
    if (state.exercises[id]) return false;
    const def = catalogExercises().find((e) => e.id === id);
    if (!def) throw new Error(`No exercise ${id}`);
    state.exercises[id] = { ...def, restSec: state.settings.restDefaults[def.role] };
    return true;
  }

  /** "Name", or "Name 2", "Name 3"… when a routine already has it. */
  function freeRoutineName(base: string): string {
    const taken = new Set(state.routines.map((r) => r.name));
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
    return name;
  }

  function minutes(w: Workout): number {
    return Math.round(((w.endedAt ?? w.lastActivityAt) - w.startedAt) / 60000);
  }

  return {
    // stretching: fixed plans and their timed steps; nothing about a session is stored
    stretchAreas,
    stretchPlan,
    stretchAreaFor,
    stretchSteps,
    stretchSeconds,

    home() {
      const w = current();
      const next = nextRoutine();
      // per-exercise muscles in list order; each set counts 1 for a primary muscle, 0.5 for a secondary one
      const exercises = next.blocks.flatMap((b) =>
        b.exerciseIds.map((id) => {
          const e = exercise(id);
          return { id: e.id, name: e.name, sets: e.sets, primary: [...(e.muscles?.primary ?? [])], secondary: [...(e.muscles?.secondary ?? [])] };
        }),
      );
      const muscleLoad: Partial<Record<Muscle, number>> = {};
      for (const e of exercises) {
        for (const m of e.primary) muscleLoad[m] = (muscleLoad[m] ?? 0) + e.sets;
        for (const m of e.secondary) muscleLoad[m] = (muscleLoad[m] ?? 0) + e.sets * 0.5;
      }
      return {
        next: {
          id: next.id,
          name: next.name,
          preview: next.blocks.flatMap((b) => b.exerciseIds.map((id) => exercise(id).name)),
          exercises,
          muscleLoad,
        },
        inProgress: w ? { routineName: routine(w.routineId).name, setsLogged: w.sets.length } : null,
      };
    },

    routines(): Routine[] {
      return state.routines;
    },

    exercises(): Exercise[] {
      return Object.values(state.exercises);
    },

    exerciseChoices,

    place,
    gearAt,

    setPlace,

    placeOf(workoutId: string): Place {
      const w = live().find((x) => x.id === workoutId);
      return w ? placeOfWorkout(w) : "home";
    },

    /** Correct where a workout was done. For the one in progress this also changes where you are now. */
    setWorkoutPlace(workoutId: string, p: Place) {
      const w = live().find((x) => x.id === workoutId);
      if (!w) throw new Error(`No workout ${workoutId}`);
      if (w.status === "in-progress") return setPlace(p);
      if (placeOfWorkout(w) === p) return;
      w.place = p;
      edited(w);
      save();
    },

    toggleGear(p: Place, gear: Gear) {
      const have = gearAt(p);
      const next = have.includes(gear) ? have.filter((g) => g !== gear) : [...have, gear];
      state.settings = { ...state.settings, gear: { ...state.settings.gear, [p]: next } };
      save();
    },

    /** exerciseChoices() with what each one needs; the ones you can do at the place come first. */
    pickList(p: Place = place()): { exercise: Exercise; need: GearNeed; ready: boolean }[] {
      const have = gearAt(p);
      const all = exerciseChoices().map((exercise) => {
        const need = gearOf(exercise);
        return { exercise, need, ready: canDo(need, have) };
      });
      return [...all.filter((x) => x.ready), ...all.filter((x) => !x.ready)];
    },

    /** Bring a built-in exercise into the library so a routine or a swap can use it. Already there: no change. */
    ensureExercise(id: string) {
      if (bringIn(id)) save();
    },

    equipment,

    settings(): Settings {
      return state.settings;
    },

    updateSettings(patch: Partial<Settings>) {
      state.settings = { ...state.settings, ...patch };
      save();
    },

    /** Close a workout left idle too long. Call when the app comes back to the foreground. */
    checkIdle() {
      autoClose();
      save();
    },

    startWorkout(routineId?: string): Workout {
      autoClose();
      if (current()) throw new Error("A workout is already in progress");
      const r = routine(routineId ?? nextRoutine().id);
      const now = clock.now();
      const w: Workout = { id: newId(now), routineId: r.id, startedAt: now, lastActivityAt: now, status: "in-progress", sets: [], skipped: [], swaps: {}, place: place() };
      state.workouts.push(w);
      save();
      return w;
    },

    /** Back out of a workout just started, before any set is logged, so another routine can be picked. Kept as a tombstone so it syncs. */
    cancelWorkout() {
      const w = requireCurrent();
      if (w.sets.length) throw new Error("Sets are already logged; finish the workout instead");
      w.deleted = true;
      edited(w);
      save();
    },

    workoutView(): WorkoutView | null {
      const w = current();
      if (!w) return null;
      const r = routine(w.routineId);
      const past = pastFor(w);
      const p = placeOfWorkout(w);
      const eq = equipment(p);
      const elsewhere = past.filter((x) => placeOfWorkout(x) !== p);
      let rampDone = !state.settings.rampUpSets;
      const blocks = r.blocks.map((b) => ({
        superset: b.exerciseIds.length > 1,
        exercises: b.exerciseIds.map((origId): ExerciseView => {
          const swapId = w.swaps[origId];
          const ex = exercise(swapId ?? origId);
          const counted = pastAt(ex, p, past);
          const target = targetFor(ex, eq, counted);
          const last = lastTime(ex, eq, counted);
          const skipped = w.skipped.includes(origId);
          let rampUp: ExerciseView["rampUp"] = [];
          if (!rampDone && !skipped && ladderFor(ex, eq).length > 1) {
            rampUp = rampUpFor(ex, eq, target);
            // an exercise at the bottom of its ladder (e.g. a vest push-up with no bars) has nothing to ramp up to
            rampDone = rampUp.length > 0;
          }
          const logged = w.sets.filter((s) => s.exerciseId === ex.id);
          const working = logged.filter((s) => !s.warmup).length;
          return {
            exercise: ex,
            swappedFrom: swapId ? origId : null,
            skipped,
            target,
            last,
            logged,
            rampUp,
            done: skipped || working >= target.sets,
            firstHere: MACHINES.includes(ex.loadKind) && !last && !!lastTime(ex, eq, elsewhere),
          };
        }),
      }));
      return { workout: w, routine: r, warmup: state.settings.warmupChecklist ? r.warmup : [], blocks };
    },

    /** Log a set in the current workout. Returns how long to rest, or null when no rest is due yet (mid-superset, warm-up). */
    logSet(exerciseId: string, entry: { load: LoadValue; amount: number; warmup?: boolean }): { restSec: number | null; set: SetLog } {
      const w = requireCurrent();
      const ex = exercise(exerciseId);
      const origId = Object.entries(w.swaps).find(([, rep]) => rep === exerciseId)?.[0];
      const set: SetLog = { id: newId(clock.now()), exerciseId, load: entry.load, amount: entry.amount, warmup: !!entry.warmup, at: clock.now() };
      if (origId) set.swappedFor = origId;
      w.sets.push(set);
      touch(w);
      save();
      if (set.warmup) return { restSec: null, set };
      const b = blockOf(routine(w.routineId), w, exerciseId);
      if (b && b.exerciseIds.length > 1) {
        // in a superset, rest waits while a later exercise in the group still has sets to do
        const actual = b.exerciseIds.map((id) => ({ orig: id, id: w.swaps[id] ?? id }));
        const pos = actual.findIndex((a) => a.id === exerciseId);
        const laterOpen = actual.slice(pos + 1).some((a) => {
          if (w.skipped.includes(a.orig)) return false;
          const done = w.sets.filter((s) => s.exerciseId === a.id && !s.warmup).length;
          return done < exercise(a.id).sets;
        });
        if (laterOpen) return { restSec: null, set };
      }
      return { restSec: ex.restSec, set };
    },

    editSet(setId: string, patch: { load?: LoadValue; amount?: number; warmup?: boolean }) {
      const { w, i } = findSet(setId);
      w.sets[i] = { ...w.sets[i]!, ...patch };
      edited(w);
      save();
    },

    /** Add a set to a finished or incomplete workout, for filling in a workout afterwards. */
    addSet(workoutId: string, exerciseId: string, entry: { load: LoadValue; amount: number; warmup?: boolean }): SetLog {
      const w = live().find((x) => x.id === workoutId);
      if (!w) throw new Error(`No workout ${workoutId}`);
      if (w.status === "in-progress") throw new Error("Use logSet for the workout in progress");
      exercise(exerciseId);
      const at = w.sets.reduce((m, s) => Math.max(m, s.at), w.startedAt);
      const set: SetLog = { id: newId(clock.now()), exerciseId, load: entry.load, amount: entry.amount, warmup: !!entry.warmup, at };
      w.sets.push(set);
      edited(w);
      save();
      return set;
    },

    /** Record a workout that happened earlier and wasn't logged. It starts empty; add sets with addSet. */
    logPastWorkout(routineId: string, startedAt: number, minutes: number, at: Place = place()): string {
      const now = clock.now();
      if (startedAt > now) throw new Error("That time is in the future");
      if (!(minutes >= 0)) throw new Error("The duration can't be negative");
      routine(routineId);
      const endedAt = startedAt + minutes * 60000;
      const w: Workout = { id: newId(now), routineId, startedAt, lastActivityAt: endedAt, endedAt, status: "finished", sets: [], skipped: [], swaps: {}, place: at, updatedAt: now };
      insertSorted(w);
      save();
      return w.id;
    },

    deleteSet(setId: string) {
      const { w, i } = findSet(setId);
      const [set] = w.sets.splice(i, 1);
      edited(w);
      save();
      return { workoutId: w.id, set: set!, index: i };
    },

    /** Put back a set removed by deleteSet, in its old position. Does nothing if it is already back. */
    restoreSet(d: { workoutId: string; set: SetLog; index: number }) {
      const w = live().find((x) => x.id === d.workoutId);
      if (!w) throw new Error(`No workout ${d.workoutId}`);
      if (w.sets.some((s) => s.id === d.set.id)) return;
      w.sets.splice(Math.min(d.index, w.sets.length), 0, structuredClone(d.set));
      edited(w);
      save();
    },

    /** Remove a finished or incomplete workout from history. It stays as a tombstone so the deletion syncs. */
    deleteWorkout(id: string) {
      const w = live().find((x) => x.id === id);
      if (!w) throw new Error(`No workout ${id}`);
      if (w.status === "in-progress") throw new Error("Finish the workout in progress first");
      w.deleted = true;
      w.sets = [];
      w.skipped = [];
      w.swaps = {};
      edited(w);
      save();
    },

    skipExercise(exerciseId: string) {
      const w = requireCurrent();
      if (!w.skipped.includes(exerciseId)) w.skipped.push(exerciseId);
      touch(w);
      save();
    },

    unskipExercise(exerciseId: string) {
      const w = requireCurrent();
      w.skipped = w.skipped.filter((id) => id !== exerciseId);
      touch(w);
      save();
    },

    swapExercise(exerciseId: string, replacementId: string) {
      const w = requireCurrent();
      exercise(replacementId);
      if (replacementId === exerciseId) delete w.swaps[exerciseId];
      else w.swaps[exerciseId] = replacementId;
      touch(w);
      save();
    },

    finishWorkout(): Summary {
      const w = requireCurrent();
      w.status = "finished";
      w.endedAt = clock.now();
      edited(w);
      save();
      const r = routine(w.routineId);
      const ids = [...new Set(w.sets.filter((s) => !s.warmup && !s.swappedFor).map((s) => s.exerciseId))];
      const after = live();
      const p = placeOfWorkout(w);
      const movedUp = ids.filter((id) => targetFor(exercise(id), equipment(p), pastAt(exercise(id), p, after)).movedUp).map((id) => exercise(id).name);
      return { routineName: r.name, workingSets: w.sets.filter((s) => !s.warmup).length, minutes: minutes(w), movedUp };
    },

    history(): HistoryItem[] {
      return live()
        .filter((w) => w.status !== "in-progress")
        .sort((a, b) => b.startedAt - a.startedAt)
        .map((w) => ({
          id: w.id,
          routineName: state.routines.find((r) => r.id === w.routineId)?.name ?? "Deleted routine",
          startedAt: w.startedAt,
          minutes: minutes(w),
          status: w.status,
          workingSets: w.sets.filter((s) => !s.warmup).length,
          place: placeOfWorkout(w),
        }));
    },

    workout(id: string): Workout | null {
      return live().find((w) => w.id === id) ?? null;
    },

    exercise,

    targetFor(exerciseId: string, p: Place = place()): Target {
      const ex = exercise(exerciseId);
      return targetFor(ex, equipment(p), pastAt(ex, p, pastFor(current() ?? undefined)));
    },

    labelFor(exerciseId: string, load: LoadValue) {
      return labelFor(exercise(exerciseId), state.equipment, load);
    },

    /** One point per finished workout that did the exercise; with a place, only the workouts done there. */
    progress,

    /** Both places when an exercise whose weights differ by place has progress in each, so the chart can offer a switch; else none. */
    progressPlaces(exerciseId: string): Place[] {
      if (!PER_PLACE.includes(exercise(exerciseId).loadKind)) return [];
      const places: Place[] = ["home", "gym"];
      return places.every((p) => progress(exerciseId, p).length) ? places : [];
    },

    // --- routine and exercise editing ---

    addRoutine(name: string): string {
      const id = newId(clock.now());
      state.routines.push({ id, name, blocks: [], warmup: [] });
      save();
      return id;
    },

    routinePresets(): (Preset & { names: string[] })[] {
      const lib = new Map([...starterExercises(), ...catalogExercises(), ...Object.values(state.exercises)].map((e) => [e.id, e.name]));
      return PRESETS.map((p) => ({ ...p, names: p.blocks.map((b) => b.map((id) => lib.get(id) ?? id).join(" + ")) }));
    },

    /** Add a preset as a new routine at the end of the rotation, bringing in any exercises the library lacks. */
    addRoutineFromPreset(presetId: string): string {
      const p = PRESETS.find((x) => x.id === presetId);
      if (!p) throw new Error(`No preset ${presetId}`);
      const known = new Map([...starterExercises(), ...catalogExercises()].map((e) => [e.id, e]));
      for (const id of p.blocks.flat()) {
        if (!state.exercises[id]) {
          const def = known.get(id);
          if (!def) throw new Error(`No exercise ${id}`);
          state.exercises[id] = { ...def, restSec: state.settings.restDefaults[def.role] };
        }
      }
      const name = freeRoutineName(p.name);
      const id = newId(clock.now());
      state.routines.push({ id, name, blocks: p.blocks.map((b) => ({ exerciseIds: [...b] })), warmup: [...p.warmup] });
      save();
      return id;
    },

    /** What an import code would add, matched against your exercises. Changes nothing. */
    previewImport(data: unknown): ImportPreview {
      const imp = parseImport(data);
      const matches = matchExercises(imp.exercises, exerciseChoices());
      return {
        routineName: imp.routineName,
        warmup: imp.warmup,
        items: imp.exercises.map((e, i) => {
          const m = matches[i];
          return {
            key: e.key,
            name: e.name,
            match: m ? { id: m.id, name: m.name } : null,
            draft: { loadKind: e.loadKind, measure: e.measure, role: e.role, ...draftNumbers(e, state.settings.restDefaults[e.role]) },
            needsReview: e.needsReview,
            hasImage: !!e.image,
          };
        }),
      };
    },

    /**
     * Add an imported video as a routine, in one save. A matched exercise keeps its numbers and history and only
     * gains the video's cues, mistakes and source. Screenshots are handed back for the UI to keep.
     */
    applyImport(data: unknown, choices: ImportChoices): ImportResult {
      const imp = parseImport(data);
      const matches = matchExercises(imp.exercises, exerciseChoices());
      const images: ImportResult["images"] = [];
      const ids = imp.exercises.map((e, i) => {
        const choice = choices.items[i];
        const match = choice?.asNew ? null : matches[i];
        const video = {
          ...(e.cues.length && { videoCues: e.cues }),
          ...(e.mistakes.length && { mistakes: e.mistakes }),
          ...(imp.source && { source: { ...imp.source, ...(e.tStart !== null && { tStart: e.tStart }) } }),
        };
        let id: string;
        if (match) {
          id = match.id;
          bringIn(id);
          state.exercises[id] = { ...exercise(id), ...video };
        } else {
          id = newId(clock.now());
          const numbers = draftNumbers({ ...e, ...choice }, state.settings.restDefaults[e.role]);
          state.exercises[id] = { id, name: e.name, loadKind: e.loadKind, measure: e.measure, ...numbers, role: e.role, muscles: e.muscles, startLoad: 0, cues: [], ...video };
        }
        if (e.image) images.push({ exerciseId: id, dataUrl: e.image });
        return id;
      });
      const routineId = newId(clock.now());
      const name = freeRoutineName(choices.routineName.trim() || imp.routineName);
      state.routines.push({ id: routineId, name, blocks: ids.map((id) => ({ exerciseIds: [id] })), warmup: [...imp.warmup] });
      save();
      return { routineId, images };
    },

    renameRoutine(id: string, name: string) {
      Object.assign(routine(id), edit.rename(routine(id), name));
      save();
    },

    deleteRoutine(id: string) {
      if (state.routines.length <= 1) throw new Error("Keep at least one routine");
      state.routines = state.routines.filter((r) => r.id !== id);
      save();
    },

    moveRoutine(id: string, dir: -1 | 1) {
      const i = state.routines.findIndex((r) => r.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= state.routines.length) return;
      [state.routines[i], state.routines[j]] = [state.routines[j]!, state.routines[i]!];
      save();
    },

    setWarmup(id: string, items: string[]) {
      Object.assign(routine(id), edit.setWarmup(routine(id), items));
      save();
    },

    addToRoutine(routineId: string, exerciseId: string) {
      exercise(exerciseId);
      Object.assign(routine(routineId), edit.addExercise(routine(routineId), exerciseId));
      save();
    },

    removeFromRoutine(routineId: string, exerciseId: string) {
      Object.assign(routine(routineId), edit.removeExercise(routine(routineId), exerciseId));
      save();
    },

    moveBlock(routineId: string, index: number, dir: -1 | 1) {
      Object.assign(routine(routineId), edit.moveBlock(routine(routineId), index, dir));
      save();
    },

    /** Merge a block with the one after it into a superset, if the result has at most 3 exercises. */
    groupWithNext(routineId: string, index: number) {
      Object.assign(routine(routineId), edit.groupWithNext(routine(routineId), index));
      save();
    },

    ungroup(routineId: string, index: number) {
      Object.assign(routine(routineId), edit.ungroup(routine(routineId), index));
      save();
    },

    /** Replace a routine's name, exercises and warm-up in one save (the editor's draft). */
    saveRoutine(id: string, draft: { name: string; blocks: Block[]; warmup: string[] }) {
      const r = routine(id);
      const name = draft.name.trim();
      if (!name) throw new Error("A routine needs a name");
      for (const b of draft.blocks) {
        if (!b.exerciseIds.length) throw new Error("A block can't be empty");
        if (b.exerciseIds.length > edit.MAX_SUPERSET) throw new Error(`A superset holds at most ${edit.MAX_SUPERSET} exercises`);
        for (const e of b.exerciseIds) exercise(e);
      }
      r.name = name;
      r.blocks = draft.blocks.map((b) => ({ exerciseIds: [...b.exerciseIds] }));
      r.warmup = draft.warmup.filter((s) => s.trim());
      save();
    },

    addExercise(def: Omit<Exercise, "id" | "restSec"> & { restSec?: number }): string {
      const id = newId(clock.now());
      state.exercises[id] = { ...def, id, restSec: def.restSec ?? state.settings.restDefaults[def.role] };
      save();
      return id;
    },

    updateExercise(id: string, patch: Partial<Omit<Exercise, "id">>) {
      state.exercises[id] = { ...exercise(id), ...patch, id };
      save();
    },

    /**
     * The gym only has its own dumbbells, cable stack, barbell and leg machines; everything else is the same
     * gear as at home. Leg machines merge one by one, so a patch for one leaves the others as they are.
     */
    updateEquipment(patch: Partial<State["equipment"]>, p: Place = "home") {
      const { dumbbell, cableStack, barbell, machines } = patch;
      if (p === "home") {
        state.equipment = { ...state.equipment, ...patch, ...(machines && { machines: { ...state.equipment.machines, ...machines } }) };
      } else {
        if (!dumbbell && !cableStack && !barbell && !machines) return;
        const own = state.settings.gymWeights;
        state.settings = { ...state.settings, gymWeights: { ...own, ...(dumbbell && { dumbbell }), ...(cableStack && { cableStack }), ...(barbell && { barbell }), ...(machines && { machines: { ...own?.machines, ...machines } }) } };
      }
      save();
    },

    /** The whole state as a plain object; backup.ts turns it into text the user can keep somewhere safe. */
    backupData() {
      return { app: "workout-app", backupVersion: 1, exportedAt: clock.now(), state };
    },

    /** Check a decoded backup and say what is in it, without changing anything. */
    readBackup(data: unknown) {
      const { state: _s, ...info } = parseBackup(data);
      return info;
    },

    /** Merge a backup in: config is replaced, backup workouts come back, newer workouts on the phone stay. */
    restoreBackup(data: unknown) {
      if (current()) throw new Error("Finish the workout in progress first");
      const { state: b } = parseBackup(data);
      const now = clock.now();
      const byId = new Map(state.workouts.map((w) => [w.id, w]));
      for (const w of b.workouts) {
        if (w.deleted) continue;
        const back: Workout = { ...structuredClone(w), updatedAt: now };
        if (back.status === "in-progress") {
          back.status = "incomplete";
          back.endedAt = back.lastActivityAt;
        }
        byId.set(back.id, back);
      }
      const { workouts: _w, ...config } = structuredClone(b);
      const workouts = [...byId.values()].sort((x, y) => x.startedAt - y.startedAt);
      // a backup made before places existed must not wipe the ones set on this phone
      const { place: myPlace, gear: myGear, gymWeights: myWeights } = state.settings;
      // nor one made before barbells and leg machines wipe their weights
      const { barbell: myBarbell, machines: myMachines } = state.equipment;
      state = { ...config, workouts };
      if (!state.equipment.barbell && myBarbell) state.equipment.barbell = structuredClone(myBarbell);
      if (!state.equipment.machines && myMachines) state.equipment.machines = structuredClone(myMachines);
      if (!state.settings.place && myPlace) state.settings.place = myPlace;
      if (!state.settings.gear && myGear) state.settings.gear = structuredClone(myGear);
      if (!state.settings.gymWeights && myWeights) state.settings.gymWeights = structuredClone(myWeights);
      else if (myWeights?.barbell || myWeights?.machines) {
        const theirs = state.settings.gymWeights!;
        if (!theirs.barbell && myWeights.barbell) theirs.barbell = structuredClone(myWeights.barbell);
        if (!theirs.machines && myWeights.machines) theirs.machines = structuredClone(myWeights.machines);
      }
      fillStarterInfo();
      save();
    },

    /** Raw state, for sync and debugging. */
    snapshot(): State {
      return state;
    },

    replaceState(next: State) {
      state = next;
      fillStarterInfo();
      autoClose();
      save();
    },

    _mutate(fn: (s: State) => void) {
      fn(state);
      save();
    },
  };
}
