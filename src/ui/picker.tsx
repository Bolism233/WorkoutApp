import type { Engine } from "../engine/engine";
import type { Exercise, Muscle } from "../engine/types";
import { exName, kindName, t } from "./i18n";
import { SheetAction } from "./parts";

/** Which list an exercise sits in, from the first muscle it mainly works. */
const GROUP_OF: Record<Muscle, string> = {
  lats: "Pull", "upper-back": "Pull", traps: "Pull", "rear-delts": "Pull", "lower-back": "Pull", biceps: "Pull",
  chest: "Push", triceps: "Push", "front-delts": "Push", "side-delts": "Push",
  quads: "Legs", glutes: "Legs", hamstrings: "Legs", adductors: "Legs", calves: "Legs",
  abs: "Core and carries", obliques: "Core and carries", forearms: "Core and carries",
};
const ORDER = ["Pull", "Push", "Legs", "Core and carries", "Other"];
const groupOf = (e: Exercise) => (e.muscles?.primary[0] ? GROUP_OF[e.muscles.primary[0]] : "Other");

/**
 * Every exercise you can pick, your own and the built-in ones, sorted into Pull, Push, Legs, and Core.
 * Picking a built-in one you haven't used adds it to your library first.
 */
export function ExercisePicker({ engine, run, exclude, onPick }: { engine: Engine; run: (fn: () => void) => void; exclude?: string; onPick: (id: string) => void }) {
  const all = engine.exerciseChoices().filter((e) => e.id !== exclude);
  return (
    <>
      {ORDER.map((g) => {
        const items = all.filter((e) => groupOf(e) === g);
        if (!items.length) return null;
        return (
          <div class="pick-group" key={g}>
            <span class="label">{t(g)}</span>
            {items.map((e) => (
              <SheetAction class="pick" key={e.id} act={() => { run(() => engine.ensureExercise(e.id)); onPick(e.id); }}>
                {exName(e)}<small>{kindName(e.loadKind)}</small>
              </SheetAction>
            ))}
          </div>
        );
      })}
    </>
  );
}
