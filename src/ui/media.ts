// Screenshots from imported videos, one per exercise. Kept apart from the app's state: not in the
// config document, the sync merge or backups. Nothing here may break the app, so every failure is swallowed.

import { isScreenshot } from "../engine/videoImport";
import { MEDIA_KEY } from "./platform";

/** One document per screenshot in the online database. */
export interface MediaRemote {
  getImages(): Promise<{ exerciseId: string; dataUrl: string }[]>;
  putImage(exerciseId: string, dataUrl: string): Promise<void>;
}

function load(): Map<string, string> {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(MEDIA_KEY) ?? "{}") as Record<string, unknown>).filter((e): e is [string, string] => isScreenshot(e[1])));
  } catch {
    return new Map();
  }
}

// also holds what didn't fit in the phone's storage, for as long as the app is open
const images = load();
let online: Promise<MediaRemote | null> = Promise.resolve(null);

function keep() {
  try {
    localStorage.setItem(MEDIA_KEY, JSON.stringify(Object.fromEntries(images)));
  } catch {
    // storage full: keep the ones that fit
    const fits: Record<string, string> = {};
    for (const [id, url] of images) {
      try {
        localStorage.setItem(MEDIA_KEY, JSON.stringify({ ...fits, [id]: url }));
        fits[id] = url;
      } catch {
        /* this one stays in memory and online only */
      }
    }
  }
}

export const mediaImage = (exerciseId: string): string | undefined => images.get(exerciseId);

export function connectMedia(remote: Promise<MediaRemote | null>) {
  online = remote;
}

async function upload(list: { exerciseId: string; dataUrl: string }[]) {
  const remote = await online;
  for (const { exerciseId, dataUrl } of list) {
    try {
      await remote?.putImage(exerciseId, dataUrl);
    } catch {
      /* sent again the next time the app opens */
    }
  }
}

/** Keep the screenshots of an import. They are readable as soon as this is called; the upload follows. */
export function saveImages(list: { exerciseId: string; dataUrl: string }[]) {
  if (!list.length) return;
  for (const { exerciseId, dataUrl } of list) images.set(exerciseId, dataUrl);
  keep();
  void upload(list).catch(() => {});
}

/** Fetch the screenshots this device lacks, and send any the online copy lacks (an upload that failed). */
export async function pullMedia(): Promise<void> {
  try {
    const remote = await online;
    if (!remote) return;
    const there = await remote.getImages();
    let added = false;
    for (const d of there) {
      if (typeof d.exerciseId !== "string" || !isScreenshot(d.dataUrl) || images.has(d.exerciseId)) continue;
      images.set(d.exerciseId, d.dataUrl);
      added = true;
    }
    if (added) keep();
    const known = new Set(there.map((d) => d.exerciseId));
    await upload([...images].filter(([id]) => !known.has(id)).map(([exerciseId, dataUrl]) => ({ exerciseId, dataUrl })));
  } catch {
    /* offline: try again the next time the app opens */
  }
}
