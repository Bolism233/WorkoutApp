import { createContext, type ComponentChildren } from "preact";
import { useContext, useLayoutEffect, useRef } from "preact/hooks";
import { EASE, reducedMotion } from "./motion";
import type { Equipment, Exercise, LoadValue } from "../engine/types";
import { bandName, locale, t } from "./i18n";

export const fmtUnit = (ex: Exercise) => (ex.measure === "time" ? " s" : "");

/** "65 × 12", "Black × 15", "+20 lb × 10", "35 s" — how a set reads everywhere. */
export function setText(ex: Exercise, eq: Equipment, load: LoadValue, amount: number): string {
  const a = ex.measure === "time" ? `${amount} ${t("s")}` : `${amount}`;
  const reps = `${a} ${t("reps")}`;
  switch (ex.loadKind) {
    case "cable":
    case "dumbbell":
      return `${load} × ${a}`;
    case "band":
      return `${bandName(eq.bands[load]?.name ?? "Band")} × ${a}`;
    case "vest":
      return load ? `+${load * eq.vest.barLb} × ${a}` : ex.measure === "time" ? a : reps;
    case "bodyweight":
      return ex.measure === "time" ? a : reps;
  }
}

/** The headline load: a number for weights, a word for bands. */
export function BigLoad({ ex, eq, load }: { ex: Exercise; eq: Equipment; load: LoadValue }) {
  switch (ex.loadKind) {
    case "cable":
      return <div class="big">{load}<small>{t("lb")}</small></div>;
    case "dumbbell":
      return <div class="big">{load}<small>{t("lb each")}</small></div>;
    case "band": {
      const b = eq.bands[load];
      return <div class="big word">{bandName(b?.name ?? "Band")}<small>{b ? `${b.minLb}–${b.maxLb} ${t("lb")}` : ""}</small></div>;
    }
    case "vest":
      return load ? <div class="big">+{load * eq.vest.barLb}<small>{t("lb vest")}</small></div> : <div class="big word">{t("No vest")}</div>;
    case "bodyweight":
      return <div class="big word">{t("Bodyweight")}</div>;
  }
}

/** Lets anything inside a sheet close it with the exit animation, then run what it was going to do. */
const SheetCtx = createContext<(after?: () => void) => void>((after) => after?.());
export const useSheetClose = () => useContext(SheetCtx);

/** Bottom sheet: slides up on the drawer curve with the scrim fading in, and slides back down on close. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const scrim = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  useLayoutEffect(() => {
    const reduce = reducedMotion();
    scrim.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: EASE.out });
    panel.current?.animate(
      reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
      { duration: reduce ? 150 : 420, easing: EASE.drawer },
    );
  }, []);
  const close = (after?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    const reduce = reducedMotion();
    const done = () => {
      after?.();
      onClose();
    };
    const out = panel.current?.animate(
      reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: "translateY(0)" }, { transform: "translateY(100%)" }],
      { duration: reduce ? 120 : 240, easing: EASE.out, fill: "forwards" },
    );
    scrim.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: EASE.out, fill: "forwards" });
    if (out) out.finished.then(done, done);
    else done();
  };
  return (
    <SheetCtx.Provider value={close}>
      <div class="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
        <div class="scrim-bg" ref={scrim} onClick={() => close()} />
        <div class="sheet" ref={panel} role="dialog" aria-label={title}>
          <div class="grab" />
          <div class="row between">
            <h2>{title}</h2>
            <button class="btn ghost sm" onClick={() => close()}>{t("Close")}</button>
          </div>
          {children}
        </div>
      </div>
    </SheetCtx.Provider>
  );
}

/** A button inside a sheet that slides the sheet away first, then does its job. */
export function SheetAction({ act, class: cls, disabled, children }: { act: () => void; class: string; disabled?: boolean; children: ComponentChildren }) {
  const close = useSheetClose();
  return <button class={cls} disabled={disabled} onClick={() => close(act)}>{children}</button>;
}

export function Stepper({ label, value, onDown, onUp }: { label: string; value: string; onDown: () => void; onUp: () => void }) {
  return (
    <div class="stepper">
      <button aria-label={`− ${label}`} onClick={onDown}>−</button>
      <div class="val"><b>{value}</b><span>{label}</span></div>
      <button aria-label={`+ ${label}`} onClick={onUp}>+</button>
    </div>
  );
}

const paths: Record<string, string> = {
  today: "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  routines: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  setup: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  more: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  up: "m18 15-6-6-6 6",
  down: "m6 9 6 6 6-6",
  back: "m15 18-6-6 6-6",
  plus: "M12 5v14M5 12h14",
  chart: "M3 3v18h18M7 15l4-4 3 3 5-6",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function dateLabel(t: number): string {
  return new Date(t).toLocaleDateString(locale(), { weekday: "short", month: "short", day: "numeric" });
}
