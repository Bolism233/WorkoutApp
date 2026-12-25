import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import type { Engine } from "../engine/engine";
import { STRETCH_FIGS, StretchFigure } from "./figure";
import { DEFAULT_HOLD_SEC, HOLD_OPTIONS, type StretchStep } from "../engine/stretch";
import { areaName, getLang, stretchCues, stretchName, t } from "./i18n";
import { tick, useEnter } from "./motion";
import { Body, PARTS, type Side } from "./musclemap";
import { Icon, Stepper } from "./parts";
import { buzz, createWakeLock } from "./platform";

/** The one thing remembered about stretching. Kept outside the app state: not synced, not in backups. */
const HOLD_KEY = "wk.stretch.hold.v1";
function loadHold(): number {
  try {
    const n = Number(localStorage.getItem(HOLD_KEY));
    return HOLD_OPTIONS.includes(n) ? n : DEFAULT_HOLD_SEC;
  } catch {
    return DEFAULT_HOLD_SEC;
  }
}
function saveHold(n: number) {
  try {
    localStorage.setItem(HOLD_KEY, String(n));
  } catch {
    /* storage unavailable: the choice lasts until the tab is left */
  }
}

const wake = createWakeLock();

type View = { name: "areas" } | { name: "plan" | "timer" | "done"; areaId: string };

type Label = { side: "left" | "right"; text: string; at: [number, number]; y: number; area: string };

/** Anatomy-chart labels, in the body diagram's coordinates (centre line x = 100). `at` is the dot on the muscle. */
const LABELS: Record<Side, Label[]> = {
  front: [
    { side: "right", text: "Neck", at: [105, 66], y: 58, area: "neck" },
    { side: "left", text: "Shoulders", at: [54, 92], y: 90, area: "shoulders" },
    { side: "right", text: "Chest", at: [118, 100], y: 104, area: "chest" },
    { side: "left", text: "Arms", at: [50, 135], y: 140, area: "arms" },
    { side: "right", text: "Core", at: [108, 160], y: 160, area: "lower-back" },
    { side: "left", text: "Hips", at: [93, 222], y: 214, area: "hips" },
    { side: "right", text: "Quads", at: [125, 245], y: 250, area: "quads" },
    { side: "left", text: "Calves", at: [76, 330], y: 330, area: "calves" },
  ],
  back: [
    { side: "right", text: "Neck", at: [108, 70], y: 58, area: "neck" },
    { side: "left", text: "Shoulders", at: [52, 95], y: 90, area: "shoulders" },
    { side: "right", text: "Upper back", at: [122, 100], y: 108, area: "upper-back" },
    { side: "left", text: "Arms", at: [50, 135], y: 140, area: "arms" },
    { side: "right", text: "Lower back", at: [105, 170], y: 168, area: "lower-back" },
    { side: "left", text: "Glutes", at: [82, 212], y: 210, area: "hips" },
    { side: "right", text: "Hamstrings", at: [125, 262], y: 262, area: "hamstrings" },
    { side: "left", text: "Calves", at: [74, 322], y: 325, area: "calves" },
  ],
};

/** A muscle group's name beside the body, with a leader line to it. Opens the area like the muscle does. */
function MapLabel({ label, name, open }: { label: Label; name: string; open: () => void }) {
  const { side, at: [x, y] } = label;
  const left = side === "left";
  return (
    <g
      class="st-lbl"
      role="button"
      tabIndex={0}
      aria-label={name}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
    >
      <rect x={left ? -54 : 182} y={label.y - 12} width="72" height="24" />
      <line x1={left ? 17 : 183} y1={label.y} x2={x} y2={y} />
      <circle cx={x} cy={y} r="2.2" />
      <text x={left ? 14 : 186} y={label.y} dy=".35em" text-anchor={left ? "end" : "start"}>{t(label.text)}</text>
    </g>
  );
}

/** Pick an area, look over its plan, then run it as a guided timer. */
export function Stretch({ engine }: { engine: Engine }) {
  const [view, setView] = useState<View>({ name: "areas" });
  const [hold, setHold] = useState(loadHold);
  const ref = useEnter<HTMLDivElement>(view.name, { y: 6, duration: 220 });
  useLayoutEffect(() => window.scrollTo(0, 0), [view.name]);

  const pickHold = (n: number) => {
    saveHold(n);
    setHold(n);
  };
  const minutes = (areaId: string) => Math.ceil(engine.stretchSeconds(areaId, hold) / 60);

  return (
    <div class="subpage" ref={ref}>
      {view.name === "areas" ? (
        <Areas engine={engine} open={(areaId) => setView({ name: "plan", areaId })} />
      ) : view.name === "plan" ? (
        <Plan engine={engine} areaId={view.areaId} hold={hold} setHold={pickHold} minutes={minutes(view.areaId)} back={() => setView({ name: "areas" })} start={() => setView({ name: "timer", areaId: view.areaId })} />
      ) : view.name === "timer" ? (
        <Timer engine={engine} areaId={view.areaId} hold={hold} end={() => setView({ name: "plan", areaId: view.areaId })} done={() => setView({ name: "done", areaId: view.areaId })} />
      ) : (
        <div class="card stack empty">
          <h1 class="stage-title">{t("All done")}</h1>
          <p>{t("{area} · {n} min", { area: areaName(engine.stretchPlan(view.areaId).area), n: minutes(view.areaId) })}</p>
          <button class="btn primary big" onClick={() => setView({ name: "areas" })}>{t("Back to stretches")}</button>
        </div>
      )}
    </div>
  );
}

function Areas({ engine, open }: { engine: Engine; open: (areaId: string) => void }) {
  const [side, setSide] = useState<Side>("front");
  const areas = engine.stretchAreas();
  const full = areas.find((a) => a.muscles.length === 0)!;
  return (
    <>
      <div>
        <div class="head"><h1>{t("Stretch")}</h1></div>
        <p class="sub">{t("Pick an area to loosen up.")}</p>
      </div>
      <div class="card st-map">
        <Body
          parts={PARTS[side]}
          cls={() => "mm"}
          label={side === "front" ? t("Front") : t("Back")}
          caption={false}
          onTap={(m) => open(engine.stretchAreaFor(m).id)}
          pad={92}
        >
          {LABELS[side].map((l) => (
            <MapLabel key={`${side}-${l.text}`} label={l} name={areaName(areas.find((a) => a.id === l.area)!)} open={() => open(l.area)} />
          ))}
        </Body>
        <div class="seg" role="group" aria-label={t("Body side")}>
          {(["front", "back"] as Side[]).map((s) => (
            <button key={s} type="button" class={`seg-opt ${side === s ? "on" : ""}`} aria-pressed={side === s} onClick={() => setSide(s)}>
              {s === "front" ? t("Front") : t("Back")}
            </button>
          ))}
        </div>
      </div>
      <button class="btn big" onClick={() => open(full.id)}>{areaName(full)}</button>
      <div class="grid2">
        {areas.filter((a) => a !== full).map((a) => (
          <button key={a.id} type="button" class="pick" onClick={() => open(a.id)}>{areaName(a)}</button>
        ))}
      </div>
    </>
  );
}

function Plan({ engine, areaId, hold, setHold, minutes, back, start }: { engine: Engine; areaId: string; hold: number; setHold: (n: number) => void; minutes: number; back: () => void; start: () => void }) {
  const { area, stretches } = engine.stretchPlan(areaId);
  const step = (d: number) => {
    const n = HOLD_OPTIONS[HOLD_OPTIONS.indexOf(hold) + d];
    if (n) setHold(n);
  };
  // Names that already say "stretch" (or 拉伸) don't get it a second time.
  const demo = (name: string, zhName: string) => {
    const q = getLang() === "zh"
      ? zhName.includes("拉伸") ? zhName : `${zhName} 拉伸`
      : /stretch/i.test(name) ? name : `${name} stretch`;
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  };
  return (
    <>
      <div class="head st-head">
        <button class="icon-btn" aria-label={t("Back to stretches")} onClick={back}><Icon name="back" /></button>
        <div>
          <h1>{areaName(area)}</h1>
          <p class="muted">{t("About {n} min", { n: minutes })}</p>
        </div>
      </div>
      <Stepper label={t("Hold each")} value={t("{n} s", { n: hold })} onDown={() => step(-1)} onUp={() => step(1)} />
      {stretches.map((s) => (
        <div key={s.id} class="card stack">
          {STRETCH_FIGS[s.id] && (
            <div class="st-fig"><StretchFigure id={s.id} /></div>
          )}
          <div>
            <div class="wu-name">{stretchName(s)}</div>
            <div class="muted">{t(s.sides ? "{n} s each side" : "{n} s", { n: hold })}</div>
          </div>
          <ul class="cues">{stretchCues(s).map((c) => <li key={c}>{c}</li>)}</ul>
          <a class="btn sm st-demo" href={demo(s.name, stretchName(s))} target="_blank" rel="noopener noreferrer">{t("Watch a demo video")}</a>
        </div>
      ))}
      <button class="btn primary big" onClick={start}>{t("Start")}</button>
    </>
  );
}

/** Where the timer is: the current step, when it ends, and, while paused, what was left of it. */
type Run = { index: number; endsAt: number; pausedLeft: number | null };

function Timer({ engine, areaId, hold, end, done }: { engine: Engine; areaId: string; hold: number; end: () => void; done: () => void }) {
  const [steps] = useState<StretchStep[]>(() => engine.stretchSteps(areaId, hold));
  const [now, setNow] = useState(() => Date.now());
  const [run, setRun] = useState<Run>(() => ({ index: 0, endsAt: Date.now() + steps[0]!.sec * 1000, pausedLeft: null }));
  const { stretches } = engine.stretchPlan(areaId);

  useEffect(() => {
    wake.on();
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearInterval(id);
      wake.off();
    };
  }, []);

  // Each step follows on from the last one's end time, so time spent asleep or in the background counts.
  useEffect(() => {
    if (run.pausedLeft !== null || now < run.endsAt) return;
    let { index, endsAt } = run;
    let ended = steps[index]!;
    while (index < steps.length && now >= endsAt) {
      ended = steps[index]!;
      index++;
      if (index < steps.length) endsAt += steps[index]!.sec * 1000;
    }
    if (ended.kind === "ready") tick();
    else buzz();
    if (index >= steps.length) done();
    else setRun({ index, endsAt, pausedLeft: null });
  }, [now, run]);

  const step = steps[run.index]!;
  const nth = stretches.findIndex((s) => s.id === step.stretchId);
  const stretch = stretches[nth]!;
  const msLeft = run.pausedLeft ?? Math.max(0, run.endsAt - now);
  const left = Math.ceil(msLeft / 1000);
  const paused = run.pausedLeft !== null;
  const C = 2 * Math.PI * 54;

  const jump = (index: number) => {
    const at = Date.now();
    const ms = steps[index]!.sec * 1000;
    setNow(at);
    setRun({ index, endsAt: at + ms, pausedLeft: paused ? ms : null });
  };
  const firstStep = (n: number) => steps.findIndex((s) => s.stretchId === stretches[n]!.id);
  const toggle = () => {
    const at = Date.now();
    setNow(at);
    setRun(paused ? { ...run, endsAt: at + run.pausedLeft!, pausedLeft: null } : { ...run, pausedLeft: Math.max(0, run.endsAt - at) });
  };

  const phase = step.kind === "ready" ? t(step.side === "right" ? "Switch sides" : "Get ready") : "";
  const sideText = step.side ? t(step.side === "left" ? "Left side" : "Right side") : "";

  return (
    <div class="st-timer">
      <div aria-live="polite">
        <p class="muted">{t("Stretch {a} of {b}", { a: nth + 1, b: stretches.length })}</p>
        <h1 class="stage-title">{stretchName(stretch)}</h1>
        <p class="sub">{sideText || "\u00a0"}</p>
      </div>
      {STRETCH_FIGS[stretch.id] && (
        <div class="st-fig">
          <StretchFigure key={stretch.id} id={stretch.id} mirror={step.side === "right"} hold={step.kind === "hold"} />
        </div>
      )}
      <div class={`rest-ring ${step.kind === "ready" ? "ready" : ""}`} role="timer">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="bgc" cx="60" cy="60" r="54" />
          <circle key={run.index} class="fg" cx="60" cy="60" r="54" stroke-dasharray={C} stroke-dashoffset={C * (1 - left / step.sec)} />
        </svg>
        <div class="rest-time">
          <b class="fig">{left}</b>
          <span class="sub">{paused ? t("Paused") : phase}</span>
        </div>
      </div>
      <div class="stack st-ctl">
        <button class="btn primary big" onClick={toggle}>{paused ? t("Resume") : t("Pause")}</button>
        <div class="grid3">
          <button class="btn" onClick={() => jump(firstStep(Math.max(0, nth - 1)))}>{t("Previous")}</button>
          <button class="btn" onClick={() => (nth + 1 < stretches.length ? jump(firstStep(nth + 1)) : done())}>{t("Skip")}</button>
          <button class="btn ghost" onClick={end}>{t("End")}</button>
        </div>
      </div>
      {/* below the controls, so the figure, clock and buttons share the first screen */}
      <ul class="cues">{stretchCues(stretch).map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
  );
}
