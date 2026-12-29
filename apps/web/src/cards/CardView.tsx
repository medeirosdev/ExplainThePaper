import { useEffect, useMemo, useRef, useState } from "react";
import type { Card } from "@etp/shared";
import { inline } from "../lib/render";
import { EquationBody, MarkdownBody, MermaidBody, SvgBody, WidgetBody } from "./bodies";
import { Icon } from "../components/Icon";

const TYPE_LABEL: Record<Card["type"], string> = {
  note: "ideia",
  svg: "intuição",
  mermaid: "fluxo",
  equation: "equação",
  widget: "interativo",
  example: "exemplo",
};

function Body({ card }: { card: Card }) {
  switch (card.type) {
    case "note":
    case "example":
      return <MarkdownBody src={card.body ?? ""} />;
    case "svg":
      return <SvgBody svg={card.svg ?? ""} />;
    case "mermaid":
      return <MermaidBody src={card.mermaid ?? ""} />;
    case "equation":
      return card.equation ? <EquationBody eq={card.equation} /> : null;
    case "widget":
      return <WidgetBody html={card.widgetHtml ?? ""} />;
  }
}

function download(card: Card) {
  const [content, type, ext] =
    card.type === "svg"
      ? [card.svg!, "image/svg+xml", "svg"]
      : card.type === "mermaid"
        ? [card.mermaid!, "text/plain", "mmd"]
        : card.type === "widget"
          ? [card.widgetHtml!, "text/html", "html"]
          : card.type === "equation"
            ? [card.equation!.latex, "text/plain", "tex"]
            : [card.body ?? "", "text/markdown", "md"];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = `${card.id}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const REFINE_PRESETS = [
  "Simplifique, com menos texto e menos elementos",
  "Dê outro exemplo, bem diferente",
  "Redesenhe com outra metáfora visual",
  "Explique com mais detalhes e rigor",
  "Transforme num widget interativo",
];

function RefineMenu({ onPick, onClose }: { onPick: (instruction: string) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    setTimeout(() => document.addEventListener("mousedown", away));
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return (
    <div className="refine-menu" ref={ref}>
      <span className="refine-title">Refazer este card</span>
      {REFINE_PRESETS.map((p) => (
        <button key={p} onClick={() => onPick(p)}>
          {p}
        </button>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onPick(text.trim());
        }}
      >
        <input autoFocus placeholder="Ou diga o que mudar…" value={text} onChange={(e) => setText(e.target.value)} />
      </form>
    </div>
  );
}

export function CardView({
  card,
  onAnchor,
  onDelete,
  onRefine,
  busy,
  error,
  bare,
}: {
  card: Card;
  onAnchor?: (page: number, quote: string) => void;
  onDelete?: () => void;
  onRefine?: (instruction: string) => void;
  busy?: boolean;
  error?: string;
  /** sem ações (apresentação/exportação) */
  bare?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState(false);
  const caption = useMemo(() => inline(card.caption ?? ""), [card.caption]);

  const content = (
    <article
      className={`card card-${card.type}${expanded ? " card-expanded" : ""}${busy ? " card-busy" : ""}`}
      data-card-id={card.id}
    >
      <header className="card-head">
        <span className={`card-type t-${card.type}`}>{TYPE_LABEL[card.type]}</span>
        <h4 className="card-title">{card.title}</h4>
        {!bare && <div className="card-actions">
          {card.anchor && onAnchor && (
            <button
              className="chip"
              title={`Ir ao trecho: “${card.anchor.quote}”`}
              onClick={() => onAnchor(card.anchor!.page, card.anchor!.quote)}
            >
              p. {card.anchor.page}
            </button>
          )}
          {onRefine && (
            <span className="refine-wrap">
              <button className="icon-btn" title="Refazer este card" disabled={busy} onClick={() => setMenu((v) => !v)}>
                <Icon name="wand" size={15} />
              </button>
              {menu && (
                <RefineMenu
                  onClose={() => setMenu(false)}
                  onPick={(instruction) => {
                    setMenu(false);
                    onRefine(instruction);
                  }}
                />
              )}
            </span>
          )}
          <button className="icon-btn" title={expanded ? "Fechar" : "Ampliar"} onClick={() => setExpanded((v) => !v)}>
            <Icon name={expanded ? "close" : "expand"} size={15} />
          </button>
          <button className="icon-btn" title="Baixar" onClick={() => download(card)}>
            <Icon name="download" size={15} />
          </button>
          {onDelete && (
            <button className="icon-btn" title="Remover card" onClick={onDelete}>
              <Icon name="trash" size={15} />
            </button>
          )}
        </div>}
      </header>
      {busy && (
        <div className="card-busy-overlay">
          <Icon name="pen" size={22} /> redesenhando…
        </div>
      )}
      {error && !busy && <div className="render-error card-error">Não consegui refazer: {error}</div>}
      <div className="card-body">
        <Body card={card} />
      </div>
      {caption && <p className="card-caption" dangerouslySetInnerHTML={{ __html: caption }} />}
    </article>
  );

  if (!expanded) return content;
  return (
    <>
      <div className="card-placeholder" />
      <div className="modal-backdrop" onClick={() => setExpanded(false)}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          {content}
        </div>
      </div>
    </>
  );
}

export function SkeletonCard({ idea, type }: { idea: string; type: Card["type"] }) {
  return (
    <div className="card card-skeleton">
      <header className="card-head">
        <span className={`card-type t-${type}`}>{TYPE_LABEL[type]}</span>
        <div className="skeleton-line" style={{ width: "40%" }} />
      </header>
      <div className="skeleton-canvas">
        <span className="skeleton-pen"><Icon name="pen" size={26} /></span>
        <p>{idea}</p>
      </div>
    </div>
  );
}
