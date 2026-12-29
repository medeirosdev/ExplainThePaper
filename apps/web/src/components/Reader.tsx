import { useCallback, useRef, useState } from "react";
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
            onExplain={(force) => guard(api.explain(id, force))}
          />
        }
      />
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
