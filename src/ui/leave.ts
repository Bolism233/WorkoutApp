/**
 * A screen with unsaved work registers a guard. Anything that would leave the screen (back arrow,
 * bottom tabs, browser/Android back) asks `guardLeave` first. The guard returns true when it takes
 * over (it will call `proceed` itself once the user has decided), false when leaving is fine.
 */
type Guard = (proceed: () => void) => boolean;

let current: Guard | null = null;

/** Install a guard; returns a function that removes it (only if it is still the installed one). */
export function registerLeaveGuard(fn: Guard): () => void {
  current = fn;
  return () => {
    if (current === fn) current = null;
  };
}

/** Run `proceed` now, or after the guard's owner says so. Returns true if it was held back. */
export function guardLeave(proceed: () => void): boolean {
  if (current?.(proceed)) return true;
  proceed();
  return false;
}
