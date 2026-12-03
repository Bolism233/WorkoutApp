import { ladderFor } from "./ladder";
import { labelFor, lastTime, rampUpFor, targetFor, workingSets, type LastTime, type Target } from "./progression";
import { PRESETS, STARTER_INFO, catalogExercises, seedState, starterExercises, type Preset } from "./seed";
import type { Block, Clock, Exercise, LoadValue, Routine, SetLog, Settings, State, Store, Workout } from "./types";

export const AUTO_CLOSE_MS = 12 * 3600_000;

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

/** An error whose English text doubles as the translation key; the UI shows t(key, params). */
export class BackupError extends Error {
  key: string;
  params: Record<string, string | number>;
  constructor(key: string, params: Record<string, string | number> = {}) {
    super(key.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)));
    this.name = "BackupError";
    this.key = key;
    this.params = params;
  }
}

const BACKUP_PREFIX = "WKBK1:";

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

const PARTIAL = "Only part of the backup was pasted. Copy it again and paste the whole text.";

function notABackup(text: string): BackupError {
  const t = text.trim();
  return new BackupError("That doesn't look like a backup. It starts with: {start}", { start: t.length > 30 ? t.slice(0, 30) + "…" : t });
}

function readBackupData(text: string): any {
  if (!text.trim()) throw new BackupError("Nothing was pasted.");
  const squeezed = text.replace(/[\s\u00a0\u200b-\u200f\u2028\u2029\u2060\ufeff]/g, "");
  const at = squeezed.indexOf(BACKUP_PREFIX);
  if (at >= 0) {
    const m = /^([A-Za-z0-9+/=]*):([0-9a-f]{8})/.exec(squeezed.slice(at + BACKUP_PREFIX.length));
    const body = m?.[1] ?? "";
    if (!m || fnv1a(body) !== m[2]) throw new BackupError(PARTIAL);
    try {
      return JSON.parse(fromBase64(body));
    } catch {
      throw notABackup(text);
    }
  }
  // Older backups: plain JSON text.
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first < 0 || last < first) throw notABackup(text);
  const raw = text.slice(first, last + 1).replace(/[\r\n]/g, "");
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return JSON.parse(raw.replace(/[\u201c\u201d\u201e\u2033]/g, '"'));
    } catch {
      throw notABackup(text);
    }
  }
}

function parseBackup(text: string) {
  const data: any = readBackupData(text);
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

  function minutes(w: Workout): number {
    return Math.round(((w.endedAt ?? w.lastActivityAt) - w.startedAt) / 60000);
  }

  return {
    home() {
      const w = current();
      const next = nextRoutine();
      return {
        next: { id: next.id, name: next.name, preview: next.blocks.flatMap((b) => b.exerciseIds.map((id) => exercise(id).name)) },
        inProgress: w ? { routineName: routine(w.routineId).name, setsLogged: w.sets.length } : null,
      };
    },

    routines(): Routine[] {
      return state.routines;
    },

    exercises(): Exercise[] {
      return Object.values(state.exercises);
    },

    equipment() {
      return state.equipment;
    },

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
      const w: Workout = { id: newId(now), routineId: r.id, startedAt: now, lastActivityAt: now, status: "in-progress", sets: [], skipped: [], swaps: {} };
      state.workouts.push(w);
      save();
      return w;
    },

    workoutView(): WorkoutView | null {
      const w = current();
      if (!w) return null;
      const r = routine(w.routineId);
      const past = pastFor(w);
      let rampDone = !state.settings.rampUpSets;
      const blocks = r.blocks.map((b) => ({
        superset: b.exerciseIds.length > 1,
        exercises: b.exerciseIds.map((origId): ExerciseView => {
          const swapId = w.swaps[origId];
          const ex = exercise(swapId ?? origId);
          const target = targetFor(ex, state.equipment, past);
          const skipped = w.skipped.includes(origId);
          let rampUp: ExerciseView["rampUp"] = [];
          if (!rampDone && !skipped && ladderFor(ex.loadKind, state.equipment).length > 1) {
            rampUp = rampUpFor(ex, state.equipment, target);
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
            last: lastTime(ex, state.equipment, past),
            logged,
            rampUp,
            done: skipped || working >= target.sets,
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
    logPastWorkout(routineId: string, startedAt: number, minutes: number): string {
      const now = clock.now();
      if (startedAt > now) throw new Error("That time is in the future");
      if (!(minutes >= 0)) throw new Error("The duration can't be negative");
      routine(routineId);
      const endedAt = startedAt + minutes * 60000;
      const w: Workout = { id: newId(now), routineId, startedAt, lastActivityAt: endedAt, endedAt, status: "finished", sets: [], skipped: [], swaps: {}, updatedAt: now };
      insertSorted(w);
      save();
      return w.id;
    },

    deleteSet(setId: string) {
      const { w, i } = findSet(setId);
      w.sets.splice(i, 1);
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
      const movedUp = ids.filter((id) => targetFor(exercise(id), state.equipment, after).movedUp).map((id) => exercise(id).name);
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
        }));
    },

    workout(id: string): Workout | null {
      return live().find((w) => w.id === id) ?? null;
    },

    exercise,

    targetFor(exerciseId: string): Target {
      const w = current();
      return targetFor(exercise(exerciseId), state.equipment, pastFor(w ?? undefined));
    },

    labelFor(exerciseId: string, load: LoadValue) {
      return labelFor(exercise(exerciseId), state.equipment, load);
    },

    progress(exerciseId: string): ProgressPoint[] {
      const ex = exercise(exerciseId);
      const eq = state.equipment;
      return live()
        .filter((w) => w.status !== "in-progress")
        .sort((a, b) => a.startedAt - b.startedAt)
        .flatMap((w) => {
          const sets = workingSets(w.sets, exerciseId);
          if (!sets.length) return [];
          const top = sets.reduce((m, s) => (s.load > m.load || (s.load === m.load && s.amount > m.amount) ? s : m));
          const y =
            ex.loadKind === "cable" || ex.loadKind === "dumbbell" ? top.load
            : ex.loadKind === "vest" ? top.load * eq.vest.barLb
            : ex.loadKind === "band" ? top.load
            : top.amount;
          return [{ at: w.startedAt, load: top.load, loadLabel: labelFor(ex, eq, top.load), best: top.amount, y }];
        })
        .map((p, _i, all) => (all.every((q) => q.load === all[0]!.load) && ex.loadKind !== "bodyweight" ? { ...p, y: p.best, byAmount: true } : p));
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
      const taken = new Set(state.routines.map((r) => r.name));
      let name = p.name;
      for (let n = 2; taken.has(name); n++) name = `${p.name} ${n}`;
      const id = newId(clock.now());
      state.routines.push({ id, name, blocks: p.blocks.map((b) => ({ exerciseIds: [...b] })), warmup: [...p.warmup] });
      save();
      return id;
    },

    renameRoutine(id: string, name: string) {
      routine(id).name = name;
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
      routine(id).warmup = items.filter((s) => s.trim());
      save();
    },

    addToRoutine(routineId: string, exerciseId: string) {
      exercise(exerciseId);
      routine(routineId).blocks.push({ exerciseIds: [exerciseId] });
      save();
    },

    removeFromRoutine(routineId: string, exerciseId: string) {
      const r = routine(routineId);
      r.blocks = r.blocks.map((b) => ({ exerciseIds: b.exerciseIds.filter((id) => id !== exerciseId) })).filter((b) => b.exerciseIds.length);
      save();
    },

    moveBlock(routineId: string, index: number, dir: -1 | 1) {
      const b = routine(routineId).blocks;
      const j = index + dir;
      if (index < 0 || j < 0 || index >= b.length || j >= b.length) return;
      [b[index], b[j]] = [b[j]!, b[index]!];
      save();
    },

    /** Merge a block with the one after it into a superset, if the result has at most 3 exercises. */
    groupWithNext(routineId: string, index: number) {
      const b = routine(routineId).blocks;
      const a = b[index];
      const n = b[index + 1];
      if (!a || !n || a.exerciseIds.length + n.exerciseIds.length > 3) return;
      b.splice(index, 2, { exerciseIds: [...a.exerciseIds, ...n.exerciseIds] });
      save();
    },

    ungroup(routineId: string, index: number) {
      const b = routine(routineId).blocks;
      const a = b[index];
      if (!a || a.exerciseIds.length < 2) return;
      b.splice(index, 1, ...a.exerciseIds.map((id) => ({ exerciseIds: [id] })));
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

    updateEquipment(patch: Partial<State["equipment"]>) {
      state.equipment = { ...state.equipment, ...patch };
      save();
    },

    /** The whole state as text the user can keep somewhere safe. */
    exportBackup(): string {
      const json = JSON.stringify({ app: "workout-app", backupVersion: 1, exportedAt: clock.now(), state });
      const b64 = toBase64(json);
      return `${BACKUP_PREFIX}${b64}:${fnv1a(b64)}`;
    },

    /** Check pasted backup text and say what is in it, without changing anything. */
    readBackup(text: string) {
      const { state: _s, ...info } = parseBackup(text);
      return info;
    },

    /** Merge a backup in: config is replaced, backup workouts come back, newer workouts on the phone stay. */
    restoreBackup(text: string) {
      if (current()) throw new Error("Finish the workout in progress first");
      const { state: b } = parseBackup(text);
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
      state = { ...config, workouts };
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
