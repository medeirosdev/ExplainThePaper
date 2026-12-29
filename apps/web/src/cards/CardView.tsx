import { useMemo, useState } from "react";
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

export function CardView({
  card,
  onAnchor,
  onDelete,
}: {
  card: Card;
  onAnchor?: (page: number, quote: string) => void;
  onDelete?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const caption = useMemo(() => inline(card.caption ?? ""), [card.caption]);

  const content = (
    <article className={`card card-${card.type}${expanded ? " card-expanded" : ""}`}>
      <header className="card-head">
        <span className={`card-type t-${card.type}`}>{TYPE_LABEL[card.type]}</span>
        <h4 className="card-title">{card.title}</h4>
        <div className="card-actions">
          {card.anchor && onAnchor && (
            <button
              className="chip"
              title={`Ir ao trecho: “${card.anchor.quote}”`}
              onClick={() => onAnchor(card.anchor!.page, card.anchor!.quote)}
            >
              p. {card.anchor.page}
            </button>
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
        </div>
      </header>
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
