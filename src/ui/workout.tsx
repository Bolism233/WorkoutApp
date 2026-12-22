import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Engine, ExerciseView, Summary, WorkoutView } from "../engine/engine";
import { ladderFor, platesFor, platesPerSide, stepDown, stepUp } from "../engine/ladder";
import type { SetLog } from "../engine/types";
import { MOVES, MoveFigure, warmupMove } from "./figure";
import { PlaceSwitch } from "./gear";
import { ExercisePicker } from "./picker";
import { HowTo } from "./howto";
import { EASE, reducedMotion, tick, useEnter } from "./motion";
import { BigLoad, Icon, Sheet, SheetAction, Stepper, fmtUnit, setText } from "./parts";
import { EditSet } from "./screens";
import { bandName, exName, kindName, loadLabel, nameText, t, topHint, warmupText } from "./i18n";

type Run = (fn: () => void) => void;

export interface RestState {
  left: number;
  total: number;
  nudge: (d: number) => void;
  skip: () => void;
}

/**
 * The workout as a series of stages you move through one at a time:
 * warm-up → each exercise (or superset) → finish. Only the current stage is on screen; the rest is a
 * tap away in the Upcoming sheet. Rest between sets takes the whole screen and says what's next.
 */
type Stage = { kind: "warmup" } | { kind: "block"; block: number } | { kind: "finish" };

const working = (e: ExerciseView) => e.logged.filter((s) => !s.warmup);

function stagesOf(v: WorkoutView): Stage[] {
  return [...(v.warmup.length ? [{ kind: "warmup" } as Stage] : []), ...v.blocks.map((_, i): Stage => ({ kind: "block", block: i })), { kind: "finish" }];
}

const blockDone = (v: WorkoutView, i: number) => v.blocks[i]!.exercises.every((e) => e.done);

/** The exercise to do next inside a block: in a superset, the one with the fewest sets so far (A, then B, then A…). */
function focusIn(v: WorkoutView, i: number, picked: string | null): ExerciseView {
  const ex = v.blocks[i]!.exercises;
  const chosen = picked ? ex.find((e) => e.exercise.id === picked) : undefined;
  if (chosen) return chosen;
  const open = ex.filter((e) => !e.done);
  if (!open.length) return ex[0]!;
  return open.reduce((m, e) => (working(e).length < working(m).length ? e : m));
}

/** Pending ramp-up sets for an exercise: the planned ones not yet logged. */
function pendingRamp(e: ExerciseView) {
  if (working(e).length) return [];
  return e.rampUp.filter((r) => !e.logged.some((s) => s.warmup && s.load === r.load));
}

/** How to set up for an exercise, in words: plates, band, vest bars or machine weight. */
function setupHint(e: ExerciseView, eng: Engine, load: number): string {
  const eq = eng.equipment();
  switch (e.exercise.loadKind) {
    case "cable": {
      if (eq.cableStack) return t("Set the stack to {n} lb", { n: load });
      const p = platesFor(load, eq);
      return p ? t("Load {p}", { p: p.join(" + ") }) : t("Load {n} lb", { n: load });
    }
    case "barbell": {
      const p = platesPerSide(load, eq);
      return !p ? t("Load {n} lb", { n: load }) : p.length ? t("Load {p} on each side", { p: p.join(" + ") }) : t("Empty bar");
    }
    case "machine":
      return t("Set the machine to {n} lb", { n: load });
    case "band":
      return t("{band} band", { band: bandName(eq.bands[load]?.name ?? "Band") });
    case "vest":
      return load ? t("Vest with {n} bars ({lb} lb)", { n: load, lb: load * eq.vest.barLb }) : t("Vest off");
    case "dumbbell":
      return t("Dumbbells at {n} lb", { n: load });
    case "bodyweight":
      return t("No equipment");
  }
}

export function WorkoutScreen({ engine, run, rest, onRest, onFinished, onCancel }: { engine: Engine; run: Run; rest: RestState | null; onRest: (sec: number) => void; onFinished: (s: Summary) => void; onCancel: () => void }) {
  const v = engine.workoutView()!;
  const stages = stagesOf(v);
  const finishIdx = stages.length - 1;
  const blockIdx = (b: number) => b + (v.warmup.length ? 1 : 0);
  const [warmDone, setWarmDone] = useState<string[]>([]);
  const [warmSkipped, setWarmSkipped] = useState(v.workout.sets.length > 0);
  const stageDone = (s: Stage) => (s.kind === "warmup" ? warmSkipped : s.kind === "block" ? blockDone(v, s.block) : false);
  const firstOpen = () => {
    const i = stages.findIndex((s) => s.kind !== "finish" && !stageDone(s));
    return i < 0 ? finishIdx : i;
  };
  const [idx, setIdx] = useState(firstOpen);
  const [dir, setDir] = useState<1 | -1>(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [rampSkipped, setRampSkipped] = useState(false);
  const [sheet, setSheet] = useState<null | "upcoming" | "finish">(null);
  const [lastSetup, setLastSetup] = useState<{ id: string; load: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const go = (i: number, why: "forward" | "back" | "jump" = "jump") => {
    setDir(why === "back" || (why === "jump" && i < idx) ? -1 : 1);
    setIdx(Math.max(0, Math.min(finishIdx, i)));
    setPicked(null);
  };
  // stages slide in from the side they come from: forward from the right, back from the left
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const reduce = reducedMotion();
    el.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: "translateX(0)" }], { duration: reduce ? 150 : 280, easing: EASE.out });
  }, [idx]);

  const stage = stages[idx]!;
  const current = stage.kind === "block" ? focusIn(v, stage.block, picked) : null;
  const exerciseNo = stage.kind === "block" ? stage.block + 1 : 0;

  /** After a set: stay in a superset (next partner), or move on once the block is done. */
  const afterLog = (exId: string, load: number) => {
    setLastSetup({ id: exId, load });
    const nv = engine.workoutView()!;
    if (stage.kind === "block" && blockDone(nv, stage.block)) {
      const order = [...stages.keys()].filter((i) => i > idx).concat([...stages.keys()].filter((i) => i < idx));
      const next = order.find((i) => stages[i]!.kind === "block" && !blockDone(nv, (stages[i] as { block: number }).block));
      go(next ?? finishIdx, "forward");
    } else setPicked(null);
  };

  const finish = () => run(() => onFinished(engine.finishWorkout()));
  // Undo from the rest screen: take back the set that started this rest, and stop the timer
  const latest = [...v.workout.sets].sort((a, b) => b.at - a.at)[0] ?? null;
  const undoLatest = latest
    ? () =>
        run(() => {
          tick();
          const back = stages.findIndex((s) => s.kind === "block" && v.blocks[s.block]!.exercises.some((e) => e.exercise.id === latest.exerciseId));
          engine.deleteSet(latest.id);
          rest?.skip();
          if (back >= 0 && back !== idx) go(back, "back");
        })
    : null;
  const doneCount = v.blocks.filter((_, i) => blockDone(v, i)).length;
  // the next unfinished exercise after this one, wrapping round to any that were jumped past
  const nextName = (() => {
    const order = [...stages.keys()].filter((i) => i > idx).concat([...stages.keys()].filter((i) => i < idx));
    for (const i of order) {
      const s = stages[i]!;
      if (s.kind === "block" && !blockDone(v, s.block)) return v.blocks[s.block]!.exercises.map((e) => exName(e.exercise)).join(" + ");
    }
    return null;
  })();

  // what the rest screen previews: the set about to happen and whether anything needs changing
  const upNext = (() => {
    if (!current || stage.kind !== "block") return null;
    const ramp = rampSkipped ? [] : pendingRamp(current);
    const load = ramp[0]?.load ?? (working(current).at(-1)?.load ?? current.target.load);
    const amount = ramp[0]?.amount ?? current.target.amount;
    const n = working(current).length + 1;
    const same = lastSetup && lastSetup.id === current.exercise.id && lastSetup.load === load;
    return {
      title: exName(current.exercise),
      set: ramp.length ? t("Warm-up set · {s}", { s: setText(current.exercise, engine.equipment(), load, amount) }) : t("Set {a} of {b} · {s}", { a: n, b: current.target.sets, s: setText(current.exercise, engine.equipment(), load, amount) }),
      hint: same ? t("Same setup") : setupHint(current, engine, load),
    };
  })();

  return (
    <>
      <div class="wo-head">
        <div class="row between">
          {/* On the first step, before any set is logged, back returns to Today so another routine can be picked. */}
          {idx === 0 && v.workout.sets.length === 0
            ? <button class="icon-btn" aria-label={t("Back to today")} onClick={() => run(() => { engine.cancelWorkout(); onCancel(); })}><Icon name="back" /></button>
            : <button class="icon-btn" aria-label={t("Previous")} disabled={idx === 0} onClick={() => go(idx - 1, "back")}><Icon name="back" /></button>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1>{nameText(v.routine.name)}</h1>
            <span class="muted fig">{stage.kind === "warmup" ? t("Warm-up · {a} of {b}", { a: warmDone.length, b: v.warmup.length }) : `${stage.kind === "finish" ? t("Finish") : t("Exercise {a} of {b}", { a: exerciseNo, b: v.blocks.length })} · ${t("{n} done", { n: doneCount })}`}</span>
          </div>
          <button class="btn sm" onClick={() => (doneCount === v.blocks.length ? finish() : setSheet("finish"))}>{t("Finish")}</button>
        </div>
        <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={stages.length - 1} aria-valuenow={idx}>
          {stages.slice(0, -1).map((s, i) => <i key={i} class={i === idx ? "cur" : stageDone(s) ? "done" : ""} />)}
        </div>
      </div>

      <div class="stage" ref={stageRef} key={idx}>
        {stage.kind === "warmup" && (
          <WarmupStage items={v.warmup} done={warmDone} setDone={setWarmDone} onStart={() => { setWarmSkipped(true); go(firstOpenBlock(), "forward"); }} onSkip={() => { setWarmSkipped(true); go(firstOpenBlock(), "forward"); }} />
        )}
        {stage.kind === "block" && current && (
          <BlockStage
            key={current.exercise.id}
            engine={engine}
            run={run}
            v={v}
            block={stage.block}
            current={current}
            onPick={setPicked}
            rampSkipped={rampSkipped}
            onSkipRamp={() => setRampSkipped(true)}
            onRest={onRest}
            onLogged={afterLog}
            onContinue={() => go(firstOpen(), "forward")}
            onUndo={() => rest?.skip()}
          />
        )}
        {stage.kind === "finish" && <FinishStage v={v} onFinish={finish} onBack={() => go(firstOpen(), "back")} />}
      </div>

      {stage.kind !== "finish" && (
        <div class="peek">
          <span class="muted">{nextName ? <>{t("Next · ")}<b>{nextName}</b></> : t("Last one")}</span>
          <button class="btn sm" onClick={() => setSheet("upcoming")}>{t("Upcoming")} <Icon name="up" /></button>
        </div>
      )}

      {rest && <RestScreen rest={rest} next={upNext} onUndo={undoLatest} />}

      {sheet === "upcoming" && (
        <Sheet title={t("Today's workout")} onClose={() => setSheet(null)}>
          {stages.map((s, i) => {
            const label = s.kind === "warmup" ? t("Warm-up") : s.kind === "finish" ? t("Finish") : v.blocks[s.block]!.exercises.map((e) => exName(e.exercise)).join(" + ");
            const status =
              i === idx ? t("Now")
              : s.kind === "warmup" ? (warmSkipped ? t("Done") : "")
              : s.kind === "block" ? (blockDone(v, s.block) ? t("Done") : v.blocks[s.block]!.exercises.length > 1 ? t("Superset") : setText(v.blocks[s.block]!.exercises[0]!.exercise, engine.equipment(), v.blocks[s.block]!.exercises[0]!.target.load, v.blocks[s.block]!.exercises[0]!.target.amount))
              : "";
            return (
              <SheetAction key={i} class={`pick ${i === idx ? "now" : ""} ${status === t("Done") ? "past" : ""}`} act={() => go(i)}>
                {label}<small class="fig">{status}</small>
              </SheetAction>
            );
          })}
          <p class="muted">{t("Tap any exercise to do it now. Skip or swap from the exercise's More button.")}</p>
        </Sheet>
      )}
      {sheet === "finish" && (
        <Sheet title={t("Finish now?")} onClose={() => setSheet(null)}>
          <p class="sub">{t(v.blocks.length - doneCount === 1 ? "{n} exercise isn't finished. It won't count against your progress." : "{n} exercises aren't finished. They won't count against your progress.", { n: v.blocks.length - doneCount })}</p>
          <button class="btn primary big" onClick={finish}>{t("Finish workout")}</button>
          <SheetAction class="btn big" act={() => {}}>{t("Keep going")}</SheetAction>
        </Sheet>
      )}
    </>
  );

  function firstOpenBlock() {
    const i = stages.findIndex((s) => s.kind === "block" && !blockDone(v, s.block));
    return i < 0 ? finishIdx : i;
  }
}

/**
 * Warm-up: the current item is shown large with its movement; tap it when done and it's crossed off,
 * and the next one comes up. Tap a crossed-off item to bring it back.
 */
function WarmupStage({ items, done, setDone, onStart, onSkip }: { items: string[]; done: string[]; setDone: (d: string[]) => void; onStart: () => void; onSkip: () => void }) {
  const current = items.find((w) => !done.includes(w)) ?? null;
  const move = current ? warmupMove(current) : null;
  const figRef = useEnter<HTMLDivElement>(current, { y: 10, scale: 0.985, duration: 260 });
  const toggle = (w: string) => {
    tick();
    setDone(done.includes(w) ? done.filter((x) => x !== w) : [...done, w]);
  };
  return (
    <div class="card stack warmup">
      <div class="row between">
        <h2 class="stage-title">{t("Warm-up")}</h2>
        <span class="muted fig">{done.length} / {items.length}</span>
      </div>
      {current ? (
        <div class="wu-now" ref={figRef}>
          {move && <div class="wu-fig"><MoveFigure id={move} compact /></div>}
          <div class="wu-name">{warmupText(current)}</div>
          <button class="btn primary big" onClick={() => toggle(current)}>{t("Done · next")}</button>
        </div>
      ) : (
        <div class="wu-now" ref={figRef}>
          <div class="wu-name">{t("Warmed up")}</div>
          <p class="sub">{t("Every item is crossed off.")}</p>
        </div>
      )}
      <ol class="wu-list">
        {items.map((w) => {
          const d = done.includes(w);
          return (
            <li key={w} class={`wu-item ${d ? "done" : ""} ${w === current ? "cur" : ""}`}>
              <span>{warmupText(w)}</span>
              {d && <button class="undo" onClick={() => toggle(w)} aria-label={`${t("Undo")} ${warmupText(w)}`}><Icon name="undo" />{t("Undo")}</button>}
            </li>
          );
        })}
      </ol>
      {current ? (
        <button class="btn ghost" onClick={onSkip}>{t("Skip warm-up")}</button>
      ) : (
        <button class="btn primary big" onClick={onStart}>{t("Start lifting")}</button>
      )}
    </div>
  );
}

function BlockStage(p: {
  engine: Engine;
  run: Run;
  v: WorkoutView;
  block: number;
  current: ExerciseView;
  onPick: (id: string) => void;
  rampSkipped: boolean;
  onSkipRamp: () => void;
  onRest: (s: number) => void;
  onLogged: (exId: string, load: number) => void;
  onContinue: () => void;
  onUndo: () => void;
}) {
  const { engine, run, v, block, current } = p;
  const b = v.blocks[block]!;
  const rounds = b.superset ? Math.max(...b.exercises.map((e) => e.target.sets)) : 0;
  const round = b.superset ? Math.min(rounds, Math.min(...b.exercises.map((e) => working(e).length)) + 1) : 0;
  return (
    <>
      {b.superset && (
        <div class="ss-head">
          <span class="label">{t("Superset · round {a} of {b}", { a: round, b: rounds })}</span>
          <div class="ss-tabs" role="tablist">
            {b.exercises.map((e, i) => (
              <button key={e.exercise.id} role="tab" aria-selected={e.exercise.id === current.exercise.id} class={`ss-tab ${e.exercise.id === current.exercise.id ? "on" : ""} ${e.done ? "done" : ""}`} onClick={() => p.onPick(e.exercise.id)}>
                <span class="ss-tag">{String.fromCharCode(65 + i)}</span>{exName(e.exercise)}
              </button>
            ))}
          </div>
        </div>
      )}
      <ExerciseFocus {...p} />
    </>
  );
}

function ExerciseFocus({ engine, run, current: view, rampSkipped, onSkipRamp, onRest, onLogged, onContinue, onUndo }: Parameters<typeof BlockStage>[0]) {
  const ex = view.exercise;
  const eq = engine.equipment();
  const tg = view.target;
  const done = working(view);
  const ramp = rampSkipped ? [] : pendingRamp(view);
  const inRamp = ramp.length > 0;
  const plan = inRamp ? { load: ramp[0]!.load, amount: ramp[0]!.amount } : { load: done.at(-1)?.load ?? tg.load, amount: tg.amount };
  const ladder = useMemo(() => ladderFor(ex, eq), [ex, eq]);
  const [load, setLoad] = useState(plan.load);
  const sides = ex.loadKind === "barbell" ? platesPerSide(load, eq) : null;
  const [amount, setAmount] = useState(plan.amount);
  const [adjust, setAdjust] = useState(false);
  const [more, setMore] = useState<null | "menu" | "swap" | "howto">(null);
  const [edit, setEdit] = useState<SetLog | null>(null);
  // reset the entry to the plan whenever the step changes
  const stepKey = `${engine.place()}:${ex.id}:${done.length}:${ramp.length}`;
  useLayoutEffect(() => {
    setLoad(plan.load);
    setAmount(plan.amount);
  }, [stepKey]);
  const inc = ex.measure === "time" ? 5 : 1;
  const unit = fmtUnit(ex);
  const finished = view.done;
  const rampTotal = view.rampUp.length;
  const rampNo = rampTotal - ramp.length + 1;

  // the most recent set of this exercise, warm-up or working, is the one Undo takes back
  const lastSet = [...view.logged].sort((a, b) => b.at - a.at)[0] ?? null;
  const undoLast = () =>
    run(() => {
      if (!lastSet) return;
      tick();
      engine.deleteSet(lastSet.id);
      onUndo();
    });

  const log = () =>
    run(() => {
      tick();
      const r = engine.logSet(ex.id, { load, amount, warmup: inRamp });
      setAdjust(false);
      if (r.restSec) onRest(r.restSec);
      onLogged(ex.id, load);
    });

  return (
    <div class="card ex-card">
      <div class="top">
        <h3>{exName(ex)}</h3>
        <button class="howto-btn" onClick={() => setMore("howto")}>{t("How to")}</button>
      </div>
      <span class="muted">
        {view.swappedFrom ? t("Instead of {name} · ", { name: exName(engine.exercise(view.swappedFrom)) }) : ""}
        {finished ? (view.skipped ? t("Skipped today") : t("Done")) : inRamp ? t("Warm-up set {a} of {b}", { a: rampNo, b: rampTotal }) : t("Set {a} of {b}", { a: done.length + 1, b: tg.sets })}
      </span>

      <div class="target">
        <div>
          <BigLoad key={ex.id} ex={ex} eq={eq} load={load} />
          <div class="aim">
            {inRamp ? <>{t("Light set · ")}<b class="fig">{amount}{unit || ` ${t("reps")}`}</b>{t(" to warm up")}</> : <>{t("Target")} <b class="fig">{tg.sets} × {tg.amount}{unit}</b> · {t("range")} {ex.min}–{ex.max}{unit}</>}
          </div>
          {tg.movedUp && done.length === 0 && !inRamp && <div class="up">{t("Up a step since last time")}</div>}
          {ex.loadKind === "cable" && !eq.cableStack && <div class="muted fig" style={{ marginTop: "4px" }}>{t("Load")} {(platesFor(load, eq) ?? []).join(" + ")}</div>}
          {sides && <div class="muted fig" style={{ marginTop: "4px" }}>{sides.length ? t("{p} each side", { p: sides.join(" + ") }) : t("Empty bar")}</div>}
        </div>
        {MOVES[ex.id] && (
          <button class="fig-btn" onClick={() => setMore("howto")} aria-label={`${t("How to")} · ${exName(ex)}`}>
            <MoveFigure id={ex.id} compact />
          </button>
        )}
      </div>
      {tg.top && !inRamp && <div class="hint">{topHint(ex)}</div>}
      {view.firstHere && !finished && view.logged.length === 0 && (
        <div class="last">{t(engine.place() === "gym" ? "First time with this at the gym. Tap Adjust to find your weight." : "First time with this at home. Tap Adjust to find your weight.")}</div>
      )}
      {view.last && <div class="last fig">{t("Last time")} · {view.last.amounts.map((a) => setText(ex, eq, view.last!.load, a)).join(", ")}</div>}

      <div class="dots" aria-label={t("Sets")}>
        {Array.from({ length: Math.max(tg.sets, done.length) }, (_, i) => {
          const s = done[i];
          return s ? (
            <SetDot key={s.id} label={setText(ex, eq, s.load, s.amount)} hit={s.amount >= tg.amount} onClick={() => setEdit(s)} />
          ) : (
            <span key={`p${i}`} class={`dot ${i === done.length && !inRamp && !finished ? "cur" : ""}`}>{i + 1}</span>
          );
        })}
        {lastSet && (
          <button class="undo" onClick={undoLast} aria-label={`${t("Undo last set")}, ${setText(ex, eq, lastSet.load, lastSet.amount)}`}>
            <Icon name="undo" />{t("Undo")}
          </button>
        )}
      </div>

      {adjust && !finished && (
        <div class="adjust">
          {ladder.length > 1 ? (
            <Stepper label={t(ex.loadKind === "band" ? "band" : ex.loadKind === "vest" ? "Vest" : "lb")} value={loadLabel(engine.labelFor(ex.id, load)).replace(/ (lb|磅)$/, "")} onDown={() => setLoad(stepDown(ladder, load).value)} onUp={() => setLoad(stepUp(ladder, load).value)} />
          ) : <div />}
          <Stepper label={t(ex.measure === "time" ? "seconds" : "reps")} value={String(amount)} onDown={() => setAmount(Math.max(0, amount - inc))} onUp={() => setAmount(amount + inc)} />
        </div>
      )}

      <div class="ex-actions">
        {finished ? (
          <button class="btn primary big" onClick={onContinue}>{t("Continue")}</button>
        ) : (
          <button class="btn primary big fig" onClick={log}>{inRamp ? `${t("Log warm-up")} ` : `${t("Log")} `}{setText(ex, eq, load, amount)}</button>
        )}
        {!finished && (
          <div class="actions">
            <button class="btn" onClick={() => setAdjust(!adjust)}>{adjust ? t("Hide adjust") : t("Adjust")}</button>
            <button class="btn" onClick={() => setMore("menu")} aria-label={t("More")}><Icon name="more" /> {t("More")}</button>
          </div>
        )}
        {inRamp && <button class="btn ghost" style={{ width: "100%" }} onClick={onSkipRamp}>{t("Skip warm-up sets")}</button>}
      </div>

      {more === "howto" && <HowTo ex={ex} onClose={() => setMore(null)} />}
      {more === "menu" && (
        <Sheet title={exName(ex)} onClose={() => setMore(null)}>
          <button class="pick" onClick={() => setMore("swap")}>{t("Swap for today")}<small>{t("Your routine stays the same")}</small></button>
          {view.swappedFrom && (
            <SheetAction class="pick" act={() => run(() => engine.swapExercise(view.swappedFrom!, view.swappedFrom!))}>{t("Back to {name}", { name: exName(engine.exercise(view.swappedFrom)) })}</SheetAction>
          )}
          <SheetAction class="pick" act={() => run(() => { engine.skipExercise(view.swappedFrom ?? ex.id); onLogged(ex.id, load); })}>
            {t("Skip today")}<small>{t("Won't count against progress")}</small>
          </SheetAction>
          <PlaceSwitch label={t("Where you train")} value={engine.place()} onChange={(p) => run(() => engine.setPlace(p))} />
        </Sheet>
      )}
      {more === "swap" && (
        <Sheet title={t("Swap for today")} onClose={() => setMore(null)}>
          <ExercisePicker engine={engine} run={run} exclude={ex.id} onPick={(id) => run(() => engine.swapExercise(view.swappedFrom ?? ex.id, id))} />
        </Sheet>
      )}
      {edit && <EditSet engine={engine} run={run} set={edit} place={engine.place()} onClose={() => setEdit(null)} />}
    </div>
  );
}

/** A logged set as a dot that pops in; tap to fix it. */
function SetDot({ label, hit, onClick }: { label: string; hit: boolean; onClick: () => void }) {
  const ref = useEnter<HTMLButtonElement>(null, { scale: 0.85, y: 0, duration: 220 });
  return (
    <button ref={ref} class={`dot done ${hit ? "hit" : ""}`} onClick={onClick} aria-label={`${label} · ${t("Edit")}`}>
      <span class="fig">{label}</span>
    </button>
  );
}

function FinishStage({ v, onFinish, onBack }: { v: WorkoutView; onFinish: () => void; onBack: () => void }) {
  const all = v.blocks.flatMap((b) => b.exercises);
  const open = all.filter((e) => !e.done);
  const sets = v.workout.sets.filter((s) => !s.warmup).length;
  return (
    <div class="card stack">
      <h2 class="stage-title">{open.length ? t("Almost there") : t("All exercises done")}</h2>
      <p class="sub fig">{t("{n} sets logged", { n: sets })}{open.length ? t(" · {n} still open", { n: open.length }) : ""}</p>
      <button class="btn primary big" onClick={onFinish}>{t("Finish workout")}</button>
      {open.length > 0 && <button class="btn big" onClick={onBack}>{t("Back to {name}", { name: exName(open[0]!.exercise) })}</button>}
    </div>
  );
}

/** Rest takes the screen: a big countdown and what's coming next, with what to change on the equipment. */
function RestScreen({ rest, next, onUndo }: { rest: RestState; next: { title: string; set: string; hint: string } | null; onUndo: (() => void) | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const reduce = reducedMotion();
    ref.current?.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: reduce ? 150 : 360, easing: EASE.drawer });
  }, []);
  const R = 92;
  const C = 2 * Math.PI * R;
  const over = rest.left === 0;
  return (
    <div class={`rest-screen ${over ? "over" : ""}`} ref={ref} role="timer" aria-live="polite">
      <div class="rest-ring">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle class="bgc" cx="100" cy="100" r={R} />
          <circle class="fg" cx="100" cy="100" r={R} stroke-dasharray={C} stroke-dashoffset={C * (1 - rest.left / rest.total)} />
        </svg>
        <div class="rest-time">
          <span class="label">{over ? t("Rest over") : t("Rest")}</span>
          <b class="fig">{over ? t("Go") : `${Math.floor(rest.left / 60)}:${String(rest.left % 60).padStart(2, "0")}`}</b>
        </div>
      </div>
      <div class="row" style={{ justifyContent: "center" }}>
        {!over && <button class="btn fig" onClick={() => rest.nudge(-15)}>−15</button>}
        {!over && <button class="btn fig" onClick={() => rest.nudge(15)}>+15</button>}
        <button class={`btn ${over ? "primary" : ""}`} onClick={rest.skip}>{over ? t("Start set") : t("Skip rest")}</button>
      </div>
      {next && (
        <div class="card up-next">
          <span class="label">{t("Up next")}</span>
          <b>{next.title}</b>
          <span class="fig">{next.set}</span>
          <span class="muted">{next.hint}</span>
        </div>
      )}
      {onUndo && (
        <button class="undo" onClick={onUndo}><Icon name="undo" />{t("Undo last set")}</button>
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
      <span class="r">{hit ? "✓" : `−${short}`}</span>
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
      <div class="head"><h1>{t("Workout done")}</h1></div>
      <div class="card" ref={a}>
        <p class="sub">{nameText(s.routineName)}</p>
        <div class="sum">
          <div><div class="big">{s.workingSets}</div><span class="label">{t("sets")}</span></div>
          <div><div class="big">{s.minutes}</div><span class="label">{t("minutes")}</span></div>
        </div>
      </div>
      <div class="card" ref={b}>
        <h3 style={{ fontSize: "15px", fontWeight: 500, marginBottom: "8px" }}>{t("Moving up next time")}</h3>
        {s.movedUp.length ? (
          <ul class="preview" style={{ margin: 0 }}>{s.movedUp.map((n) => <li key={n}><span class="up">↑</span>{nameText(n)}</li>)}</ul>
        ) : (
          <p class="sub">{t("Nothing yet. Same loads next time, aiming for more reps.")}</p>
        )}
      </div>
      <button class="btn primary big" ref={c} onClick={onDone}>{t("Done")}</button>
    </>
  );
}
