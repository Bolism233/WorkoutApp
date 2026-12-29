import { Fragment } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { BackupError, decodeBackup, encodeBackup } from "../engine/backup";
import type { Engine } from "../engine/engine";
import * as edit from "../engine/routineEdit";
import { MAX_SUPERSET, sameContent } from "../engine/routineEdit";
import { barbellOf, ladderFor, machineOf, stepDown, stepUp } from "../engine/ladder";
import { gearOf } from "../engine/gear";
import { GEAR, LEG_MACHINES, MUSCLES, type LegMachine, type Exercise, type Gear, type GearNeed, type Routine, type LoadKind, type Measure, type Muscle, type Role, type Settings, type SetLog, type Place } from "../engine/types";
import { ExercisePicker } from "./picker";
import { GearTags, PlaceSwitch } from "./gear";
import { HowTo } from "./howto";
import { ImportSheet } from "./videoImport";
import { NextMap } from "./homemap";
import { guardLeave, registerLeaveGuard } from "./leave";
import { EASE, reducedMotion, useEnter } from "./motion";
import { Icon, Sheet, SheetAction, Stepper, dateLabel, setText, showToast } from "./parts";
import { MODES, PALETTES, PALETTE_IDS, applyPalette, currentRoles, loadMode, loadPalette, saveMode, savePalette, type Mode, type PaletteId } from "./theme";
import { buildLabel } from "./platform";
import { bandName, exName, exNameToSave, gearName, getLang, kindName, loadLabel, locale, muscleName, nameText, presetText, t, warmupStored, warmupText } from "./i18n";

type Run = (fn: () => void) => void;

// ---------- Today ----------

export function Home({ engine, run, go }: { engine: Engine; run: Run; go: (h: string) => void }) {
  const h = engine.home();
  const [pickOther, setPickOther] = useState(false);
  const recent = engine.history().slice(0, 3);
  const placeSwitch = (
    <div style={{ margin: "8px 0" }}>
      <PlaceSwitch value={engine.place()} onChange={(p) => run(() => engine.setPlace(p))} />
    </div>
  );
  return (
    <>
      <div class="head"><h1>{new Date().toLocaleDateString(locale(), { weekday: "long", month: "long", day: "numeric" })}</h1></div>
      {h.inProgress ? (
        <div class="card resume">
          <span class="label">{t("In progress")}</span>
          <div class="next"><h2>{nameText(h.inProgress.routineName)}</h2></div>
          <p class="sub" style={{ marginBottom: "16px" }}>{t("{n} sets logged so far", { n: h.inProgress.setsLogged })}</p>
          {placeSwitch}
          <button class="btn primary big" onClick={() => go("workout")}>{t("Resume workout")}</button>
        </div>
      ) : (
        <div class="card next">
          <span class="label">{t("Next in your rotation")}</span>
          <h2>{nameText(h.next.name)}</h2>
          <NextMap next={h.next} beforeStart={placeSwitch} onStart={() => run(() => { engine.startWorkout(); go("workout"); })} onOther={() => setPickOther(true)} />
        </div>
      )}
      {recent.length > 0 && (
        <div class="card">
          <span class="label">{t("Recent")}</span>
          <div class="stack">
            {recent.map((r) => (
              <div class="hist" key={r.id}>
                <span>{nameText(r.routineName)}</span>
                <span class="d fig">{dateLabel(r.startedAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {pickOther && (
        <Sheet title={t("Choose a routine")} onClose={() => setPickOther(false)}>
          {engine.routines().map((r) => (
            <button class="pick" key={r.id} onClick={() => run(() => { engine.startWorkout(r.id); setPickOther(false); go("workout"); })}>
              {nameText(r.name)}<small>{t("{n} exercises", { n: r.blocks.length })}</small>
            </button>
          ))}
        </Sheet>
      )}
    </>
  );
}

// ---------- History ----------

export function History({ engine, run }: { engine: Engine; run: Run }) {
  const [open, setOpen] = useState<string | null>(null);
  const [chartFor, setChartFor] = useState<string | null>(null);
  const [logPast, setLogPast] = useState(false);
  const items = engine.history();

  if (chartFor) return <ProgressView engine={engine} exerciseId={chartFor} onBack={() => setChartFor(null)} />;
  if (open) return <WorkoutDetail engine={engine} run={run} id={open} onBack={() => setOpen(null)} onChart={setChartFor} />;

  const tracked = engine.exercises().filter((e) => engine.progress(e.id).length > 0);
  return (
    <>
      <div class="head"><h1>{t("History")}</h1></div>
      <button class="btn" onClick={() => setLogPast(true)}><Icon name="plus" /> {t("Log a past workout")}</button>
      {logPast && <LogPastSheet engine={engine} run={run} onClose={() => setLogPast(false)} onLogged={setOpen} />}
      {items.length === 0 && <div class="card empty">{t("Finished workouts show up here.")}</div>}
      {tracked.length > 0 && (
        <div class="card">
          <span class="label">{t("Progress by exercise")}</span>
          <div class="stack">
            {tracked.map((e) => (
              <button class="pick" key={e.id} onClick={() => setChartFor(e.id)}>
                {exName(e)}<small class="fig">{loadLabel(engine.progress(e.id).at(-1)?.loadLabel ?? "")}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {items.map((w) => (
        <button class="mini-ex" key={w.id} onClick={() => setOpen(w.id)}>
          <span>
            <span class="nm">{nameText(w.routineName)}</span>
            <br />
            <span class="muted fig">{t("{d} · {m} min · {s} sets", { d: dateLabel(w.startedAt), m: w.minutes, s: w.workingSets })}{w.place === "gym" ? ` · ${t("Gym")}` : ""}</span>
          </span>
          {w.status === "incomplete" && <span class="tag">{t("Incomplete")}</span>}
        </button>
      ))}
    </>
  );
}

function WorkoutDetail({ engine, run, id, onBack, onChart }: { engine: Engine; run: Run; id: string; onBack: () => void; onChart: (id: string) => void }) {
  const w = engine.workout(id);
  const [edit, setEdit] = useState<SetLog | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [pickExercise, setPickExercise] = useState(false);
  const ref = useEnter<HTMLDivElement>(id, { y: 8, duration: 240 });
  if (!w) return null;
  const place = engine.placeOf(id);
  const setPlace = (p: Place) => run(() => engine.setWorkoutPlace(id, p));
  const eq = engine.equipment(place);
  const logged = [...new Set(w.sets.map((s) => s.exerciseId))];
  // the routine's exercises with nothing logged yet, so a workout logged afterwards can be filled in
  const planned = (engine.routines().find((r) => r.id === w.routineId)?.blocks ?? [])
    .flatMap((b) => b.exerciseIds)
    .filter((exId) => !w.skipped.includes(exId))
    .map((exId) => w.swaps[exId] ?? exId)
    .filter((exId) => !logged.includes(exId) && engine.exercises().some((e) => e.id === exId));
  const ids = [...logged, ...new Set(planned)];
  return (
    <div class="subpage" ref={ref}>
      <div class="head">
        <button class="icon-btn" onClick={onBack} aria-label={t("Previous")}><Icon name="back" /></button>
        <h1 style={{ flex: 1 }}>{nameText(engine.routines().find((r) => r.id === w.routineId)?.name ?? t("Workout"))}</h1>
      </div>
      <p class="sub fig">{dateLabel(w.startedAt)}{w.status === "incomplete" ? ` · ${t("incomplete")}` : ""}</p>
      <PlaceSwitch value={place} onChange={setPlace} />
      {ids.length === 0 && <div class="card empty">{t("No sets were logged.")}</div>}
      {logged.length === 0 && ids.length > 0 && <div class="card empty">{t("No sets were logged yet. Add them below.")}</div>}
      {ids.map((exId) => {
        const ex = engine.exercise(exId);
        return (
          <div class="card" key={exId}>
            <div class="row between">
              <h3 style={{ fontSize: "16px", fontWeight: 500 }}>{exName(ex)}</h3>
              <button class="btn ghost sm" onClick={() => onChart(exId)}><Icon name="chart" /> {t("Progress")}</button>
            </div>
            <div class="sets">
              {w.sets.filter((s) => s.exerciseId === exId).map((s, i) => (
                <button class={`set ${s.warmup ? "warm" : ""}`} key={s.id} onClick={() => setEdit(s)} style={{ textAlign: "left", border: 0, cursor: "pointer" }}>
                  <span class="n">{s.warmup ? "W" : i + 1}</span>
                  <span class="v">{setText(ex, eq, s.load, s.amount)}</span>
                  <span class="r">{s.swappedFor ? t("swap") : t("Edit")}</span>
                </button>
              ))}
            </div>
            <button class="btn sm" onClick={() => setAdding(exId)}><Icon name="plus" /> {t("Add set")}</button>
          </div>
        );
      })}
      <button class="btn" onClick={() => setPickExercise(true)}><Icon name="plus" /> {t("Add exercise")}</button>
      <button class="btn ghost danger" style={{ marginTop: "16px" }} onClick={() => setConfirmDelete(true)}>{t("Delete workout")}</button>
      {edit && <EditSet engine={engine} run={run} set={edit} place={place} onClose={() => setEdit(null)} />}
      {adding && <AddSetSheet engine={engine} run={run} workoutId={id} exerciseId={adding} onClose={() => setAdding(null)} />}
      {pickExercise && (
        <Sheet title={t("Add exercise")} onClose={() => setPickExercise(false)}>
          <ExercisePicker engine={engine} run={run} onPick={setAdding} place={place} onPlace={setPlace} />
        </Sheet>
      )}
      {confirmDelete && (
        <Sheet title={t("Delete this workout?")} onClose={() => setConfirmDelete(false)}>
          <p class="sub">{t("It is removed from your history and progress charts, and targets go back to your earlier workouts. This can't be undone.")}</p>
          <SheetAction class="btn big danger" act={() => run(() => { engine.deleteWorkout(id); onBack(); })}>{t("Delete workout")}</SheetAction>
          <SheetAction class="btn big" act={() => {}}>{t("Keep it")}</SheetAction>
        </Sheet>
      )}
    </div>
  );
}

/** Load and reps/seconds steppers, shared by editing a set and adding one. */
function SetFields({ engine, exerciseId, place, load, amount, setLoad, setAmount }: { engine: Engine; exerciseId: string; place: Place; load: number; amount: number; setLoad: (v: number) => void; setAmount: (v: number) => void }) {
  const ex = engine.exercise(exerciseId);
  const ladder = ladderFor(ex, engine.equipment(place));
  const inc = ex.measure === "time" ? 5 : 1;
  return (
    <div class="grid2">
      {ladder.length > 1 ? (
        <Stepper label={t("Load")} value={loadLabel(engine.labelFor(ex.id, load)).replace(/ (lb|磅)$/, "")} onDown={() => setLoad(stepDown(ladder, load).value)} onUp={() => setLoad(stepUp(ladder, load).value)} />
      ) : <div />}
      <Stepper label={t(ex.measure === "time" ? "seconds" : "reps")} value={String(amount)} onDown={() => setAmount(Math.max(0, amount - inc))} onUp={() => setAmount(amount + inc)} />
    </div>
  );
}

export function EditSet({ engine, run, set, place, onClose }: { engine: Engine; run: Run; set: SetLog; place: Place; onClose: () => void }) {
  const ex = engine.exercise(set.exerciseId);
  const [load, setLoad] = useState(set.load);
  const [amount, setAmount] = useState(set.amount);
  return (
    <Sheet title={t("Edit set")} onClose={onClose}>
      <p class="sub">{t("{name}. Targets recalculate after you save.", { name: exName(ex) })}</p>
      <SetFields engine={engine} exerciseId={ex.id} place={place} load={load} amount={amount} setLoad={setLoad} setAmount={setAmount} />
      <SheetAction class="btn primary big" act={() => run(() => engine.editSet(set.id, { load, amount }))}>{t("Save")}</SheetAction>
      <SheetAction class="btn big danger" act={() => run(() => {
        const d = engine.deleteSet(set.id);
        showToast({ text: t("Set deleted"), action: { label: t("Undo"), run: () => run(() => engine.restoreSet(d)) } });
      })}>{t("Delete set")}</SheetAction>
    </Sheet>
  );
}

/** Add a set to a finished workout, starting from this workout's last set of the exercise, else today's target. */
function AddSetSheet({ engine, run, workoutId, exerciseId, onClose }: { engine: Engine; run: Run; workoutId: string; exerciseId: string; onClose: () => void }) {
  const ex = engine.exercise(exerciseId);
  const from = engine.workout(workoutId)?.sets.filter((x) => x.exerciseId === exerciseId).at(-1);
  const place = engine.placeOf(workoutId);
  const target = engine.targetFor(exerciseId, place);
  const [load, setLoad] = useState(from?.load ?? target.load);
  const [amount, setAmount] = useState(from?.amount ?? target.amount);
  const [warmup, setWarmup] = useState(false);
  return (
    <Sheet title={t("Add set")} onClose={onClose}>
      <p class="sub">{t("{name}. Targets recalculate after you save.", { name: exName(ex) })}</p>
      <SetFields engine={engine} exerciseId={exerciseId} place={place} load={load} amount={amount} setLoad={setLoad} setAmount={setAmount} />
      <label class="toggle"><span>{t("Warm-up set")}</span><input type="checkbox" checked={warmup} onChange={() => setWarmup(!warmup)} /></label>
      <SheetAction class="btn primary big" act={() => run(() => engine.addSet(workoutId, exerciseId, { load, amount, warmup }))}>{t("Save")}</SheetAction>
    </Sheet>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Pick a routine, a day, a start time and a length for a workout that wasn't logged at the time. */
function LogPastSheet({ engine, run, onClose, onLogged }: { engine: Engine; run: Run; onClose: () => void; onLogged: (id: string) => void }) {
  const routines = engine.routines();
  const nextId = engine.home().next.id;
  const today = localDate(new Date());
  const [routineId, setRoutineId] = useState(nextId);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("18:00");
  const [mins, setMins] = useState(45);
  const [place, setPlace] = useState(engine.place());
  const [problem, setProblem] = useState("");
  // local time: the date and time fields are what the person sees on the wall clock
  const startedAt = () => {
    const [y, mo, d] = date.split("-").map(Number);
    const [h, mi] = time.split(":").map(Number);
    return new Date(y!, mo! - 1, d!, h!, mi!).getTime();
  };
  const save = () => {
    const at = startedAt();
    if (!date || !time || Number.isNaN(at)) return setProblem(t("Pick a date and a start time."));
    if (at > Date.now()) return setProblem(t("That time hasn't happened yet. Pick today or an earlier day."));
    let id = "";
    run(() => { id = engine.logPastWorkout(routineId, at, mins, place); });
    onClose();
    onLogged(id);
  };
  return (
    <Sheet title={t("Log a past workout")} onClose={onClose}>
      <p class="sub">{t("For a workout you did but didn't log. You can add the sets next.")}</p>
      <div class="stack">
        {routines.map((r) => (
          <button class="pick" key={r.id} aria-pressed={r.id === routineId} style={r.id === routineId ? { background: "var(--acc-soft)", borderColor: "var(--line2)" } : undefined} onClick={() => setRoutineId(r.id)}>
            {nameText(r.name)}{r.id === nextId && <small>{t("Next")}</small>}
          </button>
        ))}
      </div>
      <PlaceSwitch label={t("Where you train")} value={place} onChange={setPlace} />
      <div class="grid2">
        <label class="stack"><span class="label">{t("Date")}</span><input class="input" type="date" value={date} max={today} onInput={(e) => { setDate((e.target as HTMLInputElement).value); setProblem(""); }} /></label>
        <label class="stack"><span class="label">{t("Start time")}</span><input class="input" type="time" value={time} onInput={(e) => { setTime((e.target as HTMLInputElement).value); setProblem(""); }} /></label>
      </div>
      <Stepper label={t("minutes")} value={String(mins)} onDown={() => setMins(Math.max(5, mins - 5))} onUp={() => setMins(mins + 5)} />
      {problem && <p class="sub" role="alert" style={{ color: "var(--bad)" }}>{problem}</p>}
      <button class="btn primary big" onClick={save}>{t("Save")}</button>
    </Sheet>
  );
}

function ProgressView({ engine, exerciseId, onBack }: { engine: Engine; exerciseId: string; onBack: () => void }) {
  const ex = engine.exercise(exerciseId);
  const eq = engine.equipment();
  const places = engine.progressPlaces(exerciseId);
  const [place, setPlace] = useState(engine.place());
  const pts = engine.progress(exerciseId, places.length ? place : undefined);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 320, h: 220 });
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const yName = pts[0]?.byAmount ? (ex.measure === "time" ? "seconds" : "reps") : ex.loadKind === "band" ? "band" : ex.loadKind !== "bodyweight" ? "lb" : ex.measure === "time" ? "seconds" : "reps";
  const ys = pts.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = { l: 36, r: 12, t: 16, b: 28 };
  const W = size.w, H = size.h;
  const span = hi - lo || 1;
  const x = (i: number) => pad.l + (pts.length < 2 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (pts.length - 1));
  const y = (v: number) => pad.t + (1 - (v - lo) / span) * (H - pad.t - pad.b);
  const byBand = ex.loadKind === "band" && !pts[0]?.byAmount;
  const ticks = byBand ? eq.bands.map((_, i) => i).filter((i) => i >= lo && i <= hi) : [lo, hi].filter((v, i, a) => a.indexOf(v) === i);
  const lineRef = useRef<SVGPathElement>(null);
  const pageRef = useEnter<HTMLDivElement>(exerciseId, { y: 8, duration: 240 });
  // draw the progress line once when the chart opens
  useEffect(() => {
    if (reducedMotion() || !lineRef.current) return;
    lineRef.current.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 700, easing: EASE.inOut, fill: "backwards", delay: 120 });
  }, [exerciseId, size.w > 0]);
  const tickLabel = (v: number) => (byBand ? bandName(eq.bands[v]?.name ?? "") : String(v));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.y)}`).join("");
  const hp = hover !== null ? pts[hover] : null;
  return (
    <div class="subpage" ref={pageRef}>
      <div class="head">
        <button class="icon-btn" onClick={onBack} aria-label={t("Previous")}><Icon name="back" /></button>
        <h1 style={{ flex: 1 }}>{exName(ex)}</h1>
      </div>
      <p class="sub">{t("Best working set per workout, in {unit}. Warm-ups left out.", { unit: t(yName) })}</p>
      {places.length > 0 && <PlaceSwitch value={place} onChange={(p) => { setPlace(p); setHover(null); }} />}
      <div class="card">
        {pts.length === 0 ? (
          <p class="empty">{t("No working sets yet.")}</p>
        ) : (
          <div class="chart" ref={box}
            onPointerMove={(e) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const px = e.clientX - r.left;
              let best = 0;
              pts.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
              setHover(best);
            }}
            onPointerLeave={() => setHover(null)}>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${exName(ex)} · ${t("Progress")}`}>
              {ticks.map((v) => (
                <g key={v}>
                  <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
                  <text x={pad.l - 6} y={y(v) + 4} text-anchor="end" font-size="12" fill="var(--t3)">{tickLabel(v)}</text>
                </g>
              ))}
              <path ref={lineRef} d={line} pathLength={1} stroke-dasharray="1" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
              {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.y)} r={hover === i ? 6 : 4} fill="var(--acc)" stroke="var(--card)" stroke-width="2" />)}
              {hp && <line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={H - pad.b} stroke="var(--line2)" />}
              {pts.length > 0 && <text x={pad.l} y={H - 6} font-size="12" fill="var(--t3)">{dateLabel(pts[0]!.at)}</text>}
              {pts.length > 1 && <text x={W - pad.r} y={H - 6} font-size="12" fill="var(--t3)" text-anchor="end">{dateLabel(pts.at(-1)!.at)}</text>}
            </svg>
            {hp && (
              <div class="tip fig" style={{ left: `${x(hover!)}px`, top: `${y(hp.y)}px` }}>
                {dateLabel(hp.at)} · {setText(ex, eq, hp.load, hp.best)}
              </div>
            )}
          </div>
        )}
      </div>
      <div class="card">
        <span class="label">{t("Every workout")}</span>
        <div class="stack">
          {[...pts].reverse().map((p, i) => (
            <div class="hist" key={i}><span class="fig">{setText(ex, eq, p.load, p.best)}</span><span class="d fig">{dateLabel(p.at)}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Routines ----------

export function Routines({ engine, run }: { engine: Engine; run: Run }) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [name, setName] = useState("");
  if (open && engine.routines().some((r) => r.id === open)) return <RoutineEditor engine={engine} run={run} id={open} onBack={() => setOpen(null)} />;
  const rs = engine.routines();
  return (
    <>
      <div class="head"><h1>{t("Routines")}</h1></div>
      <p class="sub">{t("Your rotation runs top to bottom, then starts again.")}</p>
      {rs.map((r, i) => (
        <div class="card tight row" key={r.id}>
          <button class="btn ghost" style={{ flex: 1, justifyContent: "flex-start", padding: 0, color: "var(--t1)" }} onClick={() => setOpen(r.id)}>
            <span style={{ textAlign: "left" }}>{nameText(r.name)}<br /><span class="muted">{t("{n} exercises", { n: r.blocks.flatMap((b) => b.exerciseIds).length })}</span></span>
          </button>
          <button class="icon-btn" aria-label={t("Move up")} disabled={i === 0} onClick={() => run(() => engine.moveRoutine(r.id, -1))}><Icon name="up" /></button>
          <button class="icon-btn" aria-label={t("Move down")} disabled={i === rs.length - 1} onClick={() => run(() => engine.moveRoutine(r.id, 1))}><Icon name="down" /></button>
        </div>
      ))}
      <button class="btn" onClick={() => setAdding(true)}><Icon name="plus" /> {t("New routine")}</button>
      {adding && (
        <Sheet title={t("New routine")} onClose={() => setAdding(false)}>
          <p class="sub">{t("Start from a preset and adjust it, or build your own.")}</p>
          {engine.routinePresets().map((p) => (
            <SheetAction key={p.id} class="preset" act={() => run(() => setOpen(engine.addRoutineFromPreset(p.id)))}>
              <span class="preset-top"><b>{presetText(p.id, p).name}</b><small>{t("{n} exercises", { n: p.blocks.flat().length })}</small></span>
              <span class="preset-about">{presetText(p.id, p).about}</span>
              <span class="preset-list">{p.names.map((n) => n.split(" + ").map(nameText).join(" + ")).join(" · ")}</span>
            </SheetAction>
          ))}
          <div class="preset blank">
            <span class="preset-top"><b>{t("Blank routine")}</b></span>
            <input class="input" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} placeholder={t("Routine name")} enterkeyhint="done" />
            <SheetAction class="btn" disabled={!name.trim()} act={() => run(() => { const id = engine.addRoutine(name.trim()); setName(""); setOpen(id); })}>{t("Create blank")}</SheetAction>
          </div>
          <SheetAction class="preset" act={() => setImporting(true)}>
            <span class="preset-top"><b>{t("Import from video")}</b></span>
            <span class="preset-about">{t("Paste the code the video2routine script made.")}</span>
          </SheetAction>
        </Sheet>
      )}
      {importing && <ImportSheet engine={engine} run={run} onClose={() => setImporting(false)} onAdded={setOpen} />}
    </>
  );
}

function RoutineEditor({ engine, run, id, onBack }: { engine: Engine; run: Run; id: string; onBack: () => void }) {
  const saved = engine.routines().find((x) => x.id === id)!;
  // The draft holds the user's changes until Save; null means "nothing changed, show the saved routine".
  const [draft, setDraft] = useState<Routine | null>(null);
  const r = draft ?? saved;
  const dirty = !!draft && !sameContent(draft, saved);
  const [sheet, setSheet] = useState<null | "add" | "rename" | "warmup" | "new" | "delete" | { edit: string } | { howto: string }>(null);
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const [text, setText] = useState("");
  const ref = useEnter<HTMLDivElement>(id, { y: 8, duration: 240 });
  const change = (fn: (x: Routine) => Routine) => setDraft((d) => fn(d ?? saved));
  const save = () => {
    if (!draft) return;
    run(() => engine.saveRoutine(id, draft));
    setDraft(null);
  };
  // The leave guard always sees the latest values.
  const live = useRef({ dirty, setLeaving });
  live.current = { dirty, setLeaving };
  useEffect(() => registerLeaveGuard((proceed) => {
    if (!live.current.dirty) return false;
    live.current.setLeaving(() => proceed);
    return true;
  }), []);
  return (
    <div class="subpage" ref={ref}>
      <div class="head">
        <button class="icon-btn" onClick={() => guardLeave(onBack)} aria-label={t("Previous")}><Icon name="back" /></button>
        <h1 style={{ flex: 1 }}>{nameText(r.name)}</h1>
        <button class="btn sm" onClick={() => { setText(r.name); setSheet("rename"); }}>{t("Rename")}</button>
      </div>
      {r.blocks.map((b, bi) => (
        <div class={b.exerciseIds.length > 1 ? "ss-group" : ""} key={bi}>
          {b.exerciseIds.length > 1 && <span class="label">{t("Superset")}</span>}
          {b.exerciseIds.map((exId) => {
            const ex = engine.exercise(exId);
            return (
              <div class="card tight" key={exId}>
                <div class="row between">
                  <button class="btn ghost" style={{ padding: 0, color: "var(--t1)", justifyContent: "flex-start", flex: 1 }} onClick={() => setSheet({ edit: exId })}>
                    <span style={{ textAlign: "left" }}>{exName(ex)}<br /><span class="muted fig">{t("{a} × {b}–{c}{u} · rest {r} s", { a: ex.sets, b: ex.min, c: ex.max, u: ex.measure === "time" ? ` ${t("s")}` : "", r: ex.restSec })}</span></span>
                  </button>
                  <button class="howto-btn" onClick={() => setSheet({ howto: exId })}>{t("How to")}</button>
                  <button class="btn ghost sm" onClick={() => change((x) => edit.removeExercise(x, exId))}>{t("Remove")}</button>
                </div>
                <GearTags need={gearOf(ex)} have={engine.gearAt()} />
              </div>
            );
          })}
          <div class="blk-ctl">
            <button class="btn" aria-label={t("Move up")} disabled={bi === 0} onClick={() => change((x) => edit.moveBlock(x, bi, -1))}><Icon name="up" /></button>
            <button class="btn" aria-label={t("Move down")} disabled={bi === r.blocks.length - 1} onClick={() => change((x) => edit.moveBlock(x, bi, 1))}><Icon name="down" /></button>
            {b.exerciseIds.length > 1 ? (
              <button class="btn" onClick={() => change((x) => edit.ungroup(x, bi))}>{t("Split superset")}</button>
            ) : (
              bi < r.blocks.length - 1 && b.exerciseIds.length + r.blocks[bi + 1]!.exerciseIds.length <= MAX_SUPERSET && <button class="btn" onClick={() => change((x) => edit.groupWithNext(x, bi))}>{t("Superset with next")}</button>
            )}
          </div>
        </div>
      ))}
      <button class="btn" onClick={() => setSheet("add")}><Icon name="plus" /> {t("Add exercise")}</button>
      <button class="btn" onClick={() => { setText(r.warmup.map(warmupText).join("\n")); setSheet("warmup"); }}>{t("Edit warm-up checklist")}</button>
      {engine.routines().length > 1 && (
        <button class="btn ghost danger" onClick={() => setSheet("delete")}>{t("Delete routine")}</button>
      )}
      {dirty && <div class="savebar-room" aria-hidden="true" />}
      {dirty && <SaveBar onSave={save} onDiscard={() => setDraft(null)} />}

      {sheet === "rename" && (
        <Sheet title={t("Rename")} onClose={() => setSheet(null)}>
          <input class="input" value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} enterkeyhint="done" />
          <SheetAction class="btn primary big" disabled={!text.trim()} act={() => change((x) => edit.rename(x, text.trim()))}>{t("Save")}</SheetAction>
        </Sheet>
      )}
      {sheet === "warmup" && (
        <Sheet title={t("Warm-up checklist")} onClose={() => setSheet(null)}>
          <p class="sub">{t("One item per line.")}</p>
          <textarea class="input" value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
          <SheetAction class="btn primary big" act={() => change((x) => edit.setWarmup(x, text.split("\n").map(warmupStored)))}>{t("Save")}</SheetAction>
        </Sheet>
      )}
      {sheet === "add" && (
        <Sheet title={t("Add exercise")} onClose={() => setSheet(null)}>
          <button class="pick" onClick={() => setSheet("new")}><span><Icon name="plus" /> {t("New exercise")}</span></button>
          <ExercisePicker engine={engine} run={run} onPick={(exId) => change((x) => edit.addExercise(x, exId))} />
        </Sheet>
      )}
      {sheet === "delete" && (
        <Sheet title={t("Delete this routine?")} onClose={() => setSheet(null)}>
          <p class="sub">{t("Its past workouts stay in History.")}</p>
          <SheetAction class="btn big danger" act={() => { run(() => engine.deleteRoutine(id)); setDraft(null); onBack(); }}>{t("Delete routine")}</SheetAction>
          <SheetAction class="btn big" act={() => {}}>{t("Keep it")}</SheetAction>
        </Sheet>
      )}
      {leaving && (
        <Sheet title={t("Save changes?")} onClose={() => setLeaving(null)}>
          <p class="sub">{t("You changed this routine but haven't saved it.")}</p>
          <SheetAction class="btn primary big" act={() => { const go = leaving; save(); go(); }}>{t("Save")}</SheetAction>
          <SheetAction class="btn big danger" act={() => { const go = leaving; setDraft(null); go(); }}>{t("Discard")}</SheetAction>
          <SheetAction class="btn big" act={() => {}}>{t("Keep editing")}</SheetAction>
        </Sheet>
      )}
      {sheet === "new" && <ExerciseForm engine={engine} run={run} onClose={() => setSheet(null)} onCreated={(exId) => change((x) => edit.addExercise(x, exId))} />}
      {sheet && typeof sheet === "object" && "howto" in sheet && <HowTo ex={engine.exercise(sheet.howto)} onClose={() => setSheet(null)} />}
      {sheet && typeof sheet === "object" && "edit" in sheet && <ExerciseForm engine={engine} run={run} exercise={engine.exercise(sheet.edit)} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** The bar that appears while a routine has unsaved changes, above the bottom tabs. */
function SaveBar({ onSave, onDiscard }: { onSave: () => void; onDiscard: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.animate(reducedMotion() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: reducedMotion() ? 120 : 220, easing: EASE.out });
  }, []);
  return (
    <div class="savebar" ref={ref} role="region" aria-label={t("Unsaved changes")}>
      <div class="in">
        <span class="msg">{t("Unsaved changes")}</span>
        <button class="btn sm" onClick={onDiscard}>{t("Discard")}</button>
        <button class="btn sm primary" onClick={onSave}>{t("Save")}</button>
      </div>
    </div>
  );
}

const KINDS: [LoadKind, string][] = [["cable", "Cable"], ["dumbbell", "Dumbbell"], ["band", "Band"], ["vest", "Vest"], ["barbell", "Barbell"], ["machine", "Machine"], ["bodyweight", "Bodyweight"]];

function ExerciseForm({ engine, run, exercise, onClose, onCreated }: { engine: Engine; run: Run; exercise?: Exercise; onClose: () => void; onCreated?: (id: string) => void }) {
  const eq = engine.equipment();
  const [f, setF] = useState<Omit<Exercise, "id">>(() => exercise ? { ...exercise, name: exName(exercise) } : { name: "", loadKind: "cable" as LoadKind, measure: "reps" as Measure, min: 8, max: 12, sets: 3, role: "accessory" as Role, startLoad: 20, restSec: 60, muscles: { primary: [], secondary: [] } });
  // a machine's range depends on which one it needs, so the ladder is asked for the exercise as it stands
  const ladder = ladderFor({ ...f, id: exercise?.id ?? "" }, eq);
  // a starting load picked for the other place may not be a step here; list it anyway so the box never shows another one
  const starts = ladder.some((x) => x.value === f.startLoad)
    ? ladder
    : [...ladder, { value: f.startLoad, label: f.loadKind === "vest" ? `+${f.startLoad * eq.vest.barLb} lb` : `${f.startLoad} lb` }].sort((a, b) => a.value - b.value);
  // until a chip is tapped f.gear stays unset, so the equipment follows the weight type
  const need = gearOf({ ...f, id: exercise?.id ?? "" });
  const toggleNeed = (g: Gear) => {
    const items = (Object.keys(GEAR) as Gear[]).filter((x) => need.items.includes(x) !== (x === g));
    setF({ ...f, gear: { items, match: items.length > 1 ? need.match : "all" } });
  };
  const num = (k: "min" | "max" | "sets" | "restSec") => (e: Event) => setF({ ...f, [k]: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) });
  const save = () =>
    run(() => {
      if (exercise) engine.updateExercise(exercise.id, { ...f, name: exNameToSave(exercise, f.name) });
      else onCreated?.(engine.addExercise({ ...f, name: f.name.trim() }));
      onClose();
    });
  const valid = f.name.trim() && f.min > 0 && f.max >= f.min && f.sets > 0;
  return (
    <Sheet title={exercise ? t("Edit exercise") : t("New exercise")} onClose={onClose}>
      <label class="field"><span>{t("Name")}</span><input class="input" value={f.name} onInput={(e) => setF({ ...f, name: (e.target as HTMLInputElement).value })} /></label>
      <div class="grid2">
        <label class="field"><span>{t("Weight type")}</span>
          <select class="input" value={f.loadKind} onChange={(e) => { const k = (e.target as HTMLSelectElement).value as LoadKind; setF({ ...f, loadKind: k, startLoad: ladderFor({ id: exercise?.id ?? "", loadKind: k }, eq)[0]!.value, gear: undefined }); }}>
            {KINDS.map(([k, n]) => <option value={k} key={k}>{t(n)}</option>)}
          </select>
        </label>
        <label class="field"><span>{t("Measured in")}</span>
          <select class="input" value={f.measure} onChange={(e) => setF({ ...f, measure: (e.target as HTMLSelectElement).value as Measure })}>
            <option value="reps">{t("Reps")}</option><option value="time">{t("Seconds")}</option>
          </select>
        </label>
      </div>
      <div class="field">
        <span>{t("Equipment it needs")}</span>
        <div class="mchips gear" role="group" aria-label={t("Equipment it needs")}>
          {(Object.keys(GEAR) as Gear[]).map((g) => (
            <button key={g} type="button" class={`mchip ${need.items.includes(g) ? "p" : ""}`} aria-pressed={need.items.includes(g)} onClick={() => toggleNeed(g)}>{gearName(g)}</button>
          ))}
        </div>
        {need.items.length > 1 && (
          <div class="seg" role="radiogroup" aria-label={t("Equipment it needs")}>
            {([["all", "All needed"], ["any", "Any one is enough"]] as [GearNeed["match"], string][]).map(([m, n]) => (
              <button key={m} type="button" role="radio" aria-checked={need.match === m} class={`seg-opt ${need.match === m ? "on" : ""}`} onClick={() => setF({ ...f, gear: { items: need.items, match: m } })}>{t(n)}</button>
            ))}
          </div>
        )}
      </div>
      <div class="grid3">
        <label class="field"><span>{t("Sets")}</span><input class="input" type="number" inputmode="numeric" value={f.sets} onInput={num("sets")} /></label>
        <label class="field"><span>{t("Range from")}</span><input class="input" type="number" inputmode="numeric" value={f.min} onInput={num("min")} /></label>
        <label class="field"><span>{t("to")}</span><input class="input" type="number" inputmode="numeric" value={f.max} onInput={num("max")} /></label>
      </div>
      <div class="grid2">
        <label class="field"><span>{t("Rest (seconds)")}</span><input class="input" type="number" inputmode="numeric" value={f.restSec} onInput={num("restSec")} /></label>
        <label class="field"><span>{t("Type")}</span>
          <select class="input" value={f.role} onChange={(e) => { const role = (e.target as HTMLSelectElement).value as Role; setF({ ...f, role, restSec: engine.settings().restDefaults[role] }); }}>
            <option value="compound">{t("Compound")}</option><option value="accessory">{t("Accessory")}</option><option value="hold">{t("Hold or carry")}</option>
          </select>
        </label>
      </div>
      <div class="field">
        <span>{t("Muscles · tap once for primary, twice for also works")}</span>
        <div class="mchips">
          {(Object.keys(MUSCLES) as Muscle[]).map((m) => {
            const mus = f.muscles ?? { primary: [], secondary: [] };
            const state = mus.primary.includes(m) ? "p" : mus.secondary.includes(m) ? "s" : "";
            const cycle = () => {
              const primary = mus.primary.filter((x) => x !== m);
              const secondary = mus.secondary.filter((x) => x !== m);
              if (state === "") primary.push(m);
              else if (state === "p") secondary.push(m);
              setF({ ...f, muscles: { primary, secondary } });
            };
            return <button key={m} type="button" class={`mchip ${state}`} aria-pressed={state !== ""} onClick={cycle}>{muscleName(m)}</button>;
          })}
        </div>
      </div>
      {ladder.length > 1 && (
        <label class="field"><span>{t("Starting load (used until you log it)")}</span>
          <select class="input" value={String(f.startLoad)} onChange={(e) => setF({ ...f, startLoad: Number((e.target as HTMLSelectElement).value) })}>
            {starts.map((s) => <option value={String(s.value)} key={s.value}>{loadLabel(s.label)}</option>)}
          </select>
        </label>
      )}
      <SheetAction class="btn primary big" disabled={!valid} act={save}>{exercise ? t("Save") : t("Add to routine")}</SheetAction>
    </Sheet>
  );
}

// ---------- Setup ----------

/** Copy the whole app's data as text, or paste a copied backup to bring it back. No files, no pop-ups: the artifact sandbox blocks both. */
function BackupCard({ engine, run }: { engine: Engine; run: Run }) {
  const [text, setText_] = useState("");
  const [shown, setShown] = useState<boolean | null>(null);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [confirm, setConfirm] = useState<{ info: ReturnType<Engine["readBackup"]>; data: unknown } | null>(null);
  const prepare = () => encodeBackup(engine.backupData()).then((x) => { setText_(x); return x; });
  useEffect(() => { prepare().catch(() => {}); }, []);
  const kb = Math.max(0.1, Math.round(text.length / 100) / 10);
  const copy = async () => {
    setDone(false);
    // Start the copy inside the tap itself: waiting first can lose the tap's permission to use the clipboard.
    const ready = text !== "";
    let backup = text;
    try {
      if (ready) await navigator.clipboard.writeText(backup);
      else {
        backup = await prepare();
        await navigator.clipboard.writeText(backup);
      }
      setShown(true);
    } catch {
      setShown(false);
      if (!backup) backup = await prepare().catch(() => "");
    }
  };
  const fail = (e: unknown) => setError(e instanceof BackupError ? t(e.key, e.params) : e instanceof Error ? t(e.message) : String(e));
  const check = async () => {
    setDone(false);
    try {
      const data = await decodeBackup(pasted);
      setConfirm({ info: engine.readBackup(data), data });
      setError("");
    } catch (e) {
      fail(e);
    }
  };
  return (
    <div class="card stack">
      <span class="label">{t("Backup")}</span>
      <p class="sub">{t("Copy a backup and keep it somewhere safe, like a note or an email to yourself.")}</p>
      <p class="muted">{t("Screenshots from imported videos aren't included.")}</p>
      <button class="btn" onClick={copy}>{t("Copy backup")}</button>
      {shown !== null && (
        <>
          <p class="sub" role="status">{shown ? t("Copied {kb} KB. If pasting says only part was pasted, press and hold in the box, choose Select all, then Copy.", { kb }) : t("Your phone didn't allow copying. Press and hold in the box, choose Select all, then Copy. It is {kb} KB.", { kb })}</p>
          <textarea class="input" readOnly value={text} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
        </>
      )}
      <span class="label" style={{ marginTop: "8px" }}>{t("Restore from backup")}</span>
      <textarea class="input" value={pasted} placeholder={t("Paste your backup here")} onInput={(e) => { setPasted((e.target as HTMLTextAreaElement).value); setError(""); }} />
      {error && <p class="sub" role="alert" style={{ color: "var(--bad)" }}>{error}</p>}
      {done && <p class="sub" role="status">{t("Backup restored")}</p>}
      <button class="btn" disabled={!pasted.trim()} onClick={check}>{t("Restore")}</button>
      {confirm && (
        <Sheet title={t("Restore this backup?")} onClose={() => setConfirm(null)}>
          <p class="sub fig">{t("From {d} · {n} workouts, {r} routines", { d: confirm.info.exportedAt ? dateLabel(confirm.info.exportedAt) : "?", n: confirm.info.workouts, r: confirm.info.routines })}</p>
          <p class="sub">{t("Your routines, exercises and settings are replaced by the backup's. Workouts in the backup come back; workouts added since are kept.")}</p>
          <SheetAction class="btn primary big" act={() => {
            try {
              run(() => engine.restoreBackup(confirm.data));
              setPasted("");
              setDone(true);
              prepare().catch(() => {});
            } catch (e) {
              fail(e);
            }
          }}>{t("Restore")}</SheetAction>
          <SheetAction class="btn big" act={() => {}}>{t("Cancel")}</SheetAction>
        </Sheet>
      )}
    </div>
  );
}

function StepperRow({ name, unit, value, onDown, onUp }: { name: string; unit: string; value: number; onDown: () => void; onUp: () => void }) {
  return (
    <div class="row between">
      <span>{name}</span>
      <div style={{ width: "144px", flex: "none" }}><Stepper label={unit} value={String(value)} onDown={onDown} onUp={onUp} /></div>
    </div>
  );
}

/** Each leg machine's two rows in Setup. Whole phrases, so the Chinese can order the words its own way. */
const MACHINE_ROWS: Record<LegMachine, () => [string, string]> = {
  legpress: () => [t("Leg press up to"), t("Leg press steps")],
  legext: () => [t("Leg extension up to"), t("Leg extension steps")],
  legcurl: () => [t("Leg curl up to"), t("Leg curl steps")],
};
const BAR_STEPS = [2.5, 5, 10];

/** The barbell's rows, and two for each leg machine, for the ones this place has. */
function LiftWeights({ engine, place, update }: { engine: Engine; place: Place; update: (patch: Parameters<Engine["updateEquipment"]>[0]) => void }) {
  const eq = engine.equipment(place);
  const have = engine.gearAt(place);
  const bb = barbellOf(eq);
  const stepAt = BAR_STEPS.indexOf(bb.step);
  const barbell = (patch: Partial<typeof bb>) => update({ barbell: { ...bb, ...patch } });
  const machines = LEG_MACHINES.filter((m) => have.includes(m));
  return (
    <>
      {have.includes("barbell") && (
        <div class="stack wgroup">
          <span class="label">{t("Barbell")}</span>
          <StepperRow name={t("Bar weight")} unit={t("lb")} value={bb.bar} onDown={() => barbell({ bar: Math.max(15, bb.bar - 5) })} onUp={() => barbell({ bar: bb.bar + 5, max: Math.max(bb.max, bb.bar + 5) })} />
          <StepperRow name={t("Barbell up to")} unit={t("lb")} value={bb.max} onDown={() => barbell({ max: Math.max(bb.bar, bb.max - 10) })} onUp={() => barbell({ max: bb.max + 10 })} />
          <StepperRow name={t("Barbell steps")} unit={t("lb")} value={bb.step} onDown={() => barbell({ step: BAR_STEPS[Math.max(0, stepAt - 1)]! })} onUp={() => barbell({ step: BAR_STEPS[Math.min(BAR_STEPS.length - 1, stepAt + 1)]! })} />
        </div>
      )}
      {machines.length > 0 && (
        <div class="stack wgroup">
          <span class="label">{t("Leg machines")}</span>
          {machines.map((m) => {
            const r = machineOf(eq, m);
            const [upTo, steps] = MACHINE_ROWS[m]();
            const set = (patch: Partial<typeof r>) => update({ machines: { [m]: { ...r, ...patch } } });
            return (
              <Fragment key={m}>
                <StepperRow name={upTo} unit={t("lb")} value={r.max} onDown={() => set({ max: Math.max(r.step, r.max - 10) })} onUp={() => set({ max: r.max + 10 })} />
                <StepperRow name={steps} unit={t("lb")} value={r.step} onDown={() => set({ step: Math.max(2.5, r.step - 2.5) })} onUp={() => set({ step: Math.min(r.max, r.step + 2.5) })} />
              </Fragment>
            );
          })}
        </div>
      )}
    </>
  );
}

/** The weights at one place. Home loads plates on the cable and has the vest; the gym has a cable stack. */
function WeightsCard({ engine, run, place }: { engine: Engine; run: Run; place: Place }) {
  const eq = engine.equipment(place);
  const update = (patch: Parameters<Engine["updateEquipment"]>[0]) => run(() => engine.updateEquipment(patch, place));
  const { dumbbell: db, cableStack: stack, vest } = eq;
  return (
    <div class="card stack">
      <span class="label">{t(place === "home" ? "Weights at home" : "Weights at the gym")}</span>
      <StepperRow name={t("Dumbbells up to")} unit={t("lb")} value={db.max} onDown={() => update({ dumbbell: { ...db, max: Math.max(db.min, db.max - db.step) } })} onUp={() => update({ dumbbell: { ...db, max: db.max + db.step } })} />
      <StepperRow name={t("Dumbbell steps")} unit={t("lb")} value={db.step} onDown={() => update({ dumbbell: { ...db, step: Math.max(2.5, db.step - 2.5) } })} onUp={() => update({ dumbbell: { ...db, step: db.step + 2.5 } })} />
      {stack ? (
        <>
          <StepperRow name={t("Cable stack up to")} unit={t("lb")} value={stack.max} onDown={() => update({ cableStack: { ...stack, max: Math.max(stack.step, stack.max - 10) } })} onUp={() => update({ cableStack: { ...stack, max: stack.max + 10 } })} />
          {/* a step bigger than the whole stack would leave nothing to pick */}
          <StepperRow name={t("Cable stack steps")} unit={t("lb")} value={stack.step} onDown={() => update({ cableStack: { ...stack, step: Math.max(2.5, stack.step - 2.5) } })} onUp={() => update({ cableStack: { ...stack, step: Math.min(stack.max, stack.step + 2.5) } })} />
        </>
      ) : (
        <>
          <StepperRow name={t("Vest bars ({n} lb each)", { n: vest.barLb })} unit={t("bars")} value={vest.bars} onDown={() => update({ vest: { ...vest, bars: Math.max(1, vest.bars - 1) } })} onUp={() => update({ vest: { ...vest, bars: vest.bars + 1 } })} />
          <p class="muted fig">{t("Cable plates: {p} lb · Bands: {b}", { p: eq.cablePlates.map((p) => `${p.count} × ${p.weight}`).join(", "), b: eq.bands.map((b) => bandName(b.name)).join(", ") })}</p>
        </>
      )}
      <LiftWeights engine={engine} place={place} update={update} />
      <p class="muted">{t("Cable, dumbbell, barbell and machine targets are kept separately for home and the gym.")}</p>
    </div>
  );
}

/** Light, Dark or System, then six palettes previewed in their own colours for that mode. Kept on this device only. */
function PalettePicker() {
  const [id, setId] = useState(loadPalette());
  const [mode, setMode] = useState(loadMode());
  const [, setModeChanges] = useState(0);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const phone = matchMedia("(prefers-color-scheme: dark)");
    const redraw = () => setModeChanges((n) => n + 1);
    phone.addEventListener("change", redraw);
    return () => phone.removeEventListener("change", redraw);
  }, []);
  const pick = (k: PaletteId) => {
    savePalette(k);
    applyPalette(k, mode);
    setId(k);
  };
  const pickMode = (m: Mode) => {
    saveMode(m);
    applyPalette(id, m);
    setMode(m);
  };
  const modeName: Record<Mode, string> = { light: t("Light"), dark: t("Dark"), system: t("System") };
  return (
    <div class="card stack">
      <span class="label">{t("Appearance")}</span>
      <div class="seg three" role="radiogroup" aria-label={t("Appearance")}>
        {MODES.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} class={`seg-opt ${mode === m ? "on" : ""}`} onClick={() => pickMode(m)}>{modeName[m]}</button>
        ))}
      </div>
      <span class="label pal-label">{t("Palette")}</span>
      <div class="pal-grid" role="radiogroup" aria-label={t("Palette")}>
        {PALETTE_IDS.map((k) => {
          const c = currentRoles(k, mode);
          return (
            <button key={k} type="button" role="radio" aria-checked={id === k} class="pal" onClick={() => pick(k)}>
              <svg viewBox="0 0 96 64" aria-hidden="true">
                <rect x="0.5" y="0.5" width="95" height="63" rx="8" fill={c.paper} stroke={c.rule} />
                <rect x="10" y="14" width="52" height="6" rx="3" fill={c.ink} />
                <rect x="10" y="26" width="36" height="5" rx="2.5" fill={c.inkSoft} />
                <rect x="10" y="42" width="34" height="12" rx="6" fill={c.manna} />
                <circle cx="80" cy="48" r="6" fill={c.olive} />
              </svg>
              <span>{t(PALETTES[k].name)}</span>
            </button>
          );
        })}
      </div>
      <p class="muted">{t("System follows your phone's light or dark setting.")}</p>
    </div>
  );
}

export function Setup({ engine, run, syncStatus }: { engine: Engine; run: Run; syncStatus: string }) {
  const s = engine.settings();
  const set = (p: Partial<Settings>) => run(() => engine.updateSettings(p));
  const place = engine.place();
  const have = engine.gearAt(place);
  const syncText: Record<string, string> = { synced: t("Saved online"), pending: t("Connecting…"), offline: t("Offline · saved on this phone, will sync later"), local: t("Saved on this phone only (open in Claude while signed in to sync)") };
  return (
    <>
      <div class="head"><h1>{t("Setup")}</h1></div>

      <div class="card stack">
        <span class="label">{t("Language")}</span>
        <div class="seg" role="radiogroup" aria-label={t("Language")}>
          {([["en", "English"], ["zh", "简体中文"]] as const).map(([k, n]) => (
            <button key={k} role="radio" aria-checked={getLang() === k} class={`seg-opt ${getLang() === k ? "on" : ""}`} onClick={() => set({ language: k })}>{n}</button>
          ))}
        </div>
      </div>

      <div class="card stack">
        <span class="label">{t("Where you train")}</span>
        <PlaceSwitch value={place} onChange={(p) => run(() => engine.setPlace(p))} />
        <div class="mchips gear" role="group" aria-label={t("Where you train")}>
          {(Object.keys(GEAR) as Gear[]).map((g) => (
            <button key={g} type="button" class={`mchip ${have.includes(g) ? "p" : ""}`} aria-pressed={have.includes(g)} onClick={() => run(() => engine.toggleGear(place, g))}>{gearName(g)}</button>
          ))}
        </div>
        <p class="muted">{t("Tap what you have here. A sturdy box or step counts as a bench.")}</p>
      </div>

      <WeightsCard engine={engine} run={run} place={place} />

      <PalettePicker />

      <div class="card stack">
        <span class="label">{t("Warm-ups")}</span>
        <label class="toggle"><span>{t("Warm-up checklist")}</span><input type="checkbox" checked={s.warmupChecklist} onChange={() => set({ warmupChecklist: !s.warmupChecklist })} /></label>
        <label class="toggle"><span>{t("Ramp-up sets before the first heavy lift")}</span><input type="checkbox" checked={s.rampUpSets} onChange={() => set({ rampUpSets: !s.rampUpSets })} /></label>
      </div>

      <div class="card stack">
        <span class="label">{t("Default rest for new exercises")}</span>
        {([["compound", "Compound"], ["accessory", "Accessory"], ["hold", "Holds and carries"]] as [Role, string][]).map(([k, n]) => (
          <StepperRow key={k} name={t(n)} unit={t("seconds")} value={s.restDefaults[k]} onDown={() => set({ restDefaults: { ...s.restDefaults, [k]: Math.max(15, s.restDefaults[k] - 15) } })} onUp={() => set({ restDefaults: { ...s.restDefaults, [k]: s.restDefaults[k] + 15 } })} />
        ))}
      </div>

      <BackupCard engine={engine} run={run} />

      <div class="card row">
        <span class={`status-dot ${syncStatus}`} />
        <span class="sub">{syncText[syncStatus] ?? syncStatus}</span>
      </div>
      <p class="muted" style={{ textAlign: "center" }}>{t("Weights in pounds. Add this page to your home screen from the browser menu.")}</p>
      <p class="muted fig" style={{ textAlign: "center" }}>{t("Version {v}", { v: buildLabel() })}</p>
    </>
  );
}
