import { useEffect, useReducer } from "react";
import type { Card, PaperState, SectionLive, StreamEvent } from "@etp/shared";
import { api } from "./api";

export interface StreamState {
  state?: PaperState;
  sectionStatus: Record<string, SectionLive>;
  /** cards sendo refeitos (ou que falharam ao refazer) */
  busyCards: Record<string, { busy: boolean; error?: string }>;
  logs: string[];
  connected: boolean;
}

type Action = { type: "event"; event: StreamEvent } | { type: "connected"; value: boolean };

function mergeCards(existing: Card[], incoming: Card[]) {
  const ids = new Set(existing.map((c) => c.id));
  return [...existing, ...incoming.filter((c) => !ids.has(c.id))];
}

function reducer(s: StreamState, a: Action): StreamState {
  if (a.type === "connected") return { ...s, connected: a.value };
  const e = a.event;
  switch (e.type) {
    case "snapshot":
      return { ...s, state: e.state, sectionStatus: e.state.live ?? s.sectionStatus };
    case "meta":
      return s.state ? { ...s, state: { ...s.state, meta: e.meta } } : s;
    case "outline":
      return s.state ? { ...s, state: { ...s.state, outline: e.outline } } : s;
    case "cards":
      return s.state ? { ...s, state: { ...s.state, cards: mergeCards(s.state.cards, e.cards) } } : s;
    case "quiz":
      return s.state ? { ...s, state: { ...s.state, quiz: e.quiz } } : s;
    case "section_status":
      return {
        ...s,
        sectionStatus: { ...s.sectionStatus, [e.sectionId]: { status: e.status, startedAt: e.startedAt, error: e.error } },
      };
    case "card_busy":
      return { ...s, busyCards: { ...s.busyCards, [e.cardId]: { busy: e.busy, error: e.error } } };
    case "log":
      return { ...s, logs: [...s.logs.slice(-30), e.message] };
  }
}

/** Assina o SSE do paper: estado inicial + atualizações em tempo real (reconecta sozinho). */
export function usePaperStream(id: string) {
  const [s, dispatch] = useReducer(reducer, { sectionStatus: {}, busyCards: {}, logs: [], connected: false });
  useEffect(() => {
    const es = new EventSource(api.eventsUrl(id));
    es.onopen = () => dispatch({ type: "connected", value: true });
    es.onerror = () => dispatch({ type: "connected", value: false });
    es.onmessage = (m) => {
      try {
        dispatch({ type: "event", event: JSON.parse(m.data) });
      } catch {}
    };
    return () => es.close();
  }, [id]);
  return s;
}
