import type { AgentKind, PaperListItem, PaperMeta, PaperState, Settings } from "@etp/shared";

/**
 * Base da API. Vazio = mesma origem (dev com proxy do Vite, ou servido pelo backend).
 * No app desktop a janela pode definir window.__ETP_API__ apontando para o sidecar.
 */
const BASE: string = (window as any).__ETP_API__ ?? "";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as T;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  health: () => req<{ ok: boolean; agents: Record<AgentKind, boolean>; dataDir: string }>("/api/health"),
  settings: () => req<Settings>("/api/settings"),
  saveSettings: (s: Partial<Settings>) => req<Settings>("/api/settings", json("PUT", s)),

  papers: () => req<PaperListItem[]>("/api/papers"),
  paper: (id: string) => req<PaperState & { running: boolean }>(`/api/papers/${id}`),
  addArxiv: (input: string) => req<PaperMeta>("/api/papers/arxiv", json("POST", { input })),
  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return req<PaperMeta>("/api/papers/upload", { method: "POST", body: fd });
  },
  remove: (id: string) => req(`/api/papers/${id}`, { method: "DELETE" }),

  explain: (id: string, force = false) => req(`/api/papers/${id}/explain`, json("POST", { force })),
  cancel: (id: string) => req(`/api/papers/${id}/cancel`, json("POST", {})),
  regenerate: (id: string, sectionId: string) => req(`/api/papers/${id}/sections/${sectionId}/regenerate`, json("POST", {})),
  ask: (id: string, quote: string, page: number, question?: string) =>
    req(`/api/papers/${id}/ask`, json("POST", { quote, page, question })),
  refine: (id: string, cardId: string, instruction: string) =>
    req(`/api/papers/${id}/cards/${cardId}/refine`, json("POST", { instruction })),
  deleteCard: (id: string, cardId: string) => req(`/api/papers/${id}/cards/${cardId}`, { method: "DELETE" }),

  pdfUrl: (id: string) => `${BASE}/api/papers/${id}/pdf`,
  eventsUrl: (id: string) => `${BASE}/api/papers/${id}/events`,
};
