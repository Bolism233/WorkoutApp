// Reading an import from the video2routine script: checking the decoded JSON and matching it to
// exercises already there. Pure; the engine applies the result. Every field of the input is untrusted.

import { BackupError } from "./backup";
import { MUSCLES, type Exercise, type LoadKind, type Measure, type Muscle, type Role } from "./types";

export interface ImportedExercise {
  key: string;
  name: string;
  loadKind: LoadKind;
  measure: Measure;
  role: Role;
  sets: number | null;
  min: number | null;
  max: number | null;
  restSec: number | null;
  muscles: { primary: Muscle[]; secondary: Muscle[] };
  cues: string[];
  mistakes: string[];
  needsReview: boolean;
  tStart: number | null;
  image: string | null;
}

export interface ParsedImport {
  routineName: string;
  warmup: string[];
  source: { url: string; title?: string; platform?: string } | null;
  exercises: ImportedExercise[];
}

export interface ImportDraft {
  loadKind: LoadKind;
  measure: Measure;
  role: Role;
  sets: number;
  min: number;
  max: number;
  restSec: number;
}

export interface ImportPreview {
  routineName: string;
  warmup: string[];
  items: { key: string; name: string; match: { id: string; name: string } | null; draft: ImportDraft; needsReview: boolean; hasImage: boolean }[];
}

/** What the person settled on in the preview; `items` is in the preview's order. */
export interface ImportChoices {
  routineName: string;
  items: { asNew: boolean; sets: number; min: number; max: number; restSec: number }[];
}

export interface ImportResult {
  routineId: string;
  images: { exerciseId: string; dataUrl: string }[];
}

const MAX_LINES = 8;
const MAX_IMAGE = 200_000;
const KINDS: LoadKind[] = ["cable", "dumbbell", "band", "vest", "bodyweight", "barbell", "machine"];

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const lines = (v: unknown): string[] => list(v).map(text).filter(Boolean);

/** A whole number from 1 to `top`, else null. */
function count(v: unknown, top: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return n >= 1 && n <= top ? n : null;
}

/** A screenshot small enough to keep, as a data URL of a picture; anything else is dropped. */
export const isScreenshot = (v: unknown): v is string =>
  typeof v === "string" && v.length < MAX_IMAGE && /^data:image\/(jpeg|png);base64,/.test(v);

/**
 * The link route's data: the connector server's result with each exercise's screenshot filled in
 * (null when there is none). Anything else is returned as is, so the preview reports it.
 */
export function fromServerResult(result: unknown, images: Record<string, string | null>): unknown {
  const exercises = obj(result).exercises;
  if (!Array.isArray(exercises)) return result;
  return {
    ...obj(result),
    exercises: exercises.map((raw) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
      const key = text((raw as Obj).key);
      const image = Object.hasOwn(images, key) ? images[key] : null;
      return { ...raw, image: typeof image === "string" ? image : null };
    }),
  };
}

function parseExercise(raw: unknown): ImportedExercise | null {
  const e = obj(raw);
  const name = text(e.name);
  if (!name) return null;
  const measure: Measure = e.measure === "time" ? "time" : "reps";
  const top = measure === "time" ? 600 : 100;
  const muscles = (v: unknown) => [...new Set(list(v).filter((m): m is Muscle => typeof m === "string" && Object.hasOwn(MUSCLES, m)))];
  const sets = count(e.sets, 10);
  const min = count(e.min, top);
  const max = count(e.max, top);
  return {
    key: text(e.key),
    name,
    loadKind: KINDS.includes(e.loadKind as LoadKind) ? (e.loadKind as LoadKind) : "bodyweight",
    measure,
    role: measure === "time" ? "hold" : "compound",
    sets,
    min,
    max,
    restSec: count(e.restSec, 600),
    muscles: { primary: muscles(obj(e.muscles).primary), secondary: muscles(obj(e.muscles).secondary) },
    cues: lines(e.cues).slice(0, MAX_LINES),
    mistakes: lines(e.mistakes).slice(0, MAX_LINES),
    needsReview: e.needsReview === true || sets === null || (min === null && max === null),
    tStart: typeof e.tStart === "number" && Number.isFinite(e.tStart) && e.tStart >= 0 ? e.tStart : null,
    image: isScreenshot(e.image) ? e.image : null,
  };
}

/** Check a decoded import code and clean it up. Throws a BackupError (its text is the translation key). */
export function parseImport(data: unknown): ParsedImport {
  const d = obj(data);
  if (d.app !== "video2routine" || d.version !== 1) throw new BackupError("That isn't an import code from video2routine.");
  const exercises = list(d.exercises).map(parseExercise).filter((e): e is ImportedExercise => !!e);
  if (!exercises.length) throw new BackupError("This video has no exercises to import.");
  const routine = obj(d.routine);
  const source = obj(d.source);
  const url = text(source.url);
  const title = text(source.title);
  const platform = text(source.platform);
  return {
    routineName: text(routine.name) || title || "Video routine",
    warmup: lines(routine.warmup),
    source: url ? { url, ...(title && { title }), ...(platform && { platform }) } : null,
    exercises,
  };
}

/** The numbers a new exercise gets: what the video (or the person) said, else the usual ones. */
export function draftNumbers(e: { measure: Measure; sets?: number | null; min?: number | null; max?: number | null; restSec?: number | null }, defaultRest: number) {
  const time = e.measure === "time";
  const top = time ? 600 : 100;
  let min = count(e.min, top) ?? (time ? 30 : 8);
  let max = count(e.max, top) ?? (time ? 45 : 12);
  if (min > max) [min, max] = [max, min];
  return { sets: count(e.sets, 10) ?? 3, min, max, restSec: count(e.restSec, 600) ?? defaultRest };
}

/** "Push-Ups" and "push up" are the same name. */
function normalName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => (w.length > 2 && w.endsWith("s") ? w.slice(0, -1) : w))
    .join(" ");
}

/** For each imported exercise, the one of `choices` it is, or null. An exercise is matched only once: the first wins. */
export function matchExercises(imported: ImportedExercise[], choices: Exercise[]): (Exercise | null)[] {
  const taken = new Set<string>();
  return imported.map((e) => {
    const name = normalName(e.name);
    const found = choices.find((c) => c.id === e.key || (!!name && normalName(c.name) === name));
    if (!found || taken.has(found.id)) return null;
    taken.add(found.id);
    return found;
  });
}
