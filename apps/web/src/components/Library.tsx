import { useEffect, useState } from "react";
import type { PaperMeta } from "@etp/shared";
import { api } from "../api";

const STATUS: Record<string, string> = {
  ingesting: "importando",
  ready: "não explicado",
  planning: "planejando…",
  generating: "desenhando…",
  done: "explicado",
  error: "com erros",
};

const EXAMPLES = [
  { id: "1706.03762", label: "Attention Is All You Need" },
  { id: "2006.11239", label: "DDPM (Diffusion)" },
  { id: "1512.03385", label: "ResNet" },
  { id: "2010.11929", label: "Vision Transformer" },
];

export function Library({ onOpen, onSettings }: { onOpen: (id: string) => void; onSettings: () => void }) {
  const [papers, setPapers] = useState<PaperMeta[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [drag, setDrag] = useState(false);

  const refresh = () => api.papers().then(setPapers).catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, []);

  const run = async (fn: () => Promise<PaperMeta>) => {
    setBusy(true);
    setError(undefined);
    try {
      const meta = await fn();
      onOpen(meta.id);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const onFile = (f?: File) => f && run(() => api.upload(f));

  return (
    <div
      className={`library${drag ? " drag" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        onFile(e.dataTransfer.files[0]);
      }}
    >
      <button className="icon-btn corner" onClick={onSettings} title="Configurações">
        ⚙
      </button>
      <section className="hero">
        <div className="logo">
          <span className="logo-paper" />
          <span className="logo-spark">✎</span>
        </div>
        <h1>
          Explain<span>The</span>Paper
        </h1>
        <p className="tagline">O paper à esquerda. À direita, desenhos, intuições e exemplos que fazem ele fazer sentido.</p>
        <form
          className="add-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) run(() => api.addArxiv(input));
          }}
        >
          <input
            placeholder="Link ou ID do arXiv (ex: 1706.03762)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
          />
          <button className="btn primary" disabled={busy || !input.trim()}>
            {busy ? "Importando…" : "Abrir"}
          </button>
          <label className="btn">
            Enviar PDF
            <input type="file" accept="application/pdf" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        </form>
        <div className="examples">
          ou experimente:
          {EXAMPLES.map((x) => (
            <button key={x.id} className="chip" disabled={busy} onClick={() => run(() => api.addArxiv(x.id))}>
              {x.label}
            </button>
          ))}
        </div>
        {error && <div className="banner error">{error}</div>}
      </section>

      {papers.length > 0 && (
        <section className="shelf">
          <h2>Sua biblioteca</h2>
          <div className="paper-grid">
            {papers.map((p) => (
              <div key={p.id} className="paper-card" onClick={() => onOpen(p.id)}>
                <div className={`paper-status s-${p.status}`}>{STATUS[p.status]}</div>
                <h3>{p.title}</h3>
                <p className="authors">
                  {p.authors.slice(0, 3).join(", ")}
                  {p.authors.length > 3 ? " et al." : ""}
                </p>
                <div className="paper-foot">
                  <span>{p.numPages} páginas</span>
                  {p.arxivId && <span>arXiv:{p.arxivId}</span>}
                  <button
                    className="icon-btn"
                    title="Remover da biblioteca (duplo clique)"
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      api.remove(p.id).then(refresh);
                    }}
                  >
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {drag && <div className="drop-overlay">Solte o PDF aqui</div>}
    </div>
  );
}
