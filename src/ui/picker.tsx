import { useState } from "preact/hooks";
import type { Engine } from "../engine/engine";
import { GEAR, type Exercise, type GearNeed, type Muscle, type Place } from "../engine/types";
import { GearTags, PlaceSwitch } from "./gear";
import { exName, gearName, kindName, muscleName, t } from "./i18n";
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
function haystack(e: Exercise, need: GearNeed): string {
  const muscles = [...(e.muscles?.primary ?? []), ...(e.muscles?.secondary ?? [])];
  return norm([e.name, exName(e), e.loadKind, kindName(e.loadKind), ...need.items.flatMap((g) => [GEAR[g], gearName(g)]), ...muscles.map(muscleName), groupOf(e), t(groupOf(e))].join(" "));
}

/**
 * Every exercise you can pick, your own and the built-in ones, sorted into Pull, Push, Legs, and Core.
 * The ones that need equipment the current place lacks come last, in one group of their own.
 * Picking a built-in one you haven't used adds it to your library first.
 * The place is where you are now, unless `place` and `onPlace` give another one (a past workout's).
 */
export function ExercisePicker({ engine, run, exclude, onPick, place = engine.place(), onPlace = (p) => run(() => engine.setPlace(p)) }: { engine: Engine; run: (fn: () => void) => void; exclude?: string; onPick: (id: string) => void; place?: Place; onPlace?: (p: Place) => void }) {
  const [q, setQ] = useState("");
  const words = q.split(/\s+/).map(norm).filter(Boolean);
  const all = engine.pickList(place).filter(({ exercise: e, need }) => e.id !== exclude && words.every((w) => haystack(e, need).includes(w)));
  const have = engine.gearAt(place);
  const inOrder = (ready: boolean) => ORDER.flatMap((g) => all.filter((x) => x.ready === ready && groupOf(x.exercise) === g));
  const groups = [
    ...ORDER.map((g) => ({ key: g, title: t(g), items: all.filter((x) => x.ready && groupOf(x.exercise) === g) })),
    { key: "short", title: t(place === "home" ? "Needs equipment you don't have at home" : "Needs equipment you don't have at the gym"), items: inOrder(false) },
  ];
  return (
    <>
      <PlaceSwitch value={place} onChange={onPlace} />
      <input class="input search" type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder={t("Search exercises")} aria-label={t("Search exercises")} enterkeyhint="search" autocomplete="off" />
      {all.length === 0 && <p class="muted">{t("No exercise matches that. Try another word, or make a new exercise.")}</p>}
      {groups.map(({ key, title, items }) => {
        if (!items.length) return null;
        return (
          <div class="pick-group" key={key}>
            <span class="label">{title}</span>
            {items.map(({ exercise: e, need, ready }) => (
              <SheetAction class={`pick ex ${ready ? "" : "short"}`} key={e.id} act={() => { run(() => engine.ensureExercise(e.id)); onPick(e.id); }}>
                <span>{exName(e)}</span>
                <GearTags need={need} have={have} />
              </SheetAction>
            ))}
          </div>
        );
      })}
    </>
  );
}
