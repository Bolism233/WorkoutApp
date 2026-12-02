import { useEffect, useRef, useState } from "preact/hooks";
import type { Engine } from "../engine/engine";
import { ladderFor, stepIndex } from "../engine/ladder";
import { MUSCLES, type Exercise, type LoadKind, type Measure, type Muscle, type Role, type Settings, type SetLog } from "../engine/types";
import { HowTo } from "./howto";
import { EASE, reducedMotion, useEnter } from "./motion";
import { Icon, Sheet, SheetAction, Stepper, dateLabel, setText } from "./parts";
import { PRESETS, safeAccent } from "./theme";

type Run = (fn: () => void) => void;

// ---------- Today ----------

export function Home({ engine, run, go }: { engine: Engine; run: Run; go: (h: string) => void }) {
  const h = engine.home();
  const [pickOther, setPickOther] = useState(false);
  const recent = engine.history().slice(0, 3);
  return (
    <>
      <div class="head"><h1>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</h1></div>
      {h.inProgress ? (
        <div class="card resume">
          <span class="label">In progress</span>
          <div class="next"><h2>{h.inProgress.routineName}</h2></div>
          <p class="sub" style={{ marginBottom: 16 }}>{h.inProgress.setsLogged} sets logged so far</p>
          <button class="btn primary big" onClick={() => go("workout")}>Resume workout</button>
        </div>
      ) : (
        <div class="card next">
          <span class="label">Next in your rotation</span>
          <h2>{h.next.name}</h2>
          <ol class="preview">
            {h.next.preview.map((n, i) => <li key={n}><span class="fig">{i + 1}</span>{n}</li>)}
          </ol>
          <button class="btn primary big" onClick={() => run(() => { engine.startWorkout(); go("workout"); })}>Start workout</button>
          <button class="btn ghost" style={{ width: "100%", marginTop: 4 }} onClick={() => setPickOther(true)}>Do a different routine</button>
        </div>
      )}
      {recent.length > 0 && (
        <div class="card">
          <span class="label">Recent</span>
          <div class="stack" style={{ marginTop: 8 }}>
            {recent.map((r) => (
              <div class="hist" key={r.id}>
                <span>{r.routineName}</span>
                <span class="d fig">{dateLabel(r.startedAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {pickOther && (
        <Sheet title="Choose a routine" onClose={() => setPickOther(false)}>
          {engine.routines().map((r) => (
            <button class="pick" key={r.id} onClick={() => run(() => { engine.startWorkout(r.id); setPickOther(false); go("workout"); })}>
              {r.name}<small>{r.blocks.length} exercises</small>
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
  const items = engine.history();

  if (chartFor) return <ProgressView engine={engine} exerciseId={chartFor} onBack={() => setChartFor(null)} />;
  if (open) return <WorkoutDetail engine={engine} run={run} id={open} onBack={() => setOpen(null)} onChart={setChartFor} />;

  const tracked = engine.exercises().filter((e) => engine.progress(e.id).length > 0);
  return (
    <>
      <div class="head"><h1>History</h1></div>
      {items.length === 0 && <div class="card empty">Finished workouts show up here.</div>}
      {tracked.length > 0 && (
        <div class="card">
          <span class="label">Progress by exercise</span>
          <div class="stack" style={{ marginTop: 8 }}>
            {tracked.map((e) => (
              <button class="pick" key={e.id} onClick={() => setChartFor(e.id)}>
                {e.name}<small class="fig">{engine.progress(e.id).at(-1)?.loadLabel}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {items.map((w) => (
        <button class="mini-ex" key={w.id} onClick={() => setOpen(w.id)}>
          <span>
            <span class="nm">{w.routineName}</span>
            <br />
            <span class="muted fig">{dateLabel(w.startedAt)} · {w.minutes} min · {w.workingSets} sets</span>
          </span>
          {w.status === "incomplete" && <span class="tag">Incomplete</span>}
        </button>
      ))}
    </>
  );
}

function WorkoutDetail({ engine, run, id, onBack, onChart }: { engine: Engine; run: Run; id: string; onBack: () => void; onChart: (id: string) => void }) {
  const w = engine.workout(id);
  const [edit, setEdit] = useState<SetLog | null>(null);
  const ref = useEnter<HTMLDivElement>(id, { y: 8, duration: 240 });
  if (!w) return null;
  const eq = engine.equipment();
  const ids = [...new Set(w.sets.map((s) => s.exerciseId))];
  return (
    <div class="subpage" ref={ref}>
      <div class="head">
        <button class="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <h1 style={{ flex: 1 }}>{engine.routines().find((r) => r.id === w.routineId)?.name ?? "Workout"}</h1>
      </div>
      <p class="sub fig">{dateLabel(w.startedAt)}{w.status === "incomplete" ? " · incomplete" : ""}</p>
      {ids.length === 0 && <div class="card empty">No sets were logged.</div>}
      {ids.map((exId) => {
        const ex = engine.exercise(exId);
        return (
          <div class="card" key={exId}>
            <div class="row between">
              <h3 style={{ fontSize: 16, fontWeight: 500 }}>{ex.name}</h3>
              <button class="btn ghost sm" onClick={() => onChart(exId)}><Icon name="chart" /> Progress</button>
            </div>
            <div class="sets">
              {w.sets.filter((s) => s.exerciseId === exId).map((s, i) => (
                <button class={`set ${s.warmup ? "warm" : ""}`} key={s.id} onClick={() => setEdit(s)} style={{ textAlign: "left", border: 0, cursor: "pointer" }}>
                  <span class="n">{s.warmup ? "W" : i + 1}</span>
                  <span class="v">{setText(ex, eq, s.load, s.amount)}</span>
                  <span class="r">{s.swappedFor ? "swap" : "Edit"}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {edit && <EditSet engine={engine} run={run} set={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

export function EditSet({ engine, run, set, onClose }: { engine: Engine; run: Run; set: SetLog; onClose: () => void }) {
  const ex = engine.exercise(set.exerciseId);
  const eq = engine.equipment();
  const ladder = ladderFor(ex.loadKind, eq);
  const [load, setLoad] = useState(set.load);
  const [amount, setAmount] = useState(set.amount);
  const idx = stepIndex(ladder, load);
  const inc = ex.measure === "time" ? 5 : 1;
  return (
    <Sheet title="Edit set" onClose={onClose}>
      <p class="sub">{ex.name}. Targets recalculate after you save.</p>
      <div class="grid2">
        {ladder.length > 1 ? (
          <Stepper label="load" value={engine.labelFor(ex.id, load).replace(" lb", "")} onDown={() => setLoad(ladder[Math.max(0, idx - 1)]!.value)} onUp={() => setLoad(ladder[Math.min(ladder.length - 1, idx + 1)]!.value)} />
        ) : <div />}
        <Stepper label={ex.measure === "time" ? "seconds" : "reps"} value={String(amount)} onDown={() => setAmount(Math.max(0, amount - inc))} onUp={() => setAmount(amount + inc)} />
      </div>
      <SheetAction class="btn primary big" act={() => run(() => engine.editSet(set.id, { load, amount }))}>Save</SheetAction>
      <SheetAction class="btn big danger" act={() => run(() => engine.deleteSet(set.id))}>Delete set</SheetAction>
    </Sheet>
  );
}

function ProgressView({ engine, exerciseId, onBack }: { engine: Engine; exerciseId: string; onBack: () => void }) {
  const ex = engine.exercise(exerciseId);
  const eq = engine.equipment();
  const pts = engine.progress(exerciseId);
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
  const yName = pts[0]?.byAmount ? (ex.measure === "time" ? "seconds" : "reps") : ex.loadKind === "cable" || ex.loadKind === "dumbbell" || ex.loadKind === "vest" ? "lb" : ex.loadKind === "band" ? "band" : ex.measure === "time" ? "seconds" : "reps";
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
  const tickLabel = (v: number) => (byBand ? eq.bands[v]?.name ?? "" : String(v));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.y)}`).join("");
  const hp = hover !== null ? pts[hover] : null;
  return (
    <div class="subpage" ref={pageRef}>
      <div class="head">
        <button class="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <h1 style={{ flex: 1 }}>{ex.name}</h1>
      </div>
      <p class="sub">Best working set per workout, in {yName}. Warm-ups left out.</p>
      <div class="card">
        {pts.length === 0 ? (
          <p class="empty">No working sets yet.</p>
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
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${ex.name} progress`}>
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
        <span class="label">Every workout</span>
        <div class="stack" style={{ marginTop: 8 }}>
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
  const [name, setName] = useState("");
  if (open && engine.routines().some((r) => r.id === open)) return <RoutineEditor engine={engine} run={run} id={open} onBack={() => setOpen(null)} />;
  const rs = engine.routines();
  return (
    <>
      <div class="head"><h1>Routines</h1></div>
      <p class="sub">Your rotation runs top to bottom, then starts again.</p>
      {rs.map((r, i) => (
        <div class="card tight row" key={r.id}>
          <button class="btn ghost" style={{ flex: 1, justifyContent: "flex-start", padding: 0, color: "var(--t1)" }} onClick={() => setOpen(r.id)}>
            <span style={{ textAlign: "left" }}>{r.name}<br /><span class="muted">{r.blocks.flatMap((b) => b.exerciseIds).length} exercises</span></span>
          </button>
          <button class="icon-btn" aria-label="Move up" disabled={i === 0} onClick={() => run(() => engine.moveRoutine(r.id, -1))}><Icon name="up" /></button>
          <button class="icon-btn" aria-label="Move down" disabled={i === rs.length - 1} onClick={() => run(() => engine.moveRoutine(r.id, 1))}><Icon name="down" /></button>
        </div>
      ))}
      <button class="btn" onClick={() => setAdding(true)}><Icon name="plus" /> New routine</button>
      {adding && (
        <Sheet title="New routine" onClose={() => setAdding(false)}>
          <p class="sub">Start from a preset and adjust it, or build your own.</p>
          {engine.routinePresets().map((p) => (
            <SheetAction key={p.id} class="preset" act={() => run(() => setOpen(engine.addRoutineFromPreset(p.id)))}>
              <span class="preset-top"><b>{p.name}</b><small>{p.blocks.length} exercises</small></span>
              <span class="preset-about">{p.about}</span>
              <span class="preset-list">{p.names.join(" · ")}</span>
            </SheetAction>
          ))}
          <div class="preset blank">
            <span class="preset-top"><b>Blank routine</b></span>
            <input class="input" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} placeholder="Routine name" enterkeyhint="done" />
            <SheetAction class="btn" disabled={!name.trim()} act={() => run(() => { const id = engine.addRoutine(name.trim()); setName(""); setOpen(id); })}>Create blank</SheetAction>
          </div>
        </Sheet>
      )}
    </>
  );
}

function RoutineEditor({ engine, run, id, onBack }: { engine: Engine; run: Run; id: string; onBack: () => void }) {
  const r = engine.routines().find((x) => x.id === id)!;
  const [sheet, setSheet] = useState<null | "add" | "rename" | "warmup" | "new" | { edit: string } | { howto: string }>(null);
  const [text, setText] = useState("");
  const ref = useEnter<HTMLDivElement>(id, { y: 8, duration: 240 });
  return (
    <div class="subpage" ref={ref}>
      <div class="head">
        <button class="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <h1 style={{ flex: 1 }}>{r.name}</h1>
        <button class="btn sm" onClick={() => { setText(r.name); setSheet("rename"); }}>Rename</button>
      </div>
      {r.blocks.map((b, bi) => (
        <div class={b.exerciseIds.length > 1 ? "ss-group" : ""} key={bi}>
          {b.exerciseIds.length > 1 && <span class="label">Superset</span>}
          {b.exerciseIds.map((exId) => {
            const ex = engine.exercise(exId);
            return (
              <div class="card tight" key={exId}>
                <div class="row between">
                  <button class="btn ghost" style={{ padding: 0, color: "var(--t1)", justifyContent: "flex-start", flex: 1 }} onClick={() => setSheet({ edit: exId })}>
                    <span style={{ textAlign: "left" }}>{ex.name}<br /><span class="muted fig">{ex.sets} × {ex.min}–{ex.max}{ex.measure === "time" ? " s" : ""} · rest {ex.restSec} s</span></span>
                  </button>
                  <button class="howto-btn" onClick={() => setSheet({ howto: exId })}>How to</button>
                  <button class="btn ghost sm" onClick={() => run(() => engine.removeFromRoutine(id, exId))}>Remove</button>
                </div>
              </div>
            );
          })}
          <div class="blk-ctl">
            <button class="btn" aria-label="Move up" disabled={bi === 0} onClick={() => run(() => engine.moveBlock(id, bi, -1))}><Icon name="up" /></button>
            <button class="btn" aria-label="Move down" disabled={bi === r.blocks.length - 1} onClick={() => run(() => engine.moveBlock(id, bi, 1))}><Icon name="down" /></button>
            {b.exerciseIds.length > 1 ? (
              <button class="btn" onClick={() => run(() => engine.ungroup(id, bi))}>Split superset</button>
            ) : (
              bi < r.blocks.length - 1 && b.exerciseIds.length + r.blocks[bi + 1]!.exerciseIds.length <= 3 && <button class="btn" onClick={() => run(() => engine.groupWithNext(id, bi))}>Superset with next</button>
            )}
          </div>
        </div>
      ))}
      <button class="btn" onClick={() => setSheet("add")}><Icon name="plus" /> Add exercise</button>
      <button class="btn" onClick={() => { setText(r.warmup.join("\n")); setSheet("warmup"); }}>Edit warm-up checklist</button>
      {engine.routines().length > 1 && (
        <button class="btn ghost danger" onClick={() => run(() => { engine.deleteRoutine(id); onBack(); })}>Delete routine</button>
      )}

      {sheet === "rename" && (
        <Sheet title="Rename" onClose={() => setSheet(null)}>
          <input class="input" value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} enterkeyhint="done" />
          <SheetAction class="btn primary big" disabled={!text.trim()} act={() => run(() => engine.renameRoutine(id, text.trim()))}>Save</SheetAction>
        </Sheet>
      )}
      {sheet === "warmup" && (
        <Sheet title="Warm-up checklist" onClose={() => setSheet(null)}>
          <p class="sub">One item per line.</p>
          <textarea class="input" value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
          <SheetAction class="btn primary big" act={() => run(() => engine.setWarmup(id, text.split("\n")))}>Save</SheetAction>
        </Sheet>
      )}
      {sheet === "add" && (
        <Sheet title="Add exercise" onClose={() => setSheet(null)}>
          <button class="pick" onClick={() => setSheet("new")}><span><Icon name="plus" /> New exercise</span></button>
          {engine.exercises().map((e) => (
            <SheetAction class="pick" key={e.id} act={() => run(() => engine.addToRoutine(id, e.id))}>
              {e.name}<small>{e.loadKind}</small>
            </SheetAction>
          ))}
        </Sheet>
      )}
      {sheet === "new" && <ExerciseForm engine={engine} run={run} onClose={() => setSheet(null)} onCreated={(exId) => run(() => engine.addToRoutine(id, exId))} />}
      {sheet && typeof sheet === "object" && "howto" in sheet && <HowTo ex={engine.exercise(sheet.howto)} onClose={() => setSheet(null)} />}
      {sheet && typeof sheet === "object" && "edit" in sheet && <ExerciseForm engine={engine} run={run} exercise={engine.exercise(sheet.edit)} onClose={() => setSheet(null)} />}
    </div>
  );
}

const KINDS: [LoadKind, string][] = [["cable", "Cable"], ["dumbbell", "Dumbbell"], ["band", "Band"], ["vest", "Vest"], ["bodyweight", "Bodyweight"]];

function ExerciseForm({ engine, run, exercise, onClose, onCreated }: { engine: Engine; run: Run; exercise?: Exercise; onClose: () => void; onCreated?: (id: string) => void }) {
  const eq = engine.equipment();
  const [f, setF] = useState<Omit<Exercise, "id">>(() => exercise ?? { name: "", loadKind: "cable" as LoadKind, measure: "reps" as Measure, min: 8, max: 12, sets: 3, role: "accessory" as Role, startLoad: 20, restSec: 60, muscles: { primary: [], secondary: [] } });
  const ladder = ladderFor(f.loadKind, eq);
  const num = (k: "min" | "max" | "sets" | "restSec") => (e: Event) => setF({ ...f, [k]: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) });
  const save = () =>
    run(() => {
      if (exercise) engine.updateExercise(exercise.id, f);
      else onCreated?.(engine.addExercise({ ...f, name: f.name.trim() }));
      onClose();
    });
  const valid = f.name.trim() && f.min > 0 && f.max >= f.min && f.sets > 0;
  return (
    <Sheet title={exercise ? "Edit exercise" : "New exercise"} onClose={onClose}>
      <label class="field"><span>Name</span><input class="input" value={f.name} onInput={(e) => setF({ ...f, name: (e.target as HTMLInputElement).value })} /></label>
      <div class="grid2">
        <label class="field"><span>Equipment</span>
          <select class="input" value={f.loadKind} onChange={(e) => { const k = (e.target as HTMLSelectElement).value as LoadKind; setF({ ...f, loadKind: k, startLoad: ladderFor(k, eq)[0]!.value }); }}>
            {KINDS.map(([k, n]) => <option value={k} key={k}>{n}</option>)}
          </select>
        </label>
        <label class="field"><span>Measured in</span>
          <select class="input" value={f.measure} onChange={(e) => setF({ ...f, measure: (e.target as HTMLSelectElement).value as Measure })}>
            <option value="reps">Reps</option><option value="time">Seconds</option>
          </select>
        </label>
      </div>
      <div class="grid3">
        <label class="field"><span>Sets</span><input class="input" type="number" inputmode="numeric" value={f.sets} onInput={num("sets")} /></label>
        <label class="field"><span>Range from</span><input class="input" type="number" inputmode="numeric" value={f.min} onInput={num("min")} /></label>
        <label class="field"><span>to</span><input class="input" type="number" inputmode="numeric" value={f.max} onInput={num("max")} /></label>
      </div>
      <div class="grid2">
        <label class="field"><span>Rest (seconds)</span><input class="input" type="number" inputmode="numeric" value={f.restSec} onInput={num("restSec")} /></label>
        <label class="field"><span>Type</span>
          <select class="input" value={f.role} onChange={(e) => { const role = (e.target as HTMLSelectElement).value as Role; setF({ ...f, role, restSec: engine.settings().restDefaults[role] }); }}>
            <option value="compound">Compound</option><option value="accessory">Accessory</option><option value="hold">Hold or carry</option>
          </select>
        </label>
      </div>
      <div class="field">
        <span>Muscles · tap once for primary, twice for also works</span>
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
            return <button key={m} type="button" class={`mchip ${state}`} aria-pressed={state !== ""} onClick={cycle}>{MUSCLES[m]}</button>;
          })}
        </div>
      </div>
      {ladder.length > 1 && (
        <label class="field"><span>Starting load (used until you log it)</span>
          <select class="input" value={String(f.startLoad)} onChange={(e) => setF({ ...f, startLoad: Number((e.target as HTMLSelectElement).value) })}>
            {ladder.map((s) => <option value={String(s.value)} key={s.value}>{s.label}</option>)}
          </select>
        </label>
      )}
      <SheetAction class="btn primary big" disabled={!valid} act={save}>{exercise ? "Save" : "Add to routine"}</SheetAction>
    </Sheet>
  );
}

// ---------- Setup ----------

export function Setup({ engine, run, syncStatus }: { engine: Engine; run: Run; syncStatus: string }) {
  const s = engine.settings();
  const eq = engine.equipment();
  const set = (p: Partial<Settings>) => run(() => engine.updateSettings(p));
  const card = PRESETS[s.theme].card;
  const shownAccent = s.accent ? safeAccent(s.accent, card) : PRESETS[s.theme].acc;
  const syncText: Record<string, string> = { synced: "Saved online", pending: "Connecting…", offline: "Offline · saved on this phone, will sync later", local: "Saved on this phone only (open in Claude while signed in to sync)" };
  return (
    <>
      <div class="head"><h1>Setup</h1></div>

      <div class="card stack">
        <span class="label">Theme</span>
        {(Object.keys(PRESETS) as Settings["theme"][]).map((k) => (
          <label class="toggle theme-opt" key={k}>
            <span class="row"><span class="sw"><i style={{ background: PRESETS[k].bg }} /><i style={{ background: PRESETS[k].acc }} /></span>{PRESETS[k].name}</span>
            <input type="radio" name="theme" checked={s.theme === k} onChange={() => set({ theme: k })} />
          </label>
        ))}
        <div class="row between">
          <label class="row" style={{ gap: 12 }}>
            <input type="color" value={shownAccent} onInput={(e) => set({ accent: (e.target as HTMLInputElement).value })} style={{ width: 44, height: 44, border: 0, background: "none", padding: 0 }} />
            <span>Accent color</span>
          </label>
          {s.accent && <button class="btn sm" onClick={() => set({ accent: null })}>Use preset</button>}
        </div>
        {s.accent && s.accent.toLowerCase() !== shownAccent.toLowerCase() && <p class="muted">Lightened a little so button text and the progress line stay readable.</p>}
      </div>

      <div class="card stack">
        <span class="label">Warm-ups</span>
        <label class="toggle"><span>Warm-up checklist</span><input type="checkbox" checked={s.warmupChecklist} onChange={() => set({ warmupChecklist: !s.warmupChecklist })} /></label>
        <label class="toggle"><span>Ramp-up sets before the first heavy lift</span><input type="checkbox" checked={s.rampUpSets} onChange={() => set({ rampUpSets: !s.rampUpSets })} /></label>
      </div>

      <div class="card stack">
        <span class="label">Default rest for new exercises</span>
        {([["compound", "Compound"], ["accessory", "Accessory"], ["hold", "Holds and carries"]] as [Role, string][]).map(([k, n]) => (
          <div class="row between" key={k}>
            <span>{n}</span>
            <div style={{ width: 170 }}>
              <Stepper label="seconds" value={String(s.restDefaults[k])} onDown={() => set({ restDefaults: { ...s.restDefaults, [k]: Math.max(15, s.restDefaults[k] - 15) } })} onUp={() => set({ restDefaults: { ...s.restDefaults, [k]: s.restDefaults[k] + 15 } })} />
            </div>
          </div>
        ))}
      </div>

      <div class="card stack">
        <span class="label">Equipment</span>
        <div class="row between"><span>Dumbbells up to</span><div style={{ width: 170 }}><Stepper label="lb" value={String(eq.dumbbell.max)} onDown={() => run(() => engine.updateEquipment({ dumbbell: { ...eq.dumbbell, max: Math.max(eq.dumbbell.min, eq.dumbbell.max - eq.dumbbell.step) } }))} onUp={() => run(() => engine.updateEquipment({ dumbbell: { ...eq.dumbbell, max: eq.dumbbell.max + eq.dumbbell.step } }))} /></div></div>
        <div class="row between"><span>Dumbbell steps</span><div style={{ width: 170 }}><Stepper label="lb" value={String(eq.dumbbell.step)} onDown={() => run(() => engine.updateEquipment({ dumbbell: { ...eq.dumbbell, step: Math.max(2.5, eq.dumbbell.step - 2.5) } }))} onUp={() => run(() => engine.updateEquipment({ dumbbell: { ...eq.dumbbell, step: eq.dumbbell.step + 2.5 } }))} /></div></div>
        <div class="row between"><span>Vest bars ({eq.vest.barLb} lb each)</span><div style={{ width: 170 }}><Stepper label="bars" value={String(eq.vest.bars)} onDown={() => run(() => engine.updateEquipment({ vest: { ...eq.vest, bars: Math.max(1, eq.vest.bars - 1) } }))} onUp={() => run(() => engine.updateEquipment({ vest: { ...eq.vest, bars: eq.vest.bars + 1 } }))} /></div></div>
        <p class="muted fig">Cable plates: {eq.cablePlates.map((p) => `${p.count} × ${p.weight}`).join(", ")} lb · Bands: {eq.bands.map((b) => b.name).join(", ")}</p>
      </div>

      <div class="card row">
        <span class={`status-dot ${syncStatus}`} />
        <span class="sub">{syncText[syncStatus] ?? syncStatus}</span>
      </div>
      <p class="muted" style={{ textAlign: "center" }}>Weights in pounds. Add this page to your home screen from the browser menu.</p>
    </>
  );
}
