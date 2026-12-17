import { useState } from "preact/hooks";
import type { Engine } from "../engine/engine";
import type { Exercise, Muscle } from "../engine/types";
import { exName, kindName, muscleName, t } from "./i18n";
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

/** Lowercase, no spaces or hyphens: "pushup", "push up" and "push-up" all match. */
const norm = (s: string) => s.toLowerCase().replace(/[\s\-·]/g, "");

/** What a search can match: the name in either language, the equipment, the muscles it works, and its group. */
function haystack(e: Exercise): string {
  const muscles = [...(e.muscles?.primary ?? []), ...(e.muscles?.secondary ?? [])];
  return norm([e.name, exName(e), e.loadKind, kindName(e.loadKind), ...muscles.map(muscleName), groupOf(e), t(groupOf(e))].join(" "));
}

/**
 * Every exercise you can pick, your own and the built-in ones, sorted into Pull, Push, Legs, and Core.
 * Picking a built-in one you haven't used adds it to your library first.
 */
export function ExercisePicker({ engine, run, exclude, onPick }: { engine: Engine; run: (fn: () => void) => void; exclude?: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const words = q.split(/\s+/).map(norm).filter(Boolean);
  const all = engine.exerciseChoices().filter((e) => e.id !== exclude && words.every((w) => haystack(e).includes(w)));
  return (
    <>
      <input class="input search" type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder={t("Search exercises")} aria-label={t("Search exercises")} enterkeyhint="search" autocomplete="off" />
      {all.length === 0 && <p class="muted">{t("No exercise matches that. Try another word, or make a new exercise.")}</p>}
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
