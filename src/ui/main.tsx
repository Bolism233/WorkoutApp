import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { createEngine, type Summary } from "../engine/engine";
import { createSyncedStore } from "../engine/sync";
import { guardLeave } from "./leave";
import { Icon, Toaster } from "./parts";
import { setLang, t as tr } from "./i18n";
import { connectMedia, pullMedia } from "./media";
import { EASE, reducedMotion, useEnter } from "./motion";
import { buzz, connectRemote, createWakeLock, localMetaStore, localStateStore } from "./platform";
import { History, Home, Routines, Setup } from "./screens";
import { Stretch } from "./stretch";
import { applyPalette, loadMode, loadPalette } from "./theme";
import { SummaryScreen, WorkoutScreen } from "./workout";
import "./styles.css";

const clock = { now: () => Date.now() };
let remoteResolve: (r: Awaited<ReturnType<typeof connectRemote>>) => void;
const lazyRemote = {
  ready: new Promise<Awaited<ReturnType<typeof connectRemote>>>((r) => (remoteResolve = r)),
};
// The online database arrives later (or never); the synced store starts local and pulls once it's there.
const synced = createSyncedStore({
  local: localStateStore,
  meta: localMetaStore,
  remote: {
    getAll: async () => {
      const r = await lazyRemote.ready;
      if (!r) throw new Error("no remote");
      return r.getAll();
    },
    putConfig: async (c) => {
      const r = await lazyRemote.ready;
      if (!r) throw new Error("no remote");
      return r.putConfig(c);
    },
    putWorkout: async (w) => {
      const r = await lazyRemote.ready;
      if (!r) throw new Error("no remote");
      return r.putWorkout(w);
    },
  },
  clock,
});
const engine = createEngine(synced.store, clock);
connectMedia(lazyRemote.ready);
const wake = createWakeLock();

const TABS = [
  ["today", "Today"],
  ["stretch", "Stretch"],
  ["history", "History"],
  ["routines", "Routines"],
  ["setup", "Setup"],
] as const;

function readHash(): string {
  const h = location.hash.replace("#", "");
  return ["today", "workout", "stretch", "history", "routines", "setup"].includes(h) ? h : "today";
}

function App() {
  const [, setV] = useState(0);
  const [route, setRoute] = useState(readHash());
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [syncStatus, setSyncStatus] = useState<string>("pending");
  const buzzed = useRef(false);
  const prevHash = useRef(location.hash);

  const refresh = () => setV((v) => v + 1);
  const run = (fn: () => void) => {
    try {
      fn();
    } finally {
      refresh();
    }
  };
  const go = (h: string) => {
    prevHash.current = `#${h}`;
    if (location.hash !== `#${h}`) location.hash = h;
    setRoute(h);
  };

  useEffect(() => {
    const onHash = () => {
      const next = location.hash;
      if (next === prevHash.current) return;
      // A screen with unsaved work may hold the move back; put the old address back without adding history.
      const held = guardLeave(() => {
        prevHash.current = next;
        history.replaceState(null, "", next || "#today");
        setRoute(readHash());
      });
      if (held) history.replaceState(null, "", prevHash.current || "#today");
    };
    addEventListener("hashchange", onHash);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") run(() => engine.checkIdle());
    });
    let noRemote = false;
    synced.onStatus((s) => setSyncStatus(noRemote ? "local" : s));
    connectRemote().then((r) => {
      remoteResolve(r);
      if (!r) {
        noRemote = true;
        return setSyncStatus("local");
      }
      // screenshots come after the workout data, so they never hold it up
      void synced.pull(engine).then(refresh).then(pullMedia).then(refresh);
    });
    return () => removeEventListener("hashchange", onHash);
  }, []);

  setLang(engine.settings());

  const inWorkout = !!engine.workoutView();
  useEffect(() => {
    if (inWorkout) wake.on();
    else wake.off();
  }, [inWorkout]);

  // rest timer tick
  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rest]);
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (rest && left === 0 && !buzzed.current) {
      buzzed.current = true;
      buzz();
      const t = setTimeout(closeRest, 8000);
      return () => clearTimeout(t);
    }
  }, [left, rest]);
  const startRest = (sec: number) => {
    buzzed.current = false;
    setNow(Date.now());
    setRest({ endsAt: Date.now() + sec * 1000, total: sec });
  };
  const restRef = useRef<HTMLDivElement>(null);
  const restShown = useRef(false);
  // slide the rest bar up when it first appears; later sets just restart the numbers
  useEffect(() => {
    if (rest && !restShown.current) {
      restShown.current = true;
      const reduce = reducedMotion();
      restRef.current?.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: reduce ? 150 : 320, easing: EASE.drawer });
    }
    if (!rest) restShown.current = false;
  }, [rest]);
  const closeRest = () => {
    const a = restRef.current?.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(16px)" }], { duration: 200, easing: EASE.out, fill: "forwards" });
    if (a) a.finished.then(() => setRest(null), () => setRest(null));
    else setRest(null);
  };
  const nudge = (d: number) => rest && setRest({ endsAt: Math.max(Date.now(), rest.endsAt + d * 1000), total: Math.max(rest.total, left + d) });

  let page;
  const r = route === "workout" && !inWorkout && !summary ? "today" : route;
  if (summary) page = <SummaryScreen s={summary} onDone={() => { setSummary(null); go("today"); }} />;
  else if (r === "workout") page = <WorkoutScreen engine={engine} run={run} rest={rest ? { left, total: rest.total, nudge, skip: closeRest } : null} onRest={startRest} onFinished={(s) => { setRest(null); setSummary(s); }} onCancel={() => go("today")} />;
  else if (r === "stretch") page = <Stretch engine={engine} />;
  else if (r === "history") page = <History engine={engine} run={run} />;
  else if (r === "routines") page = <Routines engine={engine} run={run} />;
  else if (r === "setup") page = <Setup engine={engine} run={run} syncStatus={syncStatus} />;
  else page = <Home engine={engine} run={run} go={go} />;

  const pageKey = summary ? "summary" : r;
  const pageRef = useEnter<HTMLElement>(pageKey, { y: 6, duration: 220 });
  const C = 2 * Math.PI * 22;
  const tabFor = r === "workout" ? "today" : r;
  return (
    <div class="app">
      <main ref={pageRef} class={`page ${rest && r !== "workout" ? "resting" : ""} ${r === "workout" && !summary ? "workout" : ""}`}>{page}</main>
      {rest && r !== "workout" && (
        <div class={`rest ${left === 0 ? "over" : ""}`} role="timer" aria-live="polite">
          <div class="in" ref={restRef}>
            <svg class="ring" viewBox="0 0 52 52" aria-hidden="true">
              <circle class="bgc" cx="26" cy="26" r="22" />
              <circle class="fg" cx="26" cy="26" r="22" stroke-dasharray={C} stroke-dashoffset={C * (1 - left / rest.total)} />
            </svg>
            <div>
              <div class="t">{left === 0 ? tr("Go") : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</div>
              <div class="l">{left === 0 ? tr("Rest over") : tr("Rest")}</div>
            </div>
            <div class="ctl">
              {left > 0 && <button class="icon-btn fig" onClick={() => nudge(-15)}>−15</button>}
              {left > 0 && <button class="icon-btn fig" onClick={() => nudge(15)}>+15</button>}
              <button class="btn sm" onClick={closeRest}>{left === 0 ? tr("Close") : tr("Skip")}</button>
            </div>
          </div>
        </div>
      )}
      <Toaster raised={!!rest && r !== "workout"} />
      <div class="tabs">
        <nav>
          {TABS.map(([k, n]) => (
            <a key={k} href={`#${k === "today" && inWorkout ? "workout" : k}`} aria-current={tabFor === k ? "page" : undefined} onClick={(e) => {
              e.preventDefault();
              const target = k === "today" && inWorkout ? "workout" : k;
              const move = () => { setSummary(null); go(target); };
              if (target === r) move();
              else guardLeave(move);
            }}>
              <Icon name={k} />
              {tr(k === "today" && inWorkout ? "Workout" : n)}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}

applyPalette(loadPalette(), loadMode());
render(<App />, document.getElementById("app")!);
