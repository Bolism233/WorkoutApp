// Backup text codec: turns the backup object into text the user can copy, and back.
// Also reads the import codes made by the video2routine script, which share the layout.
// Pure, no engine knowledge. Format: WKBK2:<length of base64 part>:<base64 of deflate-raw JSON>:<8-hex FNV-1a of base64 part>
// Older WKBK1 (plain base64, no compression) and raw JSON text are still read.

/** An error whose English text doubles as the translation key; the UI shows t(key, params). */
export class BackupError extends Error {
  key: string;
  params: Record<string, string | number>;
  constructor(key: string, params: Record<string, string | number> = {}) {
    super(key.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)));
    this.name = "BackupError";
    this.key = key;
    this.params = params;
  }
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const utf8 = (bytes: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(bytes);

const PARTIAL = "Only part of the backup was pasted. Copy it again and paste the whole text.";

export async function encodeBackup(obj: unknown): Promise<string> {
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream("deflate-raw"));
  const b64 = bytesToBase64(packed);
  return `WKBK2:${b64.length}:${b64}:${fnv1a(b64)}`;
}

function notABackup(text: string): BackupError {
  const t = text.trim();
  return new BackupError("That doesn't look like a backup. It starts with: {start}", { start: t.length > 30 ? t.slice(0, 30) + "…" : t });
}

/** The wording a packed code fails with; the layout and checks are the same for every prefix. */
interface PackedErrors {
  partial: string;
  wrong: (text: string) => BackupError;
}

const squeeze = (text: string) => text.replace(/[\s\u00a0\u200b-\u200f\u2028\u2029\u2060\ufeff]/g, "");

/** Read `<prefix><length>:<base64 of deflate-raw JSON>:<checksum>`, starting at `at` in the squeezed text. */
async function decodePacked(squeezed: string, at: number, prefix: string, text: string, err: PackedErrors): Promise<unknown> {
  const from = at + prefix.length;
  const m = /^(\d+):([^:]*)/.exec(squeezed.slice(from));
  if (!m || !/^[A-Za-z0-9+/=]*$/.test(m[2] ?? "")) throw new BackupError(err.partial);
  const total = Number(m[1]);
  const body = m[2] ?? "";
  if (body.length < total) throw new BackupError("Only {got} of {total} characters were pasted. Copy it again, or select all the text in the box and copy it by hand.", { got: body.length, total });
  const sum = /^:([0-9a-f]{8})/.exec(squeezed.slice(from + m[0].length));
  if (body.length !== total || !sum || fnv1a(body) !== sum[1]) throw new BackupError(err.partial);
  let json: string;
  try {
    json = utf8(await pipe(base64ToBytes(body), new DecompressionStream("deflate-raw")));
  } catch {
    throw new BackupError(err.partial);
  }
  try {
    return JSON.parse(json);
  } catch {
    throw err.wrong(text);
  }
}

export async function decodeBackup(text: string): Promise<unknown> {
  if (!text.trim()) throw new BackupError("Nothing was pasted.");
  const squeezed = squeeze(text);
  const found = /WKBK([12]):/.exec(squeezed);
  if (found?.[1] === "2") return decodePacked(squeezed, found.index, found[0], text, { partial: PARTIAL, wrong: notABackup });
  if (found) {
    const m = /^([A-Za-z0-9+/=]*):([0-9a-f]{8})/.exec(squeezed.slice(found.index + 6));
    const body = m?.[1] ?? "";
    if (!m || fnv1a(body) !== m[2]) throw new BackupError(PARTIAL);
    try {
      return JSON.parse(utf8(base64ToBytes(body)));
    } catch {
      throw notABackup(text);
    }
  }
  // Oldest backups: plain JSON text.
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first < 0 || last < first) throw notABackup(text);
  const raw = text.slice(first, last + 1).replace(/[\r\n]/g, "");
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return JSON.parse(raw.replace(/[“”„″]/g, '"'));
    } catch {
      throw notABackup(text);
    }
  }
}

const IMPORT_PARTIAL = "Only part of the import code was pasted. Copy it again and paste the whole text.";

function notAnImportCode(text: string): BackupError {
  const t = text.trim();
  return new BackupError("That doesn't look like an import code. It starts with: {start}", { start: t.length > 30 ? t.slice(0, 30) + "…" : t });
}

/** An import code from the video2routine script: the WKBK2 layout with the prefix WKIM1. */
export async function decodeImport(text: string): Promise<unknown> {
  if (!text.trim()) throw new BackupError("Nothing was pasted.");
  const squeezed = squeeze(text);
  const found = /WKIM1:/.exec(squeezed);
  if (!found) throw notAnImportCode(text);
  return decodePacked(squeezed, found.index, found[0], text, { partial: IMPORT_PARTIAL, wrong: notAnImportCode });
}
