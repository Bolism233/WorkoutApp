import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackupError, decodeImport } from "../engine/backup";
import type { Engine } from "../engine/engine";
import { fromServerResult, parseImport, type ImportChoices, type ImportPreview } from "../engine/videoImport";
import { connectVideoImport, LinkError, type Analysis, type VideoImport } from "./connector";
import { locale, nameText, t } from "./i18n";
import { saveImages } from "./media";
import { Icon, Sheet, SheetAction, Stepper } from "./parts";

type Choice = ImportChoices["items"][number];
interface Loaded {
  data: unknown;
  preview: ImportPreview;
  images: (string | null)[];
}

/** No connector here: the link box stays greyed out and says what to do. */
const OFFLINE = ["server_not_connected", "not_in_manifest"];
const POLL_MS = 5000;

function linkMessage(code: string, minutes?: number): string {
  switch (code) {
    case "unsupported_link": return t("Paste a YouTube or TikTok link.");
    case "douyin_unsupported": return t("Douyin isn't supported here; use the PC script.");
    case "instagram_unsupported": return t("Instagram isn't supported here; use the PC script.");
    case "daily_limit": return t("That's 20 analyses today. Try again tomorrow.");
    case "too_long": return t("The video is {minutes} minutes long; the limit is 20. Use the PC script.", { minutes: minutes ?? "20+" });
    case "download_failed": return t("Couldn't download the video.");
    case "analysis_failed": return t("The analysis failed (Gemini).");
    case "no_exercises": return t("No exercises found in the video.");
    case "not_found": return t("That analysis is gone (they're kept for 7 days).");
    case "needs_reauth": return t("Reconnect Video import in claude.ai Settings → Connectors.");
    case "server_not_connected":
    case "not_in_manifest": return t("Open the app in Claude and add the Video import connector.");
    default: return t("Couldn't reach Video import ({code}). Try again.", { code });
  }
}

const startedLabel = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(locale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};
const analysing = (a: Analysis) => a.status === "queued" || a.status === "running";

/**
 * The link route: start an analysis through the connector, follow the recent ones, open a ready one.
 * `at` says where a message or progress belongs: an analysis's id, or "" for the link box.
 */
function LinkRoute({ onOpen }: { onOpen: (data: unknown) => void }) {
  /** undefined while connecting, null when there is no connector. */
  const [conn, setConn] = useState<VideoImport | null | undefined>(undefined);
  const [list, setList] = useState<Analysis[]>([]);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<{ at: string; text: string } | null>(null);
  const [error, setError] = useState<{ at: string; text: string } | null>(null);
  const [polled, setPolled] = useState(0);
  const alive = useRef(true);
  const asked = useRef(0);
  const working = useRef(false);

  const fail = (e: unknown, at: string) => {
    if (!alive.current) return;
    const code = e instanceof LinkError ? e.code : "unknown";
    if (OFFLINE.includes(code)) return setConn(null);
    setError({ at, text: e instanceof BackupError ? t(e.key, e.params) : linkMessage(code, e instanceof LinkError ? e.minutes : undefined) });
  };
  const refresh = async (c: VideoImport) => {
    const n = ++asked.current;
    try {
      const next = await c.list();
      if (alive.current && n === asked.current) {
        setList(next);
        setError((x) => (x?.at === "list" ? null : x));
      }
    } catch (e) {
      if (n === asked.current) fail(e, "list");
    }
    if (alive.current) setPolled((x) => x + 1);
  };

  useEffect(() => {
    alive.current = true;
    connectVideoImport().then(
      (c) => {
        if (!alive.current) return;
        setConn(c);
        if (c) void refresh(c);
      },
      (e) => fail(e, ""),
    );
    return () => {
      alive.current = false;
    };
  }, []);

  // ask again while something is still being analysed
  const running = list.some(analysing);
  useEffect(() => {
    if (!conn || !running) return;
    const timer = setTimeout(() => void refresh(conn), POLL_MS);
    return () => clearTimeout(timer);
  }, [conn, running, polled]);

  /** One thing at a time: a second tap while a call is out does nothing. */
  const work = async (at: string, text: string, job: (c: VideoImport) => Promise<void>) => {
    if (!conn || working.current) return;
    working.current = true;
    setBusy({ at, text });
    setError(null);
    try {
      await job(conn);
    } catch (e) {
      fail(e, at);
    }
    working.current = false;
    if (alive.current) setBusy(null);
  };
  const start = (link: string, at: string, again: boolean) =>
    work(at, t("Analysing…"), async (c) => {
      await c.start(link, again);
      if (!at && alive.current) setUrl("");
      await refresh(c);
    });
  const analyse = () => {
    if (url.trim()) void start(url.trim(), "", false);
  };
  const open = (a: Analysis) =>
    work(a.id, t("Opening…"), async (c) => {
      const { result, hasScreenshots } = await c.get(a.id);
      const exercises = (result as { exercises?: unknown } | null)?.exercises;
      const keys = hasScreenshots !== false && Array.isArray(exercises) ? exercises.map((e) => (e as { key?: unknown } | null)?.key).filter((k): k is string => typeof k === "string") : [];
      const images: Record<string, string | null> = {};
      for (const [i, key] of keys.entries()) {
        if (!alive.current) return;
        setBusy({ at: a.id, text: t("Getting screenshots {n} of {total}…", { n: i + 1, total: keys.length }) });
        // a screenshot that doesn't come is left out
        images[key] = await c.image(a.id, key).catch(() => null);
      }
      if (alive.current) onOpen(fromServerResult(result, images));
    });

  const alert = (at: string) => error?.at === at && <p class="sub bad" role="alert">{error.text}</p>;
  return (
    <>
      <div class="link-row">
        <input class="input" type="url" inputMode="url" enterkeyhint="go" aria-label={t("Video link")} placeholder={t("Paste a video link")} autocomplete="off" autocapitalize="none" spellcheck={false} disabled={!conn} value={url}
          onInput={(e) => { setUrl((e.target as HTMLInputElement).value); setError(null); }}
          onKeyDown={(e) => e.key === "Enter" && analyse()} />
        <button class="btn primary" disabled={!conn || !url.trim() || !!busy} onClick={analyse}>{busy?.at === "" ? busy.text : t("Analyse")}</button>
      </div>
      {conn === null && <p class="sub">{t("Open the app in Claude and add the Video import connector.")}</p>}
      {alert("")}
      {conn && alert("list")}
      {conn && list.length > 0 && (
        <div class="stack">
          <div class="label">{t("Recent analyses")}</div>
          {list.map((a) => {
            const done = a.status === "done";
            const failed = a.status === "failed";
            const state = busy?.at === a.id ? busy.text
              : done ? t(a.hasScreenshots === false ? "Ready · no screenshots" : "Ready")
              : failed ? linkMessage(a.error?.code ?? "unknown", a.error?.minutes)
              : t("Analysing…");
            return (
              <div class="card tight an-row" key={a.id}>
                <button class="an-open" disabled={!done || !!busy} onClick={() => open(a)}>
                  <span>
                    <span class="an-title">{a.title || a.url}</span>
                    <span class="muted">{startedLabel(a.startedAt)}</span>
                    <span class={`an-state ${failed ? "bad" : done ? "ok" : ""}`} aria-live="polite">{state}</span>
                  </span>
                  {done && <Icon name="next" />}
                </button>
                {(done || failed) && <button class="imp-link" disabled={!!busy} onClick={() => start(a.url, a.id, true)}>{t("Analyse again")}</button>}
                {alert(a.id)}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/** Paste a video link, or a code from the video2routine script, check what it will add, then add it as a routine. */
export function ImportSheet({ engine, run, onClose, onAdded }: { engine: Engine; run: (fn: () => void) => void; onClose: () => void; onAdded: (routineId: string) => void }) {
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [choices, setChoices] = useState<ImportChoices>({ routineName: "", items: [] });

  const top = useRef<HTMLDivElement>(null);
  // the preview starts at its top, wherever the list was scrolled to
  useLayoutEffect(() => {
    const sheet = top.current?.closest(".sheet");
    if (loaded && sheet) sheet.scrollTop = 0;
  }, [loaded]);

  const show = (data: unknown) => {
    const preview = engine.previewImport(data);
    setChoices({ routineName: preview.routineName, items: preview.items.map(({ match, draft }) => ({ asNew: !match, sets: draft.sets, min: draft.min, max: draft.max, restSec: draft.restSec })) });
    setLoaded({ data, preview, images: parseImport(data).exercises.map((e) => e.image) });
  };
  const read = async () => {
    try {
      show(await decodeImport(pasted));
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
          <LinkRoute onOpen={show} />
          <div class="or">{t("or paste an import code")}</div>
          <textarea class="input" aria-label={t("Import code")} spellcheck={false} autocomplete="off" value={pasted} placeholder={t("Paste your import code here")} onInput={(e) => { setPasted((e.target as HTMLTextAreaElement).value); setError(""); }} />
          {error && <p class="sub" role="alert" style={{ color: "var(--bad)" }}>{error}</p>}
          <button class="btn big" disabled={!pasted.trim()} onClick={read}>{t("Import")}</button>
        </>
      ) : (
        <div class="import" ref={top}>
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
