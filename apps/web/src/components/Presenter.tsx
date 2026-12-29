import { useEffect, useMemo, useState } from "react";
import type { PaperState } from "@etp/shared";
import { CardView } from "../cards/CardView";
import { Icon } from "./Icon";

/** Modo apresentação: um card por vez, em tela cheia, navegando pelo teclado. */
export function Presenter({ state, onClose }: { state: PaperState; onClose: () => void }) {
  const titles = useMemo(
    () => new Map([...(state.outline?.sections ?? []).map((s, i) => [s.id, `${i + 1}. ${s.title}`] as const), ["ask", "Suas perguntas"]]),
    [state.outline],
  );
  const cards = state.cards;
  const [i, setI] = useState(0);
  const card = cards[Math.min(i, cards.length - 1)];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " ", "j", "l"].includes(e.key)) setI((v) => Math.min(cards.length - 1, v + 1));
      else if (["ArrowLeft", "PageUp", "k", "h"].includes(e.key)) setI((v) => Math.max(0, v - 1));
      else if (e.key === "Home") setI(0);
      else if (e.key === "End") setI(cards.length - 1);
      else if (e.key === "Escape") onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => {
      window.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [cards.length, onClose]);

  if (!card) return null;
  return (
    <div className="presenter">
      <header className="presenter-head">
        <span className="presenter-section">{titles.get(card.sectionId) ?? ""}</span>
        <span className="presenter-count">
          {i + 1} / {cards.length}
        </span>
        <button className="icon-btn" onClick={onClose} title="Sair (Esc)">
          <Icon name="close" />
        </button>
      </header>
      <div className="presenter-stage" key={card.id}>
        <CardView card={card} bare />
      </div>
      <footer className="presenter-foot">
        <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>
          <Icon name="back" /> Anterior
        </button>
        <div className="presenter-dots">
          {cards.map((c, j) => (
            <i key={c.id} className={j === i ? "on" : ""} onClick={() => setI(j)} />
          ))}
        </div>
        <button className="btn primary" disabled={i === cards.length - 1} onClick={() => setI(i + 1)}>
          Próximo <Icon name="arrow" />
        </button>
      </footer>
    </div>
  );
}
