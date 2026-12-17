import type { Exercise } from "../engine/types";
import { MOVES, MoveFigure } from "./figure";
import { TOP, TopFigure } from "./topview";
import { useState } from "preact/hooks";
import { MuscleMap } from "./musclemap";
import { Sheet } from "./parts";
import { exCues, exName, getLang, t } from "./i18n";

let lastView: "side" | "top" = "top";

/** How an exercise moves, what it works, and how to do it well. */
export function HowTo({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const demo = `https://www.youtube.com/results?search_query=${encodeURIComponent(getLang() === "zh" ? `${exName(ex)} 动作要领` : `${ex.name} exercise form`)}`;
  const [view, setView] = useState(lastView);
  const pick = (v: "side" | "top") => { lastView = v; setView(v); };
  return (
    <Sheet title={exName(ex)} onClose={onClose}>
      {TOP[ex.id] && (
        <div class="seg" role="radiogroup" aria-label={t("View")}>
          {(["top", "side"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} class={`seg-opt ${view === v ? "on" : ""}`} onClick={() => pick(v)}>
              {v === "top" ? t("From above") : t("Side")}
            </button>
          ))}
        </div>
      )}
      {MOVES[ex.id] && (
        <div class="card fig-card">
          {TOP[ex.id] && view === "top" ? <TopFigure id={ex.id} /> : <MoveFigure id={ex.id} />}
        </div>
      )}
      {exCues(ex).length > 0 && (
        <ol class="cues">{exCues(ex).map((c) => <li key={c}>{c}</li>)}</ol>
      )}
      {ex.muscles && (ex.muscles.primary.length > 0 || ex.muscles.secondary.length > 0) ? (
        <MuscleMap primary={ex.muscles.primary} secondary={ex.muscles.secondary} />
      ) : (
        <p class="muted">{t("No muscles set for this exercise yet. Add them in Routines by tapping the exercise.")}</p>
      )}
      <a class="btn" href={demo} target="_blank" rel="noopener noreferrer">{t("Watch a demo video")}</a>
    </Sheet>
  );
}
