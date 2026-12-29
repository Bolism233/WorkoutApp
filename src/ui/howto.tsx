import type { Exercise } from "../engine/types";
import { MOVES, MoveFigure } from "./figure";
import { TOP, TopFigure } from "./topview";
import { useState } from "preact/hooks";
import { MuscleMap } from "./musclemap";
import { Sheet } from "./parts";
import { exCues, exName, getLang, t } from "./i18n";
import { mediaImage } from "./media";

let lastView: "side" | "top" = "top";

/** How an exercise moves, what it works, and how to do it well. */
export function HowTo({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const demo = `https://www.youtube.com/results?search_query=${encodeURIComponent(getLang() === "zh" ? `${exName(ex)} 动作要领` : `${ex.name} exercise form`)}`;
  const [view, setView] = useState(lastView);
  const pick = (v: "side" | "top") => { lastView = v; setView(v); };
  const image = mediaImage(ex.id);
  const videoCues = ex.videoCues ?? [];
  const mistakes = ex.mistakes ?? [];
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
      {(image || videoCues.length > 0 || mistakes.length > 0) && (
        <div class="card stack from-video">
          <h3>{t("From the video")}</h3>
          {image && <img class="shot" src={image} alt={exName(ex)} loading="lazy" />}
          {videoCues.length > 0 && (
            <>
              <span class="label">{t("Coach's cues")}</span>
              <ol class="cues">{videoCues.map((c, i) => <li key={i}>{c}</li>)}</ol>
            </>
          )}
          {mistakes.length > 0 && (
            <>
              <span class="label">{t("Common mistakes")}</span>
              <ul class="cues">{mistakes.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </>
          )}
        </div>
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
