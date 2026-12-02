import type { ComponentChildren } from "preact";
import type { Equipment, Exercise, LoadValue } from "../engine/types";
import { platesFor } from "../engine/ladder";

export const fmtUnit = (ex: Exercise) => (ex.measure === "time" ? " s" : "");

/** "65 × 12", "Black × 15", "+20 lb × 10", "35 s" — how a set reads everywhere. */
export function setText(ex: Exercise, eq: Equipment, load: LoadValue, amount: number): string {
  const a = ex.measure === "time" ? `${amount} s` : `${amount}`;
  switch (ex.loadKind) {
    case "cable":
    case "dumbbell":
      return `${load} × ${a}`;
    case "band":
      return `${eq.bands[load]?.name ?? "Band"} × ${a}`;
    case "vest":
      return load ? `+${load * eq.vest.barLb} × ${a}` : ex.measure === "time" ? a : `${a} reps`;
    case "bodyweight":
      return ex.measure === "time" ? a : `${a} reps`;
  }
}

/** The headline load: a number for weights, a word for bands. */
export function BigLoad({ ex, eq, load }: { ex: Exercise; eq: Equipment; load: LoadValue }) {
  switch (ex.loadKind) {
    case "cable":
      return <div class="big">{load}<small>lb</small></div>;
    case "dumbbell":
      return <div class="big">{load}<small>lb each</small></div>;
    case "band": {
      const b = eq.bands[load];
      return <div class="big word">{b?.name ?? "Band"}<small>{b ? `${b.minLb}–${b.maxLb} lb` : ""}</small></div>;
    }
    case "vest":
      return load ? <div class="big">+{load * eq.vest.barLb}<small>lb vest</small></div> : <div class="big word">No vest</div>;
    case "bodyweight":
      return <div class="big word">Bodyweight</div>;
  }
}

/** The signature: equipment drawn the way you load it. */
export function LoadPicture({ ex, eq, load }: { ex: Exercise; eq: Equipment; load: LoadValue }) {
  if (ex.loadKind === "cable") {
    const plates = platesFor(load, eq) ?? [];
    return (
      <div class="plates" aria-label={`Load ${plates.join(", ")} lb plates`}>
        <div class="pin" />
        {plates.map((p, i) => (
          <div key={i} class={`pl p${p}`}><span>{p}</span></div>
        ))}
      </div>
    );
  }
  if (ex.loadKind === "band") {
    const b = eq.bands[load];
    return <div class="bandsw" style={{ background: b?.color }} aria-hidden="true" />;
  }
  if (ex.loadKind === "vest") {
    return (
      <div class="pips" aria-label={`${load} of ${eq.vest.bars} vest bars`}>
        {Array.from({ length: eq.vest.bars }, (_, i) => <i key={i} class={i < load ? "f" : ""} />)}
      </div>
    );
  }
  return null;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-label={title}>
        <div class="grab" />
        <div class="row between">
          <h2>{title}</h2>
          <button class="btn ghost sm" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stepper({ label, value, onDown, onUp }: { label: string; value: string; onDown: () => void; onUp: () => void }) {
  return (
    <div class="stepper">
      <button aria-label={`Less ${label}`} onClick={onDown}>−</button>
      <div class="val"><b>{value}</b><span>{label}</span></div>
      <button aria-label={`More ${label}`} onClick={onUp}>+</button>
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
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function dateLabel(t: number): string {
  return new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
