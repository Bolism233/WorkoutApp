import { useEffect, useMemo, useState } from "preact/hooks";
import type { Engine, ExerciseView, Summary, WorkoutView } from "../engine/engine";
import { ladderFor, platesFor, stepIndex } from "../engine/ladder";
import { HowTo } from "./howto";
import { MOVES, MoveFigure } from "./figure";
import { enter, tick, useEnter } from "./motion";
import { BigLoad, Icon, Sheet, SheetAction, Stepper, fmtUnit, setText } from "./parts";

type Run = (fn: () => void) => void;

function workingCount(e: ExerciseView) {
  return e.logged.filter((s) => !s.warmup).length;
}

/** The exercise to show: first unfinished block; inside a superset, the one with the fewest sets so far. */
function autoFocus(v: WorkoutView): string | null {
  for (const b of v.blocks) {
    const open = b.exercises.filter((e) => !e.done);
    if (!open.length) continue;
    return open.reduce((m, e) => (workingCount(e) < workingCount(m) ? e : m)).exercise.id;
  }
  return null;
}

export function WorkoutScreen({ engine, run, onRest, onFinished }: { engine: Engine; run: Run; onRest: (sec: number) => void; onFinished: (s: Summary) => void }) {
  const v = engine.workoutView()!;
  const [picked, setPicked] = useState<string | null>(null);
  const [warmDone, setWarmDone] = useState<string[]>([]);
  const [warmOpen, setWarmOpen] = useState(v.workout.sets.length === 0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const all = v.blocks.flatMap((b) => b.exercises);
  const pickedView = picked ? all.find((e) => e.exercise.id === picked && !e.done) : undefined;
  const focusId = pickedView ? picked : autoFocus(v);
  const remaining = all.filter((e) => !e.done).length;
  const mins = Math.max(0, Math.round((now - v.workout.startedAt) / 60000));

  const finish = () =>
    run(() => {
      onFinished(engine.finishWorkout());
    });

  return (
    <>
      <div class="wo-head">
        <div class="row between">
          <div>
            <h1>{v.routine.name}</h1>
            <span class="muted fig">{mins} min · {all.length - remaining} of {all.length} done</span>
          </div>
          <button class={`btn sm ${remaining ? "" : "primary"}`} onClick={() => (remaining ? setConfirmFinish(true) : finish())}>Finish</button>
        </div>
      </div>

      {v.warmup.length > 0 && (
        <div class="card tight">
          <button class="row between btn ghost" style={{ width: "100%", padding: 0, minHeight: 36 }} onClick={() => setWarmOpen(!warmOpen)}>
            <span style={{ color: "var(--t1)" }}>Warm-up · about 5 min</span>
            <span class="muted">{warmDone.length}/{v.warmup.length}</span>
          </button>
          {warmOpen && (
            <div class="stack" style={{ marginTop: 4 }} ref={(el) => { if (el && !el.dataset.in) { el.dataset.in = "1"; enter(el, { y: 6, duration: 220 }); } }}>
              {v.warmup.map((w) => {
                const done = warmDone.includes(w);
                return (
                  <label class={`check ${done ? "done" : ""}`} key={w}>
                    <input type="checkbox" checked={done} onChange={() => setWarmDone(done ? warmDone.filter((x) => x !== w) : [...warmDone, w])} />
                    <span>{w}</span>
                  </label>
                );
              })}
              <button class="btn sm" onClick={() => setWarmOpen(false)}>Done warming up</button>
            </div>
          )}
        </div>
      )}

      {v.blocks.map((b, bi) => {
        const body = b.exercises.map((e, i) =>
          e.exercise.id === focusId ? (
            <ExerciseCard key={e.exercise.id} engine={engine} run={run} view={e} pos={`${all.indexOf(e) + 1} of ${all.length}`} onRest={onRest} onDone={() => setPicked(null)} />
          ) : (
            <MiniRow key={e.exercise.id} e={e} engine={engine} onOpen={() => setPicked(e.exercise.id)} label={b.superset ? String.fromCharCode(65 + i) : undefined} />
          ),
        );
        return b.superset ? (
          <div class="ss-group" key={bi}>
            <span class="label">Superset · rest after the last one</span>
            {body}
          </div>
        ) : (
          body
        );
      })}

      {remaining === 0 && (
        <button class="btn primary big" onClick={finish}>Finish workout</button>
      )}

      {confirmFinish && (
        <Sheet title="Finish now?" onClose={() => setConfirmFinish(false)}>
          <p class="sub">{remaining} {remaining === 1 ? "exercise isn't" : "exercises aren't"} finished. They won't count against your progress.</p>
          <button class="btn primary big" onClick={finish}>Finish workout</button>
          <SheetAction class="btn big" act={() => {}}>Keep going</SheetAction>
        </Sheet>
      )}
    </>
  );
}

function MiniRow({ e, engine, onOpen, label }: { e: ExerciseView; engine: Engine; onOpen: () => void; label?: string }) {
  const n = workingCount(e);
  const eq = engine.equipment();
  const status = e.skipped ? "Skipped" : e.done ? "Done" : n ? `${n} of ${e.target.sets}` : setText(e.exercise, eq, e.target.load, e.target.amount);
  return (
    <button class={`mini-ex ${e.done ? "done" : ""}`} onClick={onOpen} disabled={e.done && !e.skipped ? false : undefined}>
      <span class="row" style={{ gap: 8 }}>
        {label && <span class="ss-tag">{label}</span>}
        <span class="nm">{e.exercise.name}</span>
      </span>
      <span class={`st fig ${e.done && !e.skipped ? "ok" : ""}`}>{status}</span>
    </button>
  );
}

function ExerciseCard({ engine, run, view, pos, onRest, onDone }: { engine: Engine; run: Run; view: ExerciseView; pos: string; onRest: (s: number) => void; onDone: () => void }) {
  const ex = view.exercise;
  const eq = engine.equipment();
  const t = view.target;
  const working = view.logged.filter((s) => !s.warmup);
  const lastLogged = working.at(-1);
  const ladder = useMemo(() => ladderFor(ex.loadKind, eq), [ex.loadKind, eq]);
  const [load, setLoad] = useState(lastLogged?.load ?? t.load);
  const [amount, setAmount] = useState(t.amount);
  const [adjust, setAdjust] = useState(false);
  const [more, setMore] = useState<null | "menu" | "swap" | "howto">(null);
  // when the focused exercise or the logged count changes, reset the entry to the plan
  useEffect(() => {
    setLoad(lastLogged?.load ?? t.load);
    setAmount(t.amount);
  }, [ex.id, working.length]);

  const inc = ex.measure === "time" ? 5 : 1;
  const idx = stepIndex(ladder, load);
  const loadLabel = engine.labelFor(ex.id, load);
  const unit = fmtUnit(ex);
  const rangeText = `${ex.min}–${ex.max}${unit}`;
  const setsLeft = Math.max(0, t.sets - working.length);

  const log = () =>
    run(() => {
      tick();
      const r = engine.logSet(ex.id, { load, amount });
      setAdjust(false);
      if (r.restSec) onRest(r.restSec);
      onDone();
    });

  const logRamp = (l: number, a: number) => run(() => void engine.logSet(ex.id, { load: l, amount: a, warmup: true }));
  const rampLogged = (l: number) => view.logged.some((s) => s.warmup && s.load === l);

  const cardRef = useEnter<HTMLDivElement>(ex.id, { y: 10, scale: 0.985, duration: 280 });
  return (
    <div class="card ex-card" ref={cardRef}>
      <div class="top">
        <h3>{ex.name}</h3>
        <button class="howto-btn" onClick={() => setMore("howto")}>How to</button>
      </div>
      <span class="muted">{view.swappedFrom ? `Instead of ${engine.exercise(view.swappedFrom).name}` : pos}</span>

      <div class="target">
        <div>
          <BigLoad ex={ex} eq={eq} load={load} />
          <div class="aim">
            Target <b class="fig">{t.sets} × {t.amount}{unit}</b> · range {rangeText}
          </div>
          {t.movedUp && working.length === 0 && <div class="up">Up a step since last time</div>}
        </div>
        {MOVES[ex.id] && (
          <button class="fig-btn" onClick={() => setMore("howto")} aria-label={`How to do ${ex.name}`}>
            <MoveFigure id={ex.id} compact />
          </button>
        )}
      </div>
      {ex.loadKind === "cable" && <div class="muted fig" style={{ marginTop: 6 }}>Load {(platesFor(load, eq) ?? []).join(" + ")}</div>}
      {t.hint && <div class="hint">{t.hint}</div>}
      {view.last && (
        <div class="last fig">Last time · {view.last.amounts.map((a) => setText(ex, eq, view.last!.load, a)).join(", ")}</div>
      )}

      {view.rampUp.length > 0 && working.length === 0 && (
        <div>
          <div class="label" style={{ marginTop: 12 }}>Ramp-up sets · tap when done</div>
          <div class="ramp">
            {view.rampUp.map((r) => (
              <button key={r.load} class={`chip fig ${rampLogged(r.load) ? "done" : ""}`} disabled={rampLogged(r.load)} onClick={() => logRamp(r.load, r.amount)}>
                {setText(ex, eq, r.load, r.amount)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div class="sets">
        {working.map((s, i) => (
          <LoggedSet key={s.id} n={i + 1} text={setText(ex, eq, s.load, s.amount)} hit={s.amount >= t.amount} short={t.amount - s.amount} />
        ))}
        {Array.from({ length: setsLeft }, (_, i) => (
          <div class={`set plan ${i === 0 ? "cur" : ""}`} key={`p${i}`}>
            <span class="n">{working.length + i + 1}</span>
            <span class="v">{setText(ex, eq, load, i === 0 ? amount : t.amount)}</span>
            <span class="r">{i === 0 ? "Now" : ""}</span>
          </div>
        ))}
      </div>

      {adjust && (
        <div class="adjust">
          {ladder.length > 1 ? (
            <Stepper label={ex.loadKind === "band" ? "band" : ex.loadKind === "vest" ? "vest" : "lb"} value={loadLabel.replace(" lb", "")} onDown={() => setLoad(ladder[Math.max(0, idx - 1)]!.value)} onUp={() => setLoad(ladder[Math.min(ladder.length - 1, idx + 1)]!.value)} />
          ) : (
            <div />
          )}
          <Stepper label={ex.measure === "time" ? "seconds" : "reps"} value={String(amount)} onDown={() => setAmount(Math.max(0, amount - inc))} onUp={() => setAmount(amount + inc)} />
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <button class="btn primary big fig" onClick={log}>
          Log {setText(ex, eq, load, amount)}
        </button>
        <div class="actions">
          <button class="btn" onClick={() => setAdjust(!adjust)}>{adjust ? "Hide adjust" : "Adjust"}</button>
          <button class="btn" onClick={() => setMore("menu")} aria-label="More options"><Icon name="more" /> More</button>
        </div>
      </div>

      {more === "menu" && (
        <Sheet title={ex.name} onClose={() => setMore(null)}>
          <button class="pick" onClick={() => setMore("swap")}>Swap for today<small>Your routine stays the same</small></button>
          {view.swappedFrom && (
            <SheetAction class="pick" act={() => run(() => engine.swapExercise(view.swappedFrom!, view.swappedFrom!))}>
              Back to {engine.exercise(view.swappedFrom).name}
            </SheetAction>
          )}
          <SheetAction class="pick" act={() => run(() => { engine.skipExercise(view.swappedFrom ?? ex.id); onDone(); })}>
            Skip today<small>Won't count against progress</small>
          </SheetAction>
        </Sheet>
      )}
      {more === "howto" && <HowTo ex={ex} onClose={() => setMore(null)} />}
      {more === "swap" && (
        <Sheet title="Swap for today" onClose={() => setMore(null)}>
          {engine
            .exercises()
            .filter((o) => o.id !== ex.id)
            .map((o) => (
              <SheetAction class="pick" key={o.id} act={() => run(() => engine.swapExercise(view.swappedFrom ?? ex.id, o.id))}>
                {o.name}<small>{o.loadKind}</small>
              </SheetAction>
            ))}
        </Sheet>
      )}
    </div>
  );
}

/** A set that was just logged rises into place, so the log visibly heard the tap. */
function LoggedSet({ n, text, hit, short }: { n: number; text: string; hit: boolean; short: number }) {
  const ref = useEnter<HTMLDivElement>(null, { y: 6, scale: 0.98, duration: 220 });
  return (
    <div class={`set ${hit ? "hit" : ""}`} ref={ref}>
      <span class="n">{n}</span>
      <span class="v">{text}</span>
      <span class="r">{hit ? "Hit" : `${short} short`}</span>
    </div>
  );
}

export function SummaryScreen({ s, onDone }: { s: Summary; onDone: () => void }) {
  // the one moment worth a little ceremony: the summary pieces arrive one after another
  const a = useEnter<HTMLDivElement>(null, { y: 10, duration: 320 });
  const b = useEnter<HTMLDivElement>(null, { y: 10, duration: 320, delay: 70 });
  const c = useEnter<HTMLButtonElement>(null, { y: 10, duration: 320, delay: 130 });
  return (
    <>
      <div class="head"><h1>Workout done</h1></div>
      <div class="card" ref={a}>
        <p class="sub">{s.routineName}</p>
        <div class="sum">
          <div><div class="big" style={{ fontSize: 48 }}>{s.workingSets}</div><span class="label">sets</span></div>
          <div><div class="big" style={{ fontSize: 48 }}>{s.minutes}</div><span class="label">minutes</span></div>
        </div>
      </div>
      <div class="card" ref={b}>
        <h3 style={{ fontSize: 15, fontWeight: 500, marginBottom: 8 }}>Moving up next time</h3>
        {s.movedUp.length ? (
          <ul class="preview" style={{ margin: 0 }}>{s.movedUp.map((n) => <li key={n}><span class="up">↑</span>{n}</li>)}</ul>
        ) : (
          <p class="sub">Nothing yet. Same loads next time, aiming for more reps.</p>
        )}
      </div>
      <button class="btn primary big" ref={c} onClick={onDone}>Done</button>
    </>
  );
}
