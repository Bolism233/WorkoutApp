import type { Remote, RemoteData, Config } from "../engine/sync";
import type { State, Store, Workout } from "../engine/types";
import { locale } from "./i18n";
import type { MediaRemote } from "./media";

/** localStorage key of the imported videos' screenshots; see media.ts. */
export const MEDIA_KEY = "wk.media.v1";

function lsStore<T>(key: string) {
  return {
    load(): T | null {
      try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    save(v: T) {
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        try {
          // screenshots can be fetched or imported again; workout data comes first
          localStorage.removeItem(MEDIA_KEY);
          localStorage.setItem(key, JSON.stringify(v));
        } catch {
          /* storage full or unavailable: the online copy still has it */
        }
      }
    },
  };
}

export const localStateStore: Store = lsStore<State>("wk.state.v1");
export const localMetaStore = lsStore<{ configAt: number; pushed: Record<string, string> }>("wk.sync.v1");

type Db = {
  doc(path: string): { get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>; set(d: Record<string, unknown>): Promise<void> };
  collection(path: string): { get(): Promise<{ docs: { exists: boolean; data(): Record<string, unknown> | undefined }[] }> };
};

declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("timeout")), ms);
    p.then((v) => (clearTimeout(t), res(v)), (e) => (clearTimeout(t), rej(e)));
  });
}

/** The artifact's private online database, or null when this view has none (signed out, opened outside Claude). */
export async function connectRemote(): Promise<(Remote & MediaRemote) | null> {
  try {
    if (!window.claude?.use) return null;
    const db = (await withTimeout(window.claude.use("db"), 10_000)) as Db | null;
    if (!db) return null;
    return {
      async getAll(): Promise<RemoteData> {
        const [cfg, ws] = await withTimeout(Promise.all([db.doc("config/main").get(), db.collection("workouts").get()]), 10_000);
        return {
          config: cfg.exists ? (cfg.data() as unknown as Config) : null,
          workouts: ws.docs.filter((d) => d.exists).map((d) => d.data() as unknown as Workout),
        };
      },
      async putConfig(c) {
        await withTimeout(db.doc("config/main").set(JSON.parse(JSON.stringify(c))), 10_000);
      },
      async putWorkout(w) {
        await withTimeout(db.doc(`workouts/${w.id}`).set(JSON.parse(JSON.stringify(w))), 10_000);
      },
      async getImages() {
        const all = await withTimeout(db.collection("media").get(), 20_000);
        return all.docs.filter((d) => d.exists).map((d) => d.data() as unknown as { exerciseId: string; dataUrl: string });
      },
      async putImage(exerciseId, dataUrl) {
        await withTimeout(db.doc(`media/${exerciseId}`).set({ exerciseId, dataUrl, updatedAt: Date.now() }), 10_000);
      },
    };
  } catch {
    return null;
  }
}

/** Keep the screen on during a workout. Re-acquired when the page becomes visible again. */
export function createWakeLock() {
  let sentinel: { release(): Promise<void> } | null = null;
  let wanted = false;
  async function acquire() {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
      if (wl && wanted && document.visibilityState === "visible") sentinel = await wl.request("screen");
    } catch {
      /* not allowed in this view */
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (wanted && document.visibilityState === "visible") void acquire();
  });
  return {
    on() {
      if (wanted) return;
      wanted = true;
      void acquire();
    },
    off() {
      wanted = false;
      void sentinel?.release().catch(() => {});
      sentinel = null;
    },
  };
}

export function buzz() {
  try {
    navigator.vibrate?.([220, 120, 220]);
  } catch {
    /* no vibration motor or not allowed */
  }
}

/** Build time of the running app, formatted for display; "dev" when not built by build.mjs. */
export function buildLabel(): string {
  const stamp = typeof __BUILD__ === "string" ? __BUILD__ : "dev";
  const d = new Date(stamp);
  if (Number.isNaN(d.getTime())) return stamp;
  return d.toLocaleString(locale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
