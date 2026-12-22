import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import type { Engine } from "../engine/engine";
import type { Muscle } from "../engine/types";
import { muscleName, nameText, t } from "./i18n";
import { Body, PARTS, SIDE_MUSCLES, type Side } from "./musclemap";

type Next = ReturnType<Engine["home"]>["next"];

const sideLoad = (load: Next["muscleLoad"], side: Side) =>
  [...SIDE_MUSCLES[side]].reduce((sum, m) => sum + (load[m] ?? 0), 0);

/** The "Next in your rotation" exercise list with a body diagram beside it. Tap a muscle or an exercise to link them. */
export function NextMap({ next, onStart, onOther, beforeStart }: { next: Next; onStart: () => void; onOther: () => void; beforeStart?: ComponentChildren }) {
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [exId, setExId] = useState<string | null>(null);
  const [userSide, setUserSide] = useState<Side | null>(null);

  const load = next.muscleLoad;
  const max = Math.max(0, ...Object.values(load));
  const ex = next.exercises.find((e) => e.id === exId) ?? null;
  const auto: Side = sideLoad(load, "front") > sideLoad(load, "back") ? "front" : "back";
  const side = userSide ?? auto;

  const level = (m: Muscle) => (max > 0 && (load[m] ?? 0) > 0 ? Math.ceil(((load[m] ?? 0) / max) * 4) : 0);
  const cls = (m: Muscle) => {
    if (ex) return ex.primary.includes(m) ? "mm p" : ex.secondary.includes(m) ? "mm s" : "mm";
    const l = level(m);
    return l ? `mm l${l}` : "mm";
  };

  const clear = () => { setMuscle(null); setExId(null); };
  const pickMuscle = (m: Muscle) => {
    setExId(null);
    setMuscle(muscle === m ? null : m);
  };
  const pickExercise = (id: string) => {
    if (exId === id) return clear();
    setMuscle(null);
    setExId(id);
    const e = next.exercises.find((x) => x.id === id)!;
    if (e.primary.length > 0) {
      const here = e.primary.some((m) => SIDE_MUSCLES[side].has(m));
      const other: Side = side === "front" ? "back" : "front";
      if (!here && e.primary.some((m) => SIDE_MUSCLES[other].has(m))) setUserSide(other);
    }
  };

  const role = (e: Next["exercises"][number]) => (muscle ? (e.primary.includes(muscle) ? "p" : e.secondary.includes(muscle) ? "s" : "dim") : "");
  const caption = ex ? nameText(ex.name) : muscle ? muscleName(muscle) : "";

  return (
    <div
      onClick={(e) => { if (!(e.target as Element).closest("button, [role=button]")) clear(); }}
    >
      <div class="nm-grid">
        <ol class="preview nm-list">
          {next.exercises.map((e, i) => (
            <li key={e.id}>
              <button
                type="button"
                class={`nm-row ${role(e)} ${exId === e.id ? "on" : ""}`}
                aria-pressed={exId === e.id}
                onClick={() => pickExercise(e.id)}
              >
                <span class="fig">{i + 1}</span>
                <span class="nm-name">{nameText(e.name)}</span>
              </button>
            </li>
          ))}
        </ol>
        <div class="nm-body">
          <Body
            parts={PARTS[side]}
            cls={cls}
            label={side === "front" ? t("Front") : t("Back")}
            caption={false}
            selected={muscle}
            onTap={pickMuscle}
            tappable={(m) => (load[m] ?? 0) > 0}
          />
          <div class="seg mini" role="group" aria-label={t("Body side")}>
            {(["front", "back"] as Side[]).map((s) => (
              <button key={s} type="button" class={`seg-opt ${side === s ? "on" : ""}`} aria-pressed={side === s} onClick={() => setUserSide(s)}>
                {s === "front" ? t("Front") : t("Back")}
              </button>
            ))}
          </div>
          <p class="nm-cap" aria-live="polite">{caption}</p>
        </div>
      </div>
      {beforeStart}
      <button class="btn primary big" onClick={onStart}>{t("Start workout")}</button>
      <button class="btn ghost" style={{ width: "100%", marginTop: 4 }} onClick={onOther}>{t("Do a different routine")}</button>
    </div>
  );
}
