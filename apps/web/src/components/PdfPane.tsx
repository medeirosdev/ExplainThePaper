import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { escapeHtml } from "../lib/render";
import { Icon } from "./Icon";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export interface PdfHandle {
  goTo(page: number, quote?: string): void;
}

interface Props {
  url: string;
  onPageChange?: (page: number) => void;
  onAsk?: (quote: string, page: number, question?: string) => void;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Uma página só é renderizada quando chega perto da área visível. */
function LazyPage({
  n,
  width,
  ratio,
  register,
  highlight,
}: {
  n: number;
  width: number;
  ratio: number;
  register: (n: number, el: HTMLDivElement | null) => void;
  highlight?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(n <= 2);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const renderer = useMemo(() => {
    if (!highlight) return undefined;
    const q = norm(highlight);
    return ({ str }: { str: string }) => {
      const s = norm(str);
      const hit = s.length >= 3 && (q.includes(s) || (s.length > q.length && s.includes(q)));
      return hit ? `<mark class="pdf-hl">${escapeHtml(str)}</mark>` : escapeHtml(str);
    };
  }, [highlight]);

  return (
    <div
      ref={(el) => {
        ref.current = el;
        register(n, el);
      }}
      className="pdf-page"
      data-page={n}
      style={{ minHeight: visible ? undefined : width * ratio }}
    >
      {visible && (
        <Page
          pageNumber={n}
          width={width}
          renderAnnotationLayer
          renderTextLayer
          customTextRenderer={renderer}
          loading={<div style={{ height: width * ratio }} />}
        />
      )}
      <span className="pdf-page-num">{n}</span>
    </div>
  );
}

export const PdfPane = forwardRef<PdfHandle, Props>(function PdfPane({ url, onPageChange, onAsk }, ref) {
  const scroller = useRef<HTMLDivElement>(null);
  const pages = useRef(new Map<number, HTMLDivElement>());
  const [numPages, setNumPages] = useState(0);
  const [ratio, setRatio] = useState(1.294);
  const [width, setWidth] = useState(600);
  const [zoom, setZoom] = useState(1);
  const [highlight, setHighlight] = useState<{ page: number; quote: string }>();
  const [selection, setSelection] = useState<{ text: string; page: number; x: number; y: number }>();
  const [question, setQuestion] = useState("");

  // largura acompanha o painel
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(280, el.clientWidth - 40)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const register = useCallback((n: number, el: HTMLDivElement | null) => {
    if (el) pages.current.set(n, el);
    else pages.current.delete(n);
  }, []);

  // página atual = a que ocupa o centro do painel
  useEffect(() => {
    const el = scroller.current;
    if (!el || !numPages) return;
    let last = 0;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mid = el.getBoundingClientRect().top + el.clientHeight / 2;
        for (const [n, p] of pages.current) {
          const r = p.getBoundingClientRect();
          if (r.top <= mid && r.bottom >= mid) {
            if (n !== last) {
              last = n;
              onPageChange?.(n);
            }
            break;
          }
        }
      });
      setSelection(undefined);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, [numPages, onPageChange]);

  useImperativeHandle(ref, () => ({
    goTo(page, quote) {
      const p = pages.current.get(page);
      if (!p) return;
      p.scrollIntoView({ behavior: "smooth", block: "start" });
      if (quote) {
        setHighlight({ page, quote });
        // depois que a camada de texto renderizar, centraliza o primeiro destaque
        setTimeout(() => {
          p.querySelector(".pdf-hl")?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 700);
      }
    },
  }));

  const onMouseUp = () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    if (!sel || text.length < 4 || !sel.rangeCount) return;
    const node = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
    const pageEl = node?.closest<HTMLElement>("[data-page]");
    const box = scroller.current?.getBoundingClientRect();
    if (!pageEl || !box) return;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setQuestion("");
    setSelection({
      text,
      page: Number(pageEl.dataset.page),
      x: Math.min(Math.max(rect.left + rect.width / 2 - box.left, 160), box.width - 160),
      y: rect.bottom - box.top + scroller.current!.scrollTop + 8,
    });
  };

  const submitAsk = () => {
    if (!selection) return;
    onAsk?.(selection.text, selection.page, question);
    setSelection(undefined);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div className="pdf-pane">
      <div className="pdf-toolbar">
        <button className="icon-btn" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} title="Diminuir">
          −
        </button>
        <span className="zoom">{Math.round(zoom * 100)}%</span>
        <button className="icon-btn" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))} title="Aumentar">
          +
        </button>
        <span className="hint">Selecione um trecho para explicá-lo visualmente</span>
      </div>
      <div className="pdf-scroll" ref={scroller} onMouseUp={onMouseUp}>
        <Document
          file={url}
          onLoadSuccess={async (pdf) => {
            setNumPages(pdf.numPages);
            const p = await pdf.getPage(1);
            const vp = p.getViewport({ scale: 1 });
            setRatio(vp.height / vp.width);
          }}
          loading={<div className="loading-box">carregando PDF…</div>}
          error={<div className="render-error">Não consegui abrir o PDF.</div>}
        >
          {Array.from({ length: numPages }, (_, i) => (
            <LazyPage
              key={i + 1}
              n={i + 1}
              width={width * zoom}
              ratio={ratio}
              register={register}
              highlight={highlight?.page === i + 1 ? highlight.quote : undefined}
            />
          ))}
        </Document>
        {selection && (
          <div className="ask-popover" style={{ left: selection.x, top: selection.y }} onMouseUp={(e) => e.stopPropagation()}>
            <input
              autoFocus
              placeholder="Pergunta opcional (ex: por que √d?)"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAsk()}
            />
            <button className="btn primary" onClick={submitAsk}>
              <Icon name="sparkles" /> Explicar visualmente
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
