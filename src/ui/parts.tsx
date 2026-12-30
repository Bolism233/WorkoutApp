import { createContext, type ComponentChildren } from "preact";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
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
    case "barbell":
    case "machine":
      return `${load} × ${a}`;
    case "band":
      return `${bandName(eq.bands[load]?.name ?? "Band")} × ${a}`;
    case "vest":
      return load ? `+${load * eq.vest.barLb} × ${a}` : ex.measure === "time" ? a : reps;
    case "bodyweight":
      return ex.measure === "time" ? a : reps;
  }
}

const ROLL_MS = 320;

/**
 * A number that rolls like an odometer when it changes: only the characters that changed slide
 * (up when the value went up, down when it went down). Cells are keyed from the right, so digits
 * stay aligned. First render never animates; reduced motion gives a short fade instead.
 */
export function RollingNumber({ value, prefix = "" }: { value: number; prefix?: string }) {
  const text = String(value);
  const root = useRef<HTMLSpanElement>(null);
  const prev = useRef({ text, value });
  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = { text, value };
    if (before.text === text || !root.current) return;
    const dir = value >= before.value ? 1 : -1;
    const reduce = reducedMotion();
    const cells = root.current.querySelectorAll<HTMLElement>(".rc");
    cells.forEach((cell) => {
      const fromRight = Number(cell.dataset.i);
      const now = text[text.length - 1 - fromRight] ?? "";
      const old = before.text[before.text.length - 1 - fromRight] ?? "";
      if (now === old) return;
      // Interrupt: drop whatever this cell was still doing, so a quick second tap starts clean.
      cell.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      cell.querySelectorAll(".rc-old").forEach((n) => n.remove());
      const fresh = cell.firstElementChild as HTMLElement | null;
      if (!fresh || !("animate" in fresh)) return;
      if (reduce) {
        fresh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: EASE.out });
        return;
      }
      fresh.animate(
        [{ opacity: 0, transform: `translateY(${dir * 100}%)` }, { opacity: 1, transform: "translateY(0)" }],
        { duration: ROLL_MS, easing: EASE.out },
      );
      if (old) {
        const ghost = document.createElement("span");
        ghost.className = "rc-old";
        ghost.textContent = old;
        cell.appendChild(ghost);
        ghost.animate(
          [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: `translateY(${-dir * 100}%)` }],
          { duration: ROLL_MS, easing: EASE.out, fill: "forwards" },
        ).onfinish = () => ghost.remove();
      }
    });
  }, [text]);
  const cells = [...text].map((ch, i) => {
    const fromRight = text.length - 1 - i;
    return <span key={fromRight} class="rc" data-i={fromRight}><span class="rc-n">{ch}</span></span>;
  });
  return (
    <span class="roll" role="img" aria-label={`${prefix}${text}`} ref={root}>
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <span aria-hidden="true" class="roll-cells">{cells}</span>
    </span>
  );
}

/** The headline load: a number for weights, a word for bands. */
export function BigLoad({ ex, eq, load }: { ex: Exercise; eq: Equipment; load: LoadValue }) {
  switch (ex.loadKind) {
    case "cable":
    case "machine":
      return <div class="big"><RollingNumber value={load} /><small>{t("lb")}</small></div>;
    case "barbell":
      return <div class="big"><RollingNumber value={load} /><small>{t("lb")}</small><span class="with-bar">{t("with the bar")}</span></div>;
    case "dumbbell":
      return <div class="big"><RollingNumber value={load} /><small>{t("lb each")}</small></div>;
    case "band": {
      const b = eq.bands[load];
      return <div class="big word">{bandName(b?.name ?? "Band")}<small>{b ? `${b.minLb}–${b.maxLb} ${t("lb")}` : ""}</small></div>;
    }
    case "vest":
      return load ? <div class="big"><RollingNumber prefix="+" value={load * eq.vest.barLb} /><small>{t("lb vest")}</small></div> : <div class="big word">{t("No vest")}</div>;
    case "bodyweight":
      return <div class="big word">{t("Bodyweight")}</div>;
  }
}

/** Lets anything inside a sheet close it with the exit animation, then run what it was going to do. */
const SheetCtx = createContext<(after?: () => void) => void>((after) => after?.());
export const useSheetClose = () => useContext(SheetCtx);

/** Pixels of finger travel before a touch counts as a drag rather than a tap. */
const DRAG_SLOP = 6;
/** Where the panel sits `px` below rest: down follows the finger, up is damped so it never hits a wall. */
const dragOffset = (px: number) => (px >= 0 ? px : -Math.sqrt(-px) * 2);

/**
 * Drag-to-dismiss for a bottom sheet. A drag starts on the grab handle or header, or anywhere
 * in the body when it is scrolled to the top and the finger moves down (so long content still
 * scrolls). On release the sheet leaves if pulled past a quarter of its height or flicked down
 * fast; otherwise it springs back. `dismiss(from, opacity)` runs the exit from the dragged spot.
 */
function useDragToDismiss(
  panel: { current: HTMLDivElement | null },
  scrim: { current: HTMLDivElement | null },
  isClosing: () => boolean,
  dismiss: (fromPx: number, scrimOpacity: number) => void,
) {
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    let id: number | null = null; // the one pointer we follow; others are ignored
    let fromHandle = false;
    let committed = false;
    let startX = 0, startY = 0, originY = 0, base = 0, height = 1, offset = 0;
    let samples: { t: number; y: number }[] = [];

    const apply = () => {
      el.style.transform = `translateY(${offset}px)`;
      if (scrim.current) scrim.current.style.opacity = String(Math.max(0, 1 - Math.max(0, offset) / height));
    };
    const reset = () => {
      id = null;
      committed = false;
    };
    const snapBack = () => {
      const reduce = reducedMotion();
      const from = offset;
      const op = scrim.current ? Number(scrim.current.style.opacity || 1) : 1;
      el.style.transform = "";
      if (scrim.current) scrim.current.style.opacity = "";
      el.animate([{ transform: `translateY(${from}px)` }, { transform: "translateY(0)" }], { duration: reduce ? 120 : 300, easing: EASE.drawer });
      scrim.current?.animate([{ opacity: op }, { opacity: 1 }], { duration: reduce ? 120 : 300, easing: EASE.drawer });
    };
    const interactive = (n: EventTarget | null) => n instanceof Element && !!n.closest("button, input, select, textarea, a, label");

    const down = (e: PointerEvent) => {
      if (id !== null || !e.isPrimary || isClosing() || (e.pointerType === "mouse" && e.button !== 0)) return;
      const t = e.target as Element;
      fromHandle = !!t.closest(".grab, .sheet-head") && !interactive(t);
      if (!fromHandle && (el.scrollTop > 0)) return;
      id = e.pointerId;
      committed = false;
      startX = e.clientX;
      startY = e.clientY;
      samples = [{ t: e.timeStamp, y: e.clientY }];
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      samples.push({ t: e.timeStamp, y: e.clientY });
      if (!committed) {
        const dx = e.clientX - startX, dy = e.clientY - startY;
        if (Math.abs(dx) < DRAG_SLOP && Math.abs(dy) < DRAG_SLOP) return;
        // Body drags need a downward pull from the top; a sideways or upward start is not ours.
        if (Math.abs(dx) > Math.abs(dy) || (!fromHandle && (dy < 0 || el.scrollTop > 0))) return reset();
        // Take over from a running enter/snap animation, starting where it currently is.
        base = new DOMMatrix(getComputedStyle(el).transform).m42;
        el.getAnimations().forEach((a) => a.cancel());
        scrim.current?.getAnimations().forEach((a) => a.cancel());
        height = el.offsetHeight || 1;
        originY = e.clientY;
        committed = true;
        try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      }
      e.preventDefault();
      offset = dragOffset(base + (e.clientY - originY));
      apply();
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const was = committed;
      reset();
      if (!was) return;
      if (e.type === "pointercancel") return snapBack();
      // Velocity over the last ~100 ms, so a pause before letting go doesn't count as a flick.
      const last = samples[samples.length - 1] ?? { t: e.timeStamp, y: e.clientY };
      const first = samples.find((s) => last.t - s.t <= 100) ?? last;
      const v = last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
      if (offset > 0 && (offset > height * 0.25 || v > 0.11)) {
        const op = Math.max(0, 1 - offset / height);
        el.style.transform = "";
        if (scrim.current) scrim.current.style.opacity = "";
        dismissRef.current(offset, op);
      } else snapBack();
    };
    // Android Chrome decides to scroll on the first touchmove; cancel it while a drag is ours.
    const touchMove = (e: TouchEvent) => {
      if (id === null || !e.cancelable) return;
      if (committed || (!fromHandle && el.scrollTop === 0 && (e.touches[0]?.clientY ?? 0) > startY)) e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("touchmove", touchMove, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      el.removeEventListener("touchmove", touchMove);
    };
  }, []);
}

/** Bottom sheet: slides up on the drawer curve with the scrim fading in, slides back down on close, and can be dragged away. */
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
  /** The one exit path. `drag` starts it from where a drag left the sheet instead of from rest. */
  const exit = (after?: () => void, drag?: { fromPx: number; scrimOpacity: number }) => {
    if (closing.current) return;
    closing.current = true;
    const reduce = reducedMotion();
    const done = () => {
      after?.();
      onClose();
    };
    const h = panel.current?.offsetHeight || 1;
    const ms = drag ? Math.max(80, Math.round(240 * (1 - drag.fromPx / h))) : 240;
    const from = drag?.fromPx ?? 0;
    const out = panel.current?.animate(
      reduce && !drag ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: `translateY(${from}px)` }, { transform: "translateY(100%)" }],
      { duration: reduce ? Math.min(ms, 120) : ms, easing: EASE.out, fill: "forwards" },
    );
    scrim.current?.animate([{ opacity: drag?.scrimOpacity ?? 1 }, { opacity: 0 }], { duration: ms, easing: EASE.out, fill: "forwards" });
    if (out) out.finished.then(done, done);
    else done();
  };
  const close = (after?: () => void) => exit(after);
  useDragToDismiss(panel, scrim, () => closing.current, (fromPx, scrimOpacity) => exit(undefined, { fromPx, scrimOpacity }));
  return (
    <SheetCtx.Provider value={close}>
      <div class="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
        <div class="scrim-bg" ref={scrim} onClick={() => close()} />
        <div class="sheet" ref={panel} role="dialog" aria-label={title}>
          <div class="grab" />
          <div class="row between sheet-head">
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
  const num = /^(\+?)(\d+)$/.exec(value);
  return (
    <div class="stepper">
      <button aria-label={`− ${label}`} onClick={onDown}>−</button>
      <div class="val"><b>{num ? <RollingNumber value={Number(num[2])} prefix={num[1]} /> : value}</b><span>{label}</span></div>
      <button aria-label={`+ ${label}`} onClick={onUp}>+</button>
    </div>
  );
}

const paths: Record<string, string> = {
  today: "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  stretch: "M12 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 4l4 6h6l4-6M12 10v5M8 21l4-6 4 6",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  routines: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  setup: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  more: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  up: "m18 15-6-6-6 6",
  down: "m6 9 6 6 6-6",
  back: "m15 18-6-6 6-6",
  next: "m9 18 6-6-6-6",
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

/** A small note at the bottom of the screen, such as "Set deleted · Undo". One at a time; a new one replaces the old. */
export interface ToastSpec { text: string; action?: { label: string; run: () => void } }
type ToastItem = ToastSpec & { id: number };
let toastId = 0;
let toastListener: ((item: ToastItem | null) => void) | null = null;
export function showToast(spec: ToastSpec) {
  toastListener?.({ ...spec, id: ++toastId });
}

export function Toaster({ raised }: { raised?: boolean }) {
  const [item, setItem] = useState<ToastItem | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const leaving = useRef<Animation | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const itemRef = useRef<ToastItem | null>(null);
  itemRef.current = item;

  const dismiss = (id: number) => {
    clearTimeout(timer.current);
    const node = el.current;
    const done = () => setItem((cur) => (cur && cur.id === id ? null : cur));
    if (!node || !("animate" in node)) return done();
    const reduce = reducedMotion();
    const a = node.animate(reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(8px)" }], { duration: 180, easing: "ease-out", fill: "forwards" });
    leaving.current = a;
    a.onfinish = done;
  };

  useEffect(() => {
    toastListener = (n) => {
      leaving.current?.cancel();
      leaving.current = null;
      setItem(n);
    };
    return () => { toastListener = null; clearTimeout(timer.current); };
  }, []);

  useLayoutEffect(() => {
    const node = el.current;
    if (!item || !node) return;
    if ("animate" in node) {
      const reduce = reducedMotion();
      node.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: reduce ? 150 : 300, easing: EASE.out, fill: "backwards" });
    }
    clearTimeout(timer.current);
    const id = item.id;
    timer.current = window.setTimeout(() => dismiss(id), 5000);
  }, [item?.id]);

  if (!item) return null;
  return (
    <div class={`toast ${raised ? "raised" : ""}`}>
      <div class="in" ref={el} role="status" aria-live="polite">
        <span class="msg">{item.text}</span>
        {item.action && (
          <button class="act" onClick={() => { const a = item.action!; dismiss(item.id); a.run(); }}>{item.action.label}</button>
        )}
      </div>
    </div>
  );
}
