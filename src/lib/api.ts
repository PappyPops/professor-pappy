import type { ChildProfile, DoneRow, Module, ModuleSummary } from "./types";

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

async function call<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...init,
    method: init?.json !== undefined ? "POST" : (init?.method ?? "GET"),
    headers: init?.json !== undefined ? { "content-type": "application/json" } : undefined,
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "error");
  return data as T;
}

/** Today's date on this tablet, YYYY-MM-DD (the "one question a day" clock). */
export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type AskRow = { id: string; text: string; format: string; askedOn: string; status: string };

export const api = {
  me: () => call<{ child: ChildProfile }>("/api/me"),
  setupCheck: (code: string) =>
    call<{ children: { id: string; name: string }[] }>("/api/setup/check", { json: { code } }),
  setupClaim: (code: string, childId: string) => call("/api/setup/claim", { json: { code, childId } }),
  setAvatar: (avatar: string) => call("/api/me/avatar", { json: { avatar } }),
  progress: () => call<{ done: DoneRow[]; stars: number }>("/api/progress"),
  complete: (payload: {
    moduleId: string;
    subject: string;
    topic: string;
    format: string;
    band: string;
    score: number;
    max: number;
    missed: string[];
    concepts: { key: string; summary: string }[];
  }) => call("/api/complete", { json: payload }),
  askStatus: () =>
    call<{ askedToday: boolean; history: AskRow[] }>(`/api/ask?date=${localDate()}`),
  ask: (text: string, inputKind: string, format: string) =>
    call("/api/ask", { json: { text, inputKind, format, date: localDate() } }),

  pappyLogin: (pin: string) => call("/api/pappy/login", { json: { pin } }),
  pappyLogout: () => call("/api/pappy/logout", { json: {} }),
  pappyOverview: () => call<{ children: PappyChild[] }>("/api/pappy/overview"),
  pappyUseDevice: (childId: string) => call("/api/pappy/device", { json: { childId } }),
  pappyChild: (id: string, s: { bandOverride: string | null; stretch: boolean; readAloud: boolean | null }) =>
    call("/api/pappy/child", { json: { id, ...s } }),
  pappyRequest: (id: string, status: string, moduleId?: string) =>
    call("/api/pappy/request", { json: { id, status, moduleId } }),
};

export type PappyChild = ChildProfile & {
  stars: number;
  devices: number;
  activities: {
    moduleId: string;
    subject: string;
    topic: string;
    format: string;
    finishedAt: string;
    score: number | null;
    max: number | null;
    missed: string | null;
  }[];
  requests: { id: string; text: string; inputKind: string; format: string; askedOn: string; status: string }[];
  concepts: {
    key: string;
    subject: string;
    topic: string;
    summary: string;
    mastery: string;
    timesMissed: number;
    lastSeen: string;
  }[];
};

/* ---------------- lesson library (static files) ---------------- */

let indexCache: Promise<ModuleSummary[]> | null = null;

export function libraryIndex(): Promise<ModuleSummary[]> {
  if (!indexCache) {
    indexCache = fetch("/library/index.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : { modules: [] }))
      .then((d: { modules: ModuleSummary[] }) => d.modules)
      .catch(() => {
        indexCache = null;
        return [];
      });
  }
  return indexCache;
}

export function loadModule(id: string): Promise<Module> {
  return fetch(`/library/modules/${encodeURIComponent(id)}.json`, { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new ApiError(r.status, "module_not_found");
    return r.json() as Promise<Module>;
  });
}
