import type { Exercise } from "../engine/types";
import { MOVES, MoveFigure } from "./figure";
import { MuscleMap } from "./musclemap";
import { Sheet } from "./parts";

/** How an exercise moves, what it works, and how to do it well. */
export function HowTo({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const demo = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} exercise form`)}`;
  return (
    <Sheet title={ex.name} onClose={onClose}>
      {MOVES[ex.id] && (
        <div class="card fig-card">
          <MoveFigure id={ex.id} />
        </div>
      )}
      {ex.cues && ex.cues.length > 0 && (
        <ol class="cues">{ex.cues.map((c) => <li key={c}>{c}</li>)}</ol>
      )}
      {ex.muscles && (ex.muscles.primary.length > 0 || ex.muscles.secondary.length > 0) ? (
        <MuscleMap primary={ex.muscles.primary} secondary={ex.muscles.secondary} />
      ) : (
        <p class="muted">No muscles set for this exercise yet. Add them in Routines by tapping the exercise.</p>
      )}
      <a class="btn" href={demo} target="_blank" rel="noopener noreferrer">Watch a demo video</a>
    </Sheet>
  );
}
