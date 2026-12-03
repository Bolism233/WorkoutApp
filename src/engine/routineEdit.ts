import type { Block, Routine } from "./types";

/** Most exercises a superset may hold. */
export const MAX_SUPERSET = 3;

/** Pure routine edits: each takes a routine and returns a new one, leaving the input untouched. */

export function removeExercise(r: Routine, exerciseId: string): Routine {
  const blocks = r.blocks.map((b) => ({ exerciseIds: b.exerciseIds.filter((id) => id !== exerciseId) })).filter((b) => b.exerciseIds.length);
  return { ...r, blocks };
}

export function moveBlock(r: Routine, index: number, dir: -1 | 1): Routine {
  const j = index + dir;
  if (index < 0 || j < 0 || index >= r.blocks.length || j >= r.blocks.length) return r;
  const blocks = r.blocks.map(copyBlock);
  [blocks[index], blocks[j]] = [blocks[j]!, blocks[index]!];
  return { ...r, blocks };
}

/** Merge a block with the one after it into a superset, if the result has at most 3 exercises. */
export function groupWithNext(r: Routine, index: number): Routine {
  const a = r.blocks[index];
  const n = r.blocks[index + 1];
  if (!a || !n || a.exerciseIds.length + n.exerciseIds.length > MAX_SUPERSET) return r;
  const blocks = r.blocks.map(copyBlock);
  blocks.splice(index, 2, { exerciseIds: [...a.exerciseIds, ...n.exerciseIds] });
  return { ...r, blocks };
}

export function ungroup(r: Routine, index: number): Routine {
  const a = r.blocks[index];
  if (!a || a.exerciseIds.length < 2) return r;
  const blocks = r.blocks.map(copyBlock);
  blocks.splice(index, 1, ...a.exerciseIds.map((id) => ({ exerciseIds: [id] })));
  return { ...r, blocks };
}

export function addExercise(r: Routine, exerciseId: string): Routine {
  return { ...r, blocks: [...r.blocks.map(copyBlock), { exerciseIds: [exerciseId] }] };
}

export function rename(r: Routine, name: string): Routine {
  return { ...r, name };
}

export function setWarmup(r: Routine, items: string[]): Routine {
  return { ...r, warmup: items.filter((s) => s.trim()) };
}

/** True when two routines have the same name, blocks and warm-up. */
export function sameContent(a: Routine, b: Routine): boolean {
  return a.name === b.name && JSON.stringify(a.blocks) === JSON.stringify(b.blocks) && JSON.stringify(a.warmup) === JSON.stringify(b.warmup);
}

function copyBlock(b: Block): Block {
  return { exerciseIds: [...b.exerciseIds] };
}
