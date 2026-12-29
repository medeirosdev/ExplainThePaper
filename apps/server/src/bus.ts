import type { StreamEvent } from "@etp/shared";

type Listener = (e: StreamEvent) => void;
const listeners = new Map<string, Set<Listener>>();

/** Pub/sub em memória por paper: o pipeline publica e as conexões SSE escutam. */
export const bus = {
  emit(paperId: string, event: StreamEvent) {
    listeners.get(paperId)?.forEach((l) => l(event));
  },
  subscribe(paperId: string, l: Listener) {
    if (!listeners.has(paperId)) listeners.set(paperId, new Set());
    listeners.get(paperId)!.add(l);
    return () => {
      listeners.get(paperId)?.delete(l);
    };
  },
};
