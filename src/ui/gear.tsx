import { Fragment } from "preact";
import type { Gear, GearNeed, Place } from "../engine/types";
import { gearName, t } from "./i18n";

/** What an exercise needs: lit when the current place has it, dark and dashed when it doesn't. */
export function GearTags({ need, have }: { need: GearNeed; have: Gear[] }) {
  if (!need.items.length) return <span class="gear-tags"><span class="gear-note">{t("No equipment")}</span></span>;
  return (
    <span class="gear-tags">
      {need.items.map((g, i) => {
        const on = have.includes(g);
        return (
          <Fragment key={g}>
            {i > 0 && need.match === "any" && <span class="gear-note">{t("or")}</span>}
            <span class={`gear-tag ${on ? "on" : ""}`}>
              <span aria-hidden="true">{gearName(g)}</span>
              <span class="vh">{t(on ? "{g}, you have this" : "{g}, not here", { g: gearName(g) })}</span>
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

/** Home or Gym. `label` shows a small heading above the switch. */
export function PlaceSwitch({ value, onChange, label }: { value: Place; onChange: (p: Place) => void; label?: string }) {
  const seg = (
    <div class="seg" role="radiogroup" aria-label={label ?? t("Where you train")}>
      {(["home", "gym"] as const).map((p) => (
        <button key={p} type="button" role="radio" aria-checked={value === p} class={`seg-opt ${value === p ? "on" : ""}`} onClick={() => onChange(p)}>{t(p === "home" ? "Home" : "Gym")}</button>
      ))}
    </div>
  );
  return label ? <div class="stack"><span class="label">{label}</span>{seg}</div> : seg;
}
