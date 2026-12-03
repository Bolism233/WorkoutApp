import type { Clock, State, Store, Workout } from "./types";

/** Everything except workouts: one online document, last write wins as a whole. */
export type Config = Omit<State, "workouts"> & { updatedAt: number };

export interface RemoteData {
  config: Config | null;
  workouts: Workout[];
}

/** The online database, as the sync needs it. One document for config, one per workout. */
export interface Remote {
  getAll(): Promise<RemoteData>;
  putConfig(c: Config): Promise<void>;
  putWorkout(w: Workout): Promise<void>;
}

/** What the sync remembers between visits: what it last pushed, and when config last changed here. */
interface Meta {
  configAt: number;
  pushed: Record<string, string>;
}

interface MetaStore {
  load(): Meta | null;
  save(m: Meta): void;
}

function configOf(s: State): Omit<Config, "updatedAt"> {
  const { workouts: _w, ...rest } = s;
  return rest;
}

/** Small, stable fingerprint of a record, so unchanged records are never re-sent. */
function fingerprint(v: unknown): string {
  const s = JSON.stringify(v);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return `${s.length}:${(h >>> 0).toString(36)}`;
}

/** Merge the local and online copies: per workout the latest activity wins; config goes to whichever side changed last. */
export function mergeStates(local: State, localConfigAt: number, remote: RemoteData): { state: State; configAt: number } {
  const byId = new Map<string, Workout>();
  for (const w of local.workouts) byId.set(w.id, w);
  const stamp = (w: Workout) => w.updatedAt ?? w.lastActivityAt;
  for (const w of remote.workouts) {
    const mine = byId.get(w.id);
    const tie = stamp(w) === stamp(mine ?? w);
    // on a tie a deletion beats a live copy, so a deleted record never comes back
    if (!mine || stamp(w) > stamp(mine) || (tie && w.deleted && !mine.deleted) || (tie && mine.status === "in-progress" && w.status !== "in-progress")) {
      byId.set(w.id, w);
    }
  }
  const workouts = [...byId.values()].sort((a, b) => a.startedAt - b.startedAt);
  // two phones can each have started a workout: keep the latest one going, close the others
  const open = workouts.filter((w) => w.status === "in-progress");
  for (const w of open.slice(0, -1)) {
    const i = workouts.indexOf(w);
    workouts[i] = { ...w, status: "incomplete", endedAt: w.lastActivityAt, updatedAt: Math.max(stamp(w), stamp(open.at(-1)!)) };
  }
  const useRemoteConfig = !!remote.config && remote.config.updatedAt > localConfigAt;
  if (useRemoteConfig) {
    const { updatedAt, ...cfg } = remote.config!;
    return { state: { ...cfg, workouts }, configAt: updatedAt };
  }
  return { state: { ...local, workouts }, configAt: localConfigAt };
}

export function createSyncedStore(opts: { local: Store; meta: MetaStore; remote: Remote | null; clock: Clock; schedule?: (fn: () => void) => void }) {
  const { local, remote, clock } = opts;
  const meta: Meta = opts.meta.load() ?? { configAt: 0, pushed: {} };
  const schedule = opts.schedule ?? ((fn: () => void) => setTimeout(fn, 800));
  let latest: State | null = null;
  let lastConfigPrint: string | null = null;
  let flushing: Promise<void> | null = null;
  let status: "local" | "synced" | "pending" | "offline" = remote ? "pending" : "local";
  const listeners = new Set<(s: typeof status) => void>();
  const setStatus = (s: typeof status) => {
    status = s;
    for (const l of listeners) l(s);
  };

  const saveMeta = () => opts.meta.save(meta);

  const store: Store = {
    load() {
      latest = local.load();
      if (latest) lastConfigPrint = fingerprint(configOf(latest));
      return latest;
    },
    save(s) {
      local.save(s);
      latest = s;
      const print = fingerprint(configOf(s));
      // the first save after a fresh seed isn't a user change, so it doesn't stamp the config
      if (lastConfigPrint !== null && print !== lastConfigPrint) {
        meta.configAt = clock.now();
        saveMeta();
      }
      lastConfigPrint = print;
      if (remote) schedule(() => void flush());
    },
  };

  async function pushChanges(s: State) {
    if (!remote) return;
    const cfg = configOf(s);
    const cfgPrint = fingerprint(cfg);
    if (meta.pushed.config !== cfgPrint) {
      await remote.putConfig({ ...cfg, updatedAt: meta.configAt });
      meta.pushed.config = cfgPrint;
      saveMeta();
    }
    for (const w of s.workouts) {
      const p = fingerprint(w);
      if (meta.pushed[`w:${w.id}`] === p) continue;
      await remote.putWorkout(w);
      meta.pushed[`w:${w.id}`] = p;
      saveMeta();
    }
  }

  async function flush(): Promise<void> {
    if (!remote || !latest) return;
    if (flushing) return flushing;
    flushing = (async () => {
      try {
        await pushChanges(latest!);
        setStatus("synced");
      } catch {
        setStatus("offline");
      } finally {
        flushing = null;
      }
    })();
    return flushing;
  }

  /** Fetch the online copy, merge it in, then push whatever the online copy is missing. */
  async function pull(engine: { snapshot(): State; replaceState(s: State): void }): Promise<void> {
    if (!remote) return;
    try {
      const data = await remote.getAll();
      const merged = mergeStates(engine.snapshot(), meta.configAt, data);
      meta.configAt = merged.configAt;
      // records that already match the online copy don't need sending again
      if (data.config) meta.pushed.config = fingerprint(configOf({ ...data.config, workouts: [] } as State));
      for (const w of data.workouts) meta.pushed[`w:${w.id}`] = fingerprint(w);
      saveMeta();
      lastConfigPrint = fingerprint(configOf(merged.state));
      engine.replaceState(merged.state);
      await flush();
    } catch {
      setStatus("offline");
    }
  }

  return {
    store,
    flush,
    pull,
    status: () => status,
    onStatus(fn: (s: typeof status) => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
