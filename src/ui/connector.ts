// The "Video import" claude.ai connector, called through the artifact's `mcp` capability.
// Every answer comes from outside the app: the callers treat it as untrusted.

import { withTimeout } from "./platform";

// The connector's display name in claude.ai, which the artifact's mcp declaration must match exactly.
// claude.ai named it after the server's address, not the name typed when adding it.
const SERVER = "Video-import-lpk47huaaq-uc MCP";
const TOOLS = ["start_import", "get_import", "list_imports", "get_image"] as const;

type Mcp = {
  listTools(server?: string): Promise<{ servers?: { server: string; authStatus?: string; tools?: { name: string }[] }[] }>;
  callTool(server: string, tool: string, input: Record<string, unknown>, options: { cache: boolean }): Promise<{ payload?: unknown }>;
};

/** Why a call didn't work: the server's error code, or the runtime's. */
export class LinkError extends Error {
  constructor(public code: string, public minutes?: number) {
    super(code);
  }
}

export interface Analysis {
  id: string;
  url: string;
  status: "queued" | "running" | "done" | "failed";
  title?: string | null;
  startedAt: string;
  error?: { code: string; minutes?: number } | null;
  hasScreenshots?: boolean;
  result?: unknown;
}

export interface VideoImport {
  start(url: string, again: boolean): Promise<{ id: string; status: string }>;
  get(id: string): Promise<Analysis>;
  list(): Promise<Analysis[]>;
  image(id: string, key: string): Promise<string | null>;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

function rejected(e: unknown): LinkError {
  if (e instanceof LinkError) return e;
  const code = isObj(e) || e instanceof Error ? (e as { code?: unknown }).code : undefined;
  return new LinkError(typeof code === "string" ? code : e instanceof Error && e.message === "timeout" ? "timeout" : "unknown");
}

/** The connector, or null when this view has none or it lacks one of the tools. */
export async function connectVideoImport(): Promise<VideoImport | null> {
  let mcp: Mcp | null;
  try {
    if (!window.claude?.use) return null;
    mcp = (await withTimeout(window.claude.use("mcp"), 10_000)) as Mcp | null;
  } catch {
    return null;
  }
  if (!mcp) return null;
  let tools: string[];
  try {
    const listed = await withTimeout(mcp.listTools(SERVER), 20_000);
    const found = listed.servers?.find((s) => s.server === SERVER);
    if (found?.authStatus === "needs_reauth") throw new LinkError("needs_reauth");
    tools = found?.tools?.map((x) => x.name) ?? [];
  } catch (e) {
    throw rejected(e);
  }
  if (!TOOLS.every((name) => tools.includes(name))) return null;

  const call = async (tool: (typeof TOOLS)[number], input: Obj): Promise<Obj> => {
    let answer: unknown;
    try {
      answer = (await mcp.callTool(SERVER, tool, input, { cache: false })).payload;
    } catch (e) {
      throw rejected(e);
    }
    if (isObj(answer) && Object.keys(answer).length === 1 && isObj(answer.result)) answer = answer.result;
    if (!isObj(answer)) throw new LinkError("bad_answer");
    const error = answer.error;
    if (isObj(error) && typeof error.code === "string") throw new LinkError(error.code, typeof error.minutes === "number" ? error.minutes : undefined);
    return answer;
  };

  return {
    start: async (url, again) => (await call("start_import", { url, again })) as unknown as { id: string; status: string },
    get: async (id) => (await call("get_import", { id })) as unknown as Analysis,
    async list() {
      const { imports } = await call("list_imports", {});
      return Array.isArray(imports) ? (imports.filter(isObj) as unknown as Analysis[]) : [];
    },
    async image(id, key) {
      const { image } = await call("get_image", { id, key });
      return typeof image === "string" ? image : null;
    },
  };
}
