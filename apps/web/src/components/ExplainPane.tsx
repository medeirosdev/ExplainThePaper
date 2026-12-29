import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { PALETTE, type Card, type Outline, type PaperState, type QuizQuestion } from "@etp/shared";
import { CardView, SkeletonCard } from "../cards/CardView";
import { inline } from "../lib/render";
import type { StreamState } from "../usePaperStream";

export interface ExplainHandle {
  showPage(page: number): void;
}

interface Props {
  state: PaperState;
  stream: StreamState;
  onAnchor: (page: number, quote: string) => void;
  onRegenerate: (sectionId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onExplain: (force?: boolean) => void;
}

const ASK = "ask";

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
  { state, stream, onAnchor, onRegenerate, onDeleteCard, onExplain },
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
  }));

  const busy = meta.status === "planning" || meta.status === "generating";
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
                <div className="empty-art">✎</div>
                <h3>Pronto para explicar</h3>
                <p>O agente vai ler o paper inteiro, planejar a história e desenhar cada parte.</p>
                <button className="btn primary big" onClick={() => onExplain(false)}>
                  ✨ Gerar explicação visual
                </button>
              </div>
            )}

            {meta.status === "planning" && (
              <div className="empty-state">
                <div className="empty-art spin">✎</div>
                <h3>Lendo o paper…</h3>
                <p>{stream.logs.at(-1) ?? "Planejando a explicação."}</p>
              </div>
            )}

            {outline && <Overview outline={outline} />}

            {(askCards.length > 0 || askStatus === "running") && (
              <section className="section ask-section">
                <h3 className="section-title">
                  <span className="section-num">?</span> Suas perguntas
                </h3>
                {askStatus === "running" && <SkeletonCard type="svg" idea="Desenhando a explicação do trecho que você selecionou…" />}
                {[...askCards].reverse().map((c) => (
                  <CardView key={c.id} card={c} onAnchor={onAnchor} onDelete={() => onDeleteCard(c.id)} />
                ))}
              </section>
            )}

            {outline?.sections.map((s, i) => {
              const secCards = bySection.get(s.id) ?? [];
              const st = stream.sectionStatus[s.id];
              const running = st?.status === "running" || (busy && !secCards.length && st?.status !== "error");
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
                      ↻
                    </button>
                  </h3>
                  <p className="section-summary" dangerouslySetInnerHTML={{ __html: inline(s.summary) }} />
                  {st?.status === "error" && <div className="render-error">Falhou: {st.error}</div>}
                  {secCards.length > 0 && st?.status !== "running"
                    ? secCards.map((c) => <CardView key={c.id} card={c} onAnchor={onAnchor} onDelete={() => onDeleteCard(c.id)} />)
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
