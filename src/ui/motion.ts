import { useLayoutEffect, useRef } from "preact/hooks";

/**
 * Motion for the app, following the animate skill: transform and opacity only, strong ease-out for
 * anything entering or leaving, the iOS drawer curve for sheets, and an opacity-only version when the
 * phone asks for reduced motion. Uses the Web Animations API so it runs the same in every browser
 * and never depends on CSS entry rules being supported.
 */
export const EASE = {
  out: "cubic-bezier(0.23, 1, 0.32, 1)",
  inOut: "cubic-bezier(0.77, 0, 0.175, 1)",
  drawer: "cubic-bezier(0.32, 0.72, 0, 1)",
};

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface EnterOpts {
  y?: number;
  scale?: number;
  duration?: number;
  delay?: number;
}

/** Rise and fade in. Under reduced motion: fade only, shorter. */
export function enter(el: Element | null, { y = 8, scale = 1, duration = 240, delay = 0 }: EnterOpts = {}) {
  if (!el || !("animate" in el)) return;
  const reduce = reducedMotion();
  const from = reduce ? { opacity: 0 } : { opacity: 0, transform: `translateY(${y}px) scale(${scale})` };
  const to = reduce ? { opacity: 1 } : { opacity: 1, transform: "translateY(0) scale(1)" };
  el.animate([from, to], { duration: reduce ? 150 : duration, delay, easing: EASE.out, fill: "backwards" });
}

/** Run `enter` on the element when it mounts and whenever `key` changes. */
export function useEnter<T extends Element>(key: unknown, opts?: EnterOpts) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => enter(ref.current, opts), [key]);
  return ref;
}

/** A small tap of the vibration motor to confirm an action, where the phone has one. */
export function tick() {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* not available */
  }
}
