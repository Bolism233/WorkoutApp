import type { Exercise } from "../engine/types";
import { MOVES, MoveFigure } from "./figure";
import { MuscleMap } from "./musclemap";
import { Sheet } from "./parts";
import { exCues, exName, getLang, t } from "./i18n";

/** How an exercise moves, what it works, and how to do it well. */
export function HowTo({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const demo = `https://www.youtube.com/results?search_query=${encodeURIComponent(getLang() === "zh" ? `${exName(ex)} 动作要领` : `${ex.name} exercise form`)}`;
  return (
    <Sheet title={exName(ex)} onClose={onClose}>
      {MOVES[ex.id] && (
        <div class="card fig-card">
          <MoveFigure id={ex.id} />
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
