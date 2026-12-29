import { useState } from "preact/hooks";
import { BackupError, decodeImport } from "../engine/backup";
import type { Engine } from "../engine/engine";
import { parseImport, type ImportChoices, type ImportPreview } from "../engine/videoImport";
import { nameText, t } from "./i18n";
import { saveImages } from "./media";
import { Sheet, SheetAction, Stepper } from "./parts";

type Choice = ImportChoices["items"][number];
interface Loaded {
  data: unknown;
  preview: ImportPreview;
  images: (string | null)[];
}

/** Paste a code from the video2routine script, check what it will add, then add it as a routine. */
export function ImportSheet({ engine, run, onClose, onAdded }: { engine: Engine; run: (fn: () => void) => void; onClose: () => void; onAdded: (routineId: string) => void }) {
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [choices, setChoices] = useState<ImportChoices>({ routineName: "", items: [] });

  const read = async () => {
    try {
      const data = await decodeImport(pasted);
      const preview = engine.previewImport(data);
      setChoices({ routineName: preview.routineName, items: preview.items.map(({ match, draft }) => ({ asNew: !match, sets: draft.sets, min: draft.min, max: draft.max, restSec: draft.restSec })) });
      setLoaded({ data, preview, images: parseImport(data).exercises.map((e) => e.image) });
      setError("");
    } catch (e) {
      setError(e instanceof BackupError ? t(e.key, e.params) : String(e));
    }
  };
  const patch = (i: number, p: Partial<Choice>) => setChoices((c) => ({ ...c, items: c.items.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const add = () =>
    run(() => {
      const { routineId, images } = engine.applyImport(loaded!.data, choices);
      saveImages(images);
      onAdded(routineId);
    });

  return (
    <Sheet title={t("Import from video")} onClose={onClose}>
      {!loaded ? (
        <>
          <p class="sub">{t("Paste the code the video2routine script made.")}</p>
          <textarea class="input" aria-label={t("Import code")} spellcheck={false} autocomplete="off" value={pasted} placeholder={t("Paste your import code here")} onInput={(e) => { setPasted((e.target as HTMLTextAreaElement).value); setError(""); }} />
          {error && <p class="sub" role="alert" style={{ color: "var(--bad)" }}>{error}</p>}
          <button class="btn primary big" disabled={!pasted.trim()} onClick={read}>{t("Import")}</button>
        </>
      ) : (
        <div class="import">
          <label class="field"><span>{t("Routine name")}</span><input class="input" value={choices.routineName} enterkeyhint="done" onInput={(e) => { const routineName = (e.target as HTMLInputElement).value; setChoices((c) => ({ ...c, routineName })); }} /></label>
          {loaded.preview.items.map((item, i) => {
            const c = choices.items[i]!;
            const image = loaded.images[i];
            const review = c.asNew && item.needsReview;
            const time = item.draft.measure === "time";
            const step = time ? 5 : 1;
            const least = (v: number) => Math.max(Math.min(v, step), v - step);
            const most = (v: number) => Math.min(time ? 600 : 100, v + step);
            return (
              <div class={`card tight imp-card ${review ? "review" : ""}`} key={i}>
                <div class="imp-top">
                  {image && <img class="imp-thumb" src={image} alt="" />}
                  <div>
                    <div class="imp-name">{item.name}</div>
                    {item.match && !c.asNew ? (
                      <>
                        <div class="muted">{t("Matched: {name}", { name: nameText(item.match.name) })}</div>
                        <button class="imp-link" onClick={() => patch(i, { asNew: true })}>{t("Add as new")}</button>
                      </>
                    ) : (
                      <>
                        <div class="muted">{t("New exercise")}</div>
                        {item.match && <button class="imp-link" onClick={() => patch(i, { asNew: false })}>{t("Use {name}", { name: nameText(item.match.name) })}</button>}
                      </>
                    )}
                  </div>
                </div>
                {review && <p class="sub">{t("The video didn't say how many sets or reps. Check these.")}</p>}
                {c.asNew && (
                  <div class="grid2">
                    <Stepper label={t("sets")} value={String(c.sets)} onDown={() => patch(i, { sets: Math.max(1, c.sets - 1) })} onUp={() => patch(i, { sets: Math.min(10, c.sets + 1) })} />
                    <Stepper label={t("rest (s)")} value={String(c.restSec)} onDown={() => patch(i, { restSec: Math.max(Math.min(c.restSec, 15), c.restSec - 15) })} onUp={() => patch(i, { restSec: Math.min(600, c.restSec + 15) })} />
                    <Stepper label={t(time ? "seconds from" : "reps from")} value={String(c.min)} onDown={() => patch(i, { min: least(c.min) })} onUp={() => patch(i, { min: most(c.min), max: Math.max(c.max, most(c.min)) })} />
                    <Stepper label={t(time ? "seconds to" : "reps to")} value={String(c.max)} onDown={() => patch(i, { max: least(c.max), min: Math.min(c.min, least(c.max)) })} onUp={() => patch(i, { max: most(c.max) })} />
                  </div>
                )}
              </div>
            );
          })}
          <div class="imp-foot">
            <SheetAction class="btn primary big" act={add}>{t("Add routine ({n} exercises)", { n: loaded.preview.items.length })}</SheetAction>
          </div>
        </div>
      )}
    </Sheet>
  );
}
