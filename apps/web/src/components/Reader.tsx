import { useCallback, useEffect, useRef, useState } from "react";
import { exportHtml } from "../lib/export";
import { Presenter } from "./Presenter";
import { api } from "../api";
import { usePaperStream } from "../usePaperStream";
import { ExplainPane, type ExplainHandle } from "./ExplainPane";
import { PdfPane, type PdfHandle } from "./PdfPane";
import { SplitPane } from "./SplitPane";
import { Icon } from "./Icon";

const STATUS_LABEL: Record<string, string> = {
  ingesting: "importando",
  ready: "pronto",
  planning: "planejando",
  generating: "desenhando",
  done: "concluído",
  error: "com erros",
};

export function Reader({ id, onBack, onSettings }: { id: string; onBack: () => void; onSettings: () => void }) {
  const stream = usePaperStream(id);
  const pdf = useRef<PdfHandle>(null);
  const explain = useRef<ExplainHandle>(null);
  const [follow, setFollow] = useState(() => localStorage.getItem("etp.follow") !== "0");
  const [toast, setToast] = useState<string>();
  const [confirmRedo, setConfirmRedo] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [help, setHelp] = useState(false);
  const [exporting, setExporting] = useState(false);
  const followRef = useRef(follow);
  followRef.current = follow;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(undefined), 4000);
  };
  const guard = (p: Promise<unknown>) => p.catch((e) => notify(e.message));

  const onPageChange = useCallback((page: number) => {
    if (followRef.current) explain.current?.showPage(page);
  }, []);

  const doExport = async () => {
    if (!stream.state) return;
    setExporting(true);
    try {
      const node = await explain.current?.renderedNode();
      if (node) await exportHtml(stream.state, node);
    } catch (e: any) {
      notify(`Falha ao exportar: ${e.message}`);
    } finally {
      setExporting(false);
    }
  };

  // atalhos de teclado (ignorados enquanto se digita)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      const typing = t instanceof Element && !!t.closest("input, textarea, select, [contenteditable]");
      if (presenting || e.ctrlKey || e.metaKey || e.altKey || typing) return;
      const k = e.key;
      if (k === "j") explain.current?.step(1);
      else if (k === "k") explain.current?.step(-1);
      else if (k === "p" && stream.state?.cards.length) setPresenting(true);
      else if (k === "g") explain.current?.setTab("glossary");
      else if (k === "q") explain.current?.setTab("quiz");
      else if (k === "e") explain.current?.setTab("explain");
      else if (k === "?") setHelp((v) => !v);
      else if (k === "Escape") setHelp(false);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, stream.state?.cards.length]);

  const state = stream.state;
  if (!state) return <div className="loading-box full">carregando…</div>;
  const { meta } = state;
  const busy = meta.status === "planning" || meta.status === "generating";

  return (
    <div className="reader">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} title="Biblioteca">
          <Icon name="back" />
        </button>
        <div className="topbar-title">
          <h1 title={meta.title}>{meta.title}</h1>
          <span className="authors">
            {meta.authors.slice(0, 4).join(", ")}
            {meta.authors.length > 4 ? " et al." : ""}
            {meta.arxivId && (
              <a href={`https://arxiv.org/abs/${meta.arxivId}`} target="_blank" rel="noreferrer">
                arXiv:{meta.arxivId}
              </a>
            )}
          </span>
        </div>
        <span className={`status s-${meta.status}`}>
          {busy && <span className="pulse" />}
          {STATUS_LABEL[meta.status]}
          {meta.progress && busy ? ` ${meta.progress.done}/${meta.progress.total}` : ""}
        </span>
        <label className="toggle" title="O painel da direita acompanha a página do PDF">
          <input
            type="checkbox"
            checked={follow}
            onChange={(e) => {
              setFollow(e.target.checked);
              localStorage.setItem("etp.follow", e.target.checked ? "1" : "0");
            }}
          />
          seguir PDF
        </label>
        {state.cards.length > 0 && (
          <>
            <button className="icon-btn" title="Apresentar (p)" onClick={() => setPresenting(true)}>
              <Icon name="play" />
            </button>
            <button className="icon-btn" title="Exportar como HTML" disabled={exporting} onClick={doExport}>
              {exporting ? <span className="spinner small" /> : <Icon name="share" />}
            </button>
          </>
        )}
        <button className="icon-btn" title="Atalhos (?)" onClick={() => setHelp(true)}>
          <Icon name="keyboard" />
        </button>
        {busy ? (
          <button className="btn" onClick={() => guard(api.cancel(id))}>
            Parar
          </button>
        ) : (
          state.outline && (
            <button
              className={`btn${confirmRedo ? " danger" : ""}`}
              title="Apaga a explicação atual e gera do zero (com as configurações atuais)"
              onBlur={() => setConfirmRedo(false)}
              onClick={() => {
                if (!confirmRedo) return setConfirmRedo(true);
                setConfirmRedo(false);
                guard(api.explain(id, true));
              }}
            >
              {confirmRedo ? "Confirmar: apagar e refazer?" : "Refazer tudo"}
            </button>
          )
        )}
        <button className="icon-btn" onClick={onSettings} title="Configurações">
          <Icon name="settings" />
        </button>
      </header>
      {meta.error && !busy && <div className="banner error">{meta.error}</div>}
      {!stream.connected && <div className="banner">reconectando ao servidor…</div>}
      <SplitPane
        left={
          <PdfPane
            ref={pdf}
            url={api.pdfUrl(id)}
            onPageChange={onPageChange}
            onAsk={(quote, page, question) => {
              guard(api.ask(id, quote, page, question));
              notify("Gerando explicação do trecho…");
            }}
          />
        }
        right={
          <ExplainPane
            ref={explain}
            state={state}
            stream={stream}
            onAnchor={(page, quote) => pdf.current?.goTo(page, quote)}
            onRegenerate={(sid) => guard(api.regenerate(id, sid))}
            onDeleteCard={(cid) => guard(api.deleteCard(id, cid))}
            onRefineCard={(cid, instruction) => guard(api.refine(id, cid, instruction))}
            onExplain={(force) => guard(api.explain(id, force))}
          />
        }
      />
      {toast && <div className="toast">{toast}</div>}
      {presenting && <Presenter state={state} onClose={() => setPresenting(false)} />}
      {help && (
        <div className="modal-backdrop" onClick={() => setHelp(false)}>
          <div className="dialog shortcuts" onClick={(e) => e.stopPropagation()}>
            <h2>Atalhos de teclado</h2>
            <dl>
              {[
                ["j / k", "próximo / anterior card"],
                ["p", "modo apresentação"],
                ["e / g / q", "abas Explicação, Glossário e Quiz"],
                ["selecionar texto", "explicar o trecho visualmente"],
                ["?", "mostrar esta ajuda"],
                ["Esc", "fechar"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>
                    {k.split(" / ").map((x, i) => (
                      <span key={i}>
                        {i > 0 && " / "}
                        <kbd>{x}</kbd>
                      </span>
                    ))}
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
