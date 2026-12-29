import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { PALETTE, type Card, type Outline, type PaperState, type QuizQuestion } from "@etp/shared";
import { CardView, SkeletonCard } from "../cards/CardView";
import { inline } from "../lib/render";
import type { StreamState } from "../usePaperStream";
import { Icon } from "./Icon";

export interface ExplainHandle {
  showPage(page: number): void;
  /** vai para o card seguinte/anterior (atalhos j/k) */
  step(dir: 1 | -1): void;
  /** garante a aba Explicação e devolve o nó renderizado (para exportar) */
  renderedNode(): Promise<HTMLElement | null>;
  setTab(tab: "explain" | "glossary" | "quiz"): void;
}

interface Props {
  state: PaperState;
  stream: StreamState;
  onAnchor: (page: number, quote: string) => void;
  onRegenerate: (sectionId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onRefineCard: (cardId: string, instruction: string) => void;
  onExplain: (force?: boolean) => void;
}

const ASK = "ask";
/** Tempo típico de uma seção (usado na estimativa até a primeira terminar). */
const TYPICAL_SECTION_MS = 130_000;

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function GenStatus({ state, stream, now }: { state: PaperState; stream: StreamState; now: number }) {
  const { meta, outline } = state;
  if (meta.status !== "generating" || !outline) return null;
  const st = Object.entries(stream.sectionStatus).filter(([k]) => k !== ASK);
  const runningN = st.filter(([, v]) => v.status === "running").length;
  const queuedN = st.filter(([, v]) => v.status === "queued").length;
  const done = meta.progress?.done ?? 0;
  const total = meta.progress?.total ?? outline.sections.length;
  const started = meta.phaseStartedAt ? Date.parse(meta.phaseStartedAt) : now;
  const elapsed = now - started;
  const remaining = total - done;
  // depois da 1ª seção, usa o ritmo real; antes, uma estimativa pelo tempo típico
  const eta =
    done > 0
      ? (elapsed / done) * remaining
      : Math.ceil(remaining / Math.max(1, runningN)) * TYPICAL_SECTION_MS - elapsed;
  return (
    <div className="gen-status">
      <span className="skeleton-pen small"><Icon name="pen" size={20} /></span>
      <div>
        <strong>
          {done}/{total} seções prontas
        </strong>
        <span>
          {runningN > 0 && `${runningN} desenhando agora`}
          {queuedN > 0 && ` · ${queuedN} na fila`}
          {` · ${fmt(elapsed)} decorridos`}
          {remaining > 0 && ` · ~${Math.max(1, Math.round(eta / 60000))} min restantes`}
        </span>
      </div>
    </div>
  );
}

function Overview({ outline }: { outline: Outline }) {
  return (
    <section className="overview">
      <p className="one-sentence" dangerouslySetInnerHTML={{ __html: inline(outline.oneSentence) }} />
      <div className="overview-grid">
        <div>
          <h5>TL;DR</h5>
          <ul>
            {outline.tldr.map((t, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: inline(t) }} />
            ))}
          </ul>
        </div>
        <div>
          <h5>Por que importa</h5>
          <p dangerouslySetInnerHTML={{ __html: inline(outline.whyItMatters) }} />
          {outline.prerequisites.length > 0 && (
            <>
              <h5>Antes de ler, saiba</h5>
              <div className="chips">
                {outline.prerequisites.map((p) => (
                  <span key={p} className="chip muted">
                    {p}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <h5>Conceitos-chave (as cores se repetem em todos os desenhos)</h5>
      <div className="concepts">
        {outline.concepts.map((c) => (
          <div key={c.id} className="concept" style={{ ["--c" as string]: PALETTE[c.color] }} title={c.definition}>
            <span className="dot" />
            <strong>{c.name}</strong>
            <span className="concept-def">{c.definition}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Glossary({ outline }: { outline: Outline }) {
  const [q, setQ] = useState("");
  const items = outline.glossary.filter((g) => (g.term + g.definition).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="glossary">
      <input className="search" placeholder="Buscar termo…" value={q} onChange={(e) => setQ(e.target.value)} />
      <dl>
        {items.map((g) => (
          <div key={g.term} className="gloss-item">
            <dt dangerouslySetInnerHTML={{ __html: inline(g.term) }} />
            <dd dangerouslySetInnerHTML={{ __html: inline(g.definition) }} />
          </div>
        ))}
      </dl>
    </div>
  );
}

function Quiz({ quiz }: { quiz: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const score = Object.entries(answers).filter(([i, a]) => quiz[+i]?.answerIndex === a).length;
  return (
    <div className="quiz">
      <p className="quiz-score">
        {Object.keys(answers).length}/{quiz.length} respondidas · {score} certas
        {Object.keys(answers).length > 0 && (
          <button className="link" onClick={() => setAnswers({})}>
            recomeçar
          </button>
        )}
      </p>
      {quiz.map((q, qi) => {
        const chosen = answers[qi];
        return (
          <div key={qi} className="quiz-q">
            <p className="quiz-question" dangerouslySetInnerHTML={{ __html: `${qi + 1}. ${inline(q.question)}` }} />
            <div className="quiz-options">
              {q.options.map((o, oi) => {
                const state =
                  chosen === undefined ? "" : oi === q.answerIndex ? "right" : oi === chosen ? "wrong" : "dim";
                return (
                  <button
                    key={oi}
                    className={`quiz-opt ${state}`}
                    disabled={chosen !== undefined}
                    onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                    dangerouslySetInnerHTML={{ __html: inline(o) }}
                  />
                );
              })}
            </div>
            {chosen !== undefined && <p className="quiz-expl" dangerouslySetInnerHTML={{ __html: inline(q.explanation) }} />}
          </div>
        );
      })}
    </div>
  );
}

export const ExplainPane = forwardRef<ExplainHandle, Props>(function ExplainPane(
  { state, stream, onAnchor, onRegenerate, onDeleteCard, onRefineCard, onExplain },
  ref,
) {
  const [tab, setTab] = useState<"explain" | "glossary" | "quiz">("explain");
  const scroller = useRef<HTMLDivElement>(null);
  const sectionEls = useRef(new Map<string, HTMLElement>());
  const { meta, outline, cards, quiz } = state;

  const bySection = useMemo(() => {
    const m = new Map<string, Card[]>();
    for (const c of cards) m.set(c.sectionId, [...(m.get(c.sectionId) ?? []), c]);
    return m;
  }, [cards]);

  useImperativeHandle(ref, () => ({
    showPage(page) {
      if (tab !== "explain" || !outline) return;
      const sec = outline.sections.find((s) => s.pages.includes(page) && bySection.has(s.id));
      const el = sec && sectionEls.current.get(sec.id);
      if (el && scroller.current) {
        const top = el.offsetTop - 12;
        if (Math.abs(scroller.current.scrollTop - top) > 40) scroller.current.scrollTo({ top, behavior: "smooth" });
      }
    },
    step(dir) {
      const sc = scroller.current;
      if (!sc) return;
      const cardsEls = [...sc.querySelectorAll<HTMLElement>(".card:not(.card-skeleton)")];
      if (!cardsEls.length) return;
      const top = sc.getBoundingClientRect().top;
      let cur = cardsEls.findIndex((el) => el.getBoundingClientRect().top >= top + 8);
      if (cur < 0) cur = cardsEls.length;
      const next = cardsEls[Math.min(cardsEls.length - 1, Math.max(0, dir > 0 ? cur + (cardsEls[cur]?.getBoundingClientRect().top - top < 30 ? 1 : 0) : cur - 1))];
      next.scrollIntoView({ behavior: "smooth", block: "start" });
      sc.querySelectorAll(".card.focused").forEach((el) => el.classList.remove("focused"));
      next.classList.add("focused");
      setTimeout(() => next.classList.remove("focused"), 1200);
    },
    async renderedNode() {
      setTab("explain");
      await new Promise((r) => setTimeout(r, 400));
      return scroller.current;
    },
    setTab,
  }));

  const cardProps = (c: Card) => ({
    card: c,
    onAnchor,
    onDelete: () => onDeleteCard(c.id),
    onRefine: (instruction: string) => onRefineCard(c.id, instruction),
    busy: stream.busyCards[c.id]?.busy,
    error: stream.busyCards[c.id]?.error,
  });

  const busy = meta.status === "planning" || meta.status === "generating";
  const now = useNow(busy || Object.values(stream.sectionStatus).some((v) => v.status === "running"));
  const askStatus = stream.sectionStatus[ASK]?.status;
  const askCards = bySection.get(ASK) ?? [];

  return (
    <div className="explain-pane">
      <div className="tabs">
        <button className={tab === "explain" ? "active" : ""} onClick={() => setTab("explain")}>
          Explicação
        </button>
        <button className={tab === "glossary" ? "active" : ""} onClick={() => setTab("glossary")} disabled={!outline}>
          Glossário
        </button>
        <button className={tab === "quiz" ? "active" : ""} onClick={() => setTab("quiz")} disabled={!quiz?.length}>
          Quiz {quiz?.length ? `(${quiz.length})` : ""}
        </button>
        {meta.progress && busy && (
          <div className="progress" title={`${meta.progress.done}/${meta.progress.total} seções`}>
            <div style={{ width: `${(meta.progress.done / Math.max(1, meta.progress.total)) * 100}%` }} />
          </div>
        )}
      </div>

      <div className="explain-scroll" ref={scroller}>
        {tab === "glossary" && outline && <Glossary outline={outline} />}
        {tab === "quiz" && quiz && <Quiz quiz={quiz} />}

        {tab === "explain" && (
          <>
            {!outline && meta.status !== "planning" && (
              <div className="empty-state">
                <div className="empty-art"><Icon name="pen" size={54} strokeWidth={1.4} /></div>
                <h3>Pronto para explicar</h3>
                <p>O agente vai ler o paper inteiro, planejar a história e desenhar cada parte.</p>
                <button className="btn primary big" onClick={() => onExplain(false)}>
                  <Icon name="sparkles" size={18} /> Gerar explicação visual
                </button>
              </div>
            )}

            {meta.status === "planning" && (
              <div className="empty-state">
                <div className="empty-art spin"><Icon name="pen" size={54} strokeWidth={1.4} /></div>
                <h3>Lendo o paper inteiro…</h3>
                <p>
                  O agente está planejando a história, os conceitos e as cores.
                  <br />
                  <span className="timer">
                    {meta.phaseStartedAt ? fmt(now - Date.parse(meta.phaseStartedAt)) : "…"}
                  </span>{" "}
                  · costuma levar 1–3 min
                </p>
              </div>
            )}

            <GenStatus state={state} stream={stream} now={now} />
            {outline && <Overview outline={outline} />}

            {(askCards.length > 0 || askStatus === "running") && (
              <section className="section ask-section">
                <h3 className="section-title">
                  <span className="section-num">?</span> Suas perguntas
                </h3>
                {askStatus === "running" && <SkeletonCard type="svg" idea="Desenhando a explicação do trecho que você selecionou…" />}
                {[...askCards].reverse().map((c) => (
                  <CardView key={c.id} {...cardProps(c)} />
                ))}
              </section>
            )}

            {outline?.sections.map((s, i) => {
              const secCards = bySection.get(s.id) ?? [];
              const st = stream.sectionStatus[s.id];
              const running = st?.status === "running";
              const queued = !running && st?.status !== "error" && !secCards.length && (st?.status === "queued" || busy);
              return (
                <section
                  key={s.id}
                  className="section"
                  ref={(el) => {
                    if (el) sectionEls.current.set(s.id, el);
                  }}
                >
                  <h3 className="section-title">
                    <span className="section-num">{i + 1}</span>
                    {s.title}
                    {s.pages.length > 0 && (
                      <button className="chip" onClick={() => onAnchor(s.pages[0], "")}>
                        p. {s.pages[0]}
                        {s.pages.length > 1 ? `–${s.pages.at(-1)}` : ""}
                      </button>
                    )}
                    <button
                      className="icon-btn regen"
                      title="Regenerar esta seção"
                      disabled={st?.status === "running"}
                      onClick={() => onRegenerate(s.id)}
                    >
                      <Icon name="refresh" size={15} />
                    </button>
                  </h3>
                  <p className="section-summary" dangerouslySetInnerHTML={{ __html: inline(s.summary) }} />
                  {st?.status === "error" && <div className="render-error">Falhou: {st.error}</div>}
                  {running && (
                    <div className="section-live">
                      <span className="pulse" /> desenhando há {fmt(now - (st?.startedAt ?? now))}
                      <span className="muted"> · cada seção leva ~1–3 min</span>
                    </div>
                  )}
                  {queued && (
                    <div className="section-queued">
                      na fila · {s.cardPlans.length} cards planejados:{" "}
                      {s.cardPlans.map((p, j) => (
                        <span key={j} className={`card-type t-${p.type}`}>
                          {p.type}
                        </span>
                      ))}
                    </div>
                  )}
                  {secCards.length > 0 && !running
                    ? secCards.map((c) => <CardView key={c.id} {...cardProps(c)} />)
                    : running
                      ? s.cardPlans.map((p, j) => <SkeletonCard key={j} type={p.type} idea={p.idea} />)
                      : null}
                </section>
              );
            })}

            {outline && !busy && meta.status !== "done" && (
              <div className="empty-state small">
                <button className="btn primary" onClick={() => onExplain(false)}>
                  Continuar geração
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
});
