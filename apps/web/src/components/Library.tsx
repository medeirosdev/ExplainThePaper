import { useEffect, useMemo, useRef, useState } from "react";
import type { PaperListItem, PaperMeta } from "@etp/shared";
import { api } from "../api";
import { sanitizeSvg } from "../lib/render";
import { HeroArt } from "./HeroArt";
import { Icon } from "./Icon";

const STATUS: Record<string, string> = {
  ingesting: "importando",
  ready: "não explicado",
  planning: "planejando",
  generating: "desenhando",
  done: "explicado",
  error: "com erros",
};

const EXAMPLES = [
  { id: "1706.03762", label: "Attention Is All You Need" },
  { id: "2006.11239", label: "Diffusion (DDPM)" },
  { id: "1512.03385", label: "ResNet" },
  { id: "2010.11929", label: "Vision Transformer" },
];

const FEATURES = [
  {
    color: "#FF9F43",
    title: "Intuição desenhada",
    text: "Diagramas e analogias que mostram a ideia antes da notação.",
    art: (
      <svg viewBox="0 0 64 40">
        <rect x="4" y="12" width="16" height="16" rx="4" />
        <rect x="44" y="12" width="16" height="16" rx="4" />
        <path d="M22 20 C 30 6, 36 6, 42 20" />
      </svg>
    ),
  },
  {
    color: "#B38CFF",
    title: "Anatomia da equação",
    text: "Cada termo na cor do seu conceito, com o que ele significa.",
    art: (
      <svg viewBox="0 0 64 40">
        <path d="M6 28 L14 12 L22 28 M9 22h10" />
        <path d="M30 20h6M33 17v6" />
        <circle cx="50" cy="20" r="8" />
      </svg>
    ),
  },
  {
    color: "#3DDC97",
    title: "Widgets interativos",
    text: "Mexa no parâmetro e veja o comportamento mudar na hora.",
    art: (
      <svg viewBox="0 0 64 40">
        <path d="M6 30h52" />
        <circle cx="38" cy="30" r="5" />
        <path d="M8 22 L18 14 L28 18 L38 8 L48 12 L56 6" />
      </svg>
    ),
  },
  {
    color: "#2EC4D6",
    title: "Fluxo do método",
    text: "O pipeline do paper como um diagrama que se lê de relance.",
    art: (
      <svg viewBox="0 0 64 40">
        <rect x="4" y="14" width="12" height="12" rx="3" />
        <rect x="26" y="14" width="12" height="12" rx="3" />
        <rect x="48" y="14" width="12" height="12" rx="3" />
        <path d="M16 20h10M38 20h10" />
      </svg>
    ),
  },
  {
    color: "#FFD166",
    title: "Exemplos numéricos",
    text: "Contas pequenas, feitas à mão, que deixam o abstrato concreto.",
    art: (
      <svg viewBox="0 0 64 40">
        <rect x="6" y="6" width="52" height="28" rx="4" />
        <path d="M6 16h52M6 25h52M24 6v28M42 6v28" />
      </svg>
    ),
  },
  {
    color: "#FF6B9D",
    title: "Quiz e glossário",
    text: "Teste o que entendeu e consulte cada termo sem sair da página.",
    art: (
      <svg viewBox="0 0 64 40">
        <circle cx="20" cy="20" r="12" />
        <path d="M15 20l4 4 7-8" />
        <path d="M40 14h18M40 20h14M40 26h16" />
      </svg>
    ),
  },
];

function PaperThumb({ paper }: { paper: PaperListItem }) {
  const svg = useMemo(() => (paper.preview ? sanitizeSvg(paper.preview) : ""), [paper.preview]);
  if (svg) return <div className="thumb-svg" dangerouslySetInnerHTML={{ __html: svg }} />;
  return (
    <div className="thumb-empty">
      <Icon name="file" size={34} />
    </div>
  );
}

export function Library({ onOpen, onSettings }: { onOpen: (id: string) => void; onSettings: () => void }) {
  const [papers, setPapers] = useState<PaperListItem[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [drag, setDrag] = useState(false);
  const [filter, setFilter] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = () => api.papers().then(setPapers).catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
  }, []);
  // só fica consultando enquanto algum paper está sendo gerado
  const anyBusy = papers.some((p) => p.status === "planning" || p.status === "generating");
  useEffect(() => {
    if (!anyBusy) return;
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, [anyBusy]);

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

  const shown = papers.filter((p) => (p.title + p.authors.join(" ")).toLowerCase().includes(filter.toLowerCase()));

  return (
    <div
      className={`landing${drag ? " drag" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        onFile(e.dataTransfer.files[0]);
      }}
    >
      <div className="bg-grid" />
      <div className="bg-glow g1" />
      <div className="bg-glow g2" />

      <nav className="nav">
        <a className="brand" href="#/">
          <span className="brand-mark">
            <Icon name="pen" size={16} />
          </span>
          ExplainThePaper
        </a>
        <div className="nav-links">
          <a href="#como-funciona" onClick={(e) => (e.preventDefault(), document.getElementById("como-funciona")?.scrollIntoView({ behavior: "smooth" }))}>
            Como funciona
          </a>
          {papers.length > 0 && (
            <a href="#biblioteca" onClick={(e) => (e.preventDefault(), document.getElementById("biblioteca")?.scrollIntoView({ behavior: "smooth" }))}>
              Biblioteca
            </a>
          )}
          <button className="icon-btn" onClick={onSettings} title="Configurações">
            <Icon name="settings" />
          </button>
        </div>
      </nav>

      <header className="hero2">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="eyebrow-dot" /> Roda com Claude Code ou Antigravity CLI
          </span>
          <h1>
            Papers difíceis,
            <br />
            explicados em{" "}
            <span className="scribble">
              desenhos
              <svg viewBox="0 0 220 24" preserveAspectRatio="none">
                <path d="M4 16 C 50 6, 120 4, 216 12" />
                <path d="M30 21 C 80 14, 150 13, 200 18" />
              </svg>
            </span>
            .
          </h1>
          <p className="lede">
            Cole um link do arXiv ou solte um PDF. Um agente lê o paper inteiro e, ao lado de cada trecho, desenha
            intuições, anota as equações e monta exemplos que você pode mexer.
          </p>

          <form
            className="omnibox"
            onSubmit={(e) => {
              e.preventDefault();
              if (input.trim()) run(() => api.addArxiv(input));
            }}
          >
            <Icon name="link" size={18} className="omni-icon" />
            <input
              placeholder="arxiv.org/abs/1706.03762 ou só o ID"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
            />
            <button type="button" className="omni-upload" onClick={() => fileInput.current?.click()} disabled={busy} title="Enviar PDF">
              <Icon name="upload" />
              <span>PDF</span>
            </button>
            <button className="omni-go" disabled={busy || !input.trim()}>
              {busy ? <span className="spinner" /> : <Icon name="arrow" size={18} />}
            </button>
            <input ref={fileInput} type="file" accept="application/pdf" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </form>

          <div className="examples2">
            <span>Experimente:</span>
            {EXAMPLES.map((x) => (
              <button key={x.id} disabled={busy} onClick={() => run(() => api.addArxiv(x.id))}>
                {x.label}
              </button>
            ))}
          </div>
          {error && <div className="banner error rounded">{error}</div>}
        </div>
        <HeroArt />
      </header>

      {papers.length > 0 && (
        <section className="block" id="biblioteca">
          <div className="block-head">
            <div>
              <span className="kicker">Biblioteca</span>
              <h2>Continue de onde parou</h2>
            </div>
            {papers.length > 3 && (
              <input className="search" placeholder="Filtrar por título ou autor" value={filter} onChange={(e) => setFilter(e.target.value)} />
            )}
          </div>
          <div className="paper-grid2">
            {shown.map((p) => {
              const busyP = p.status === "planning" || p.status === "generating";
              return (
                <article key={p.id} className="paper-tile" onClick={() => onOpen(p.id)}>
                  <div className="tile-thumb">
                    <PaperThumb paper={p} />
                    <span className={`tile-status s-${p.status}`}>
                      {busyP && <span className="pulse" />}
                      {STATUS[p.status]}
                      {busyP && p.progress ? ` ${p.progress.done}/${p.progress.total}` : ""}
                    </span>
                  </div>
                  {busyP && p.progress && (
                    <div className="tile-progress">
                      <div style={{ width: `${(p.progress.done / Math.max(1, p.progress.total)) * 100}%` }} />
                    </div>
                  )}
                  <div className="tile-body">
                    <h3>{p.title}</h3>
                    <p className="authors">
                      {p.authors.slice(0, 3).join(", ") || "PDF enviado"}
                      {p.authors.length > 3 ? " et al." : ""}
                    </p>
                    <div className="tile-foot">
                      <span>{p.numPages} pág.</span>
                      {p.cardCount > 0 && <span>{p.cardCount} cards</span>}
                      {p.arxivId && <span>arXiv {p.arxivId}</span>}
                      <button
                        className={`icon-btn${confirmDelete === p.id ? " danger-solid" : ""}`}
                        title={confirmDelete === p.id ? "Clique de novo para remover" : "Remover"}
                        onBlur={() => setConfirmDelete(undefined)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirmDelete !== p.id) return setConfirmDelete(p.id);
                          setConfirmDelete(undefined);
                          api.remove(p.id).then(refresh);
                        }}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="block">
        <div className="block-head">
          <div>
            <span className="kicker">Vocabulário visual</span>
            <h2>Seis jeitos de fazer uma ideia clicar</h2>
          </div>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature" style={{ ["--c" as string]: f.color }}>
              <div className="feature-art">{f.art}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="block" id="como-funciona">
        <div className="block-head">
          <div>
            <span className="kicker">Como funciona</span>
            <h2>Do PDF à explicação em três passos</h2>
          </div>
        </div>
        <ol className="steps">
          <li>
            <span className="step-n">1</span>
            <h3>Importe</h3>
            <p>Link do arXiv ou qualquer PDF com texto. Fica tudo salvo localmente, na sua máquina.</p>
          </li>
          <li>
            <span className="step-n">2</span>
            <h3>O agente planeja</h3>
            <p>Lê o paper inteiro, escolhe a história, os conceitos-chave e uma cor para cada um.</p>
          </li>
          <li>
            <span className="step-n">3</span>
            <h3>Leia com desenhos ao lado</h3>
            <p>As seções aparecem conforme ficam prontas. Selecione qualquer trecho e peça uma explicação.</p>
          </li>
        </ol>
      </section>

      <footer className="foot">
        <span>ExplainThePaper</span>
        <span>Local, privado e com o agente que você já usa.</span>
      </footer>

      {drag && (
        <div className="drop-overlay">
          <Icon name="upload" size={40} />
          Solte o PDF para começar
        </div>
      )}
    </div>
  );
}
