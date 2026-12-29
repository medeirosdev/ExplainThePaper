import { useEffect, useMemo, useRef, useState } from "react";
import { PALETTE, type Card } from "@etp/shared";
import { escapeHtml, markdown, sanitizeSvg, tex } from "../lib/render";

export function MarkdownBody({ src }: { src: string }) {
  const html = useMemo(() => markdown(src), [src]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function SvgBody({ svg }: { svg: string }) {
  const html = useMemo(() => sanitizeSvg(svg), [svg]);
  return <div className="svg-body" dangerouslySetInnerHTML={{ __html: html }} />;
}

// --- Mermaid (carregado sob demanda: é uma lib grande) -----------------------
let mermaidReady: Promise<typeof import("mermaid").default> | undefined;
function loadMermaid() {
  mermaidReady ??= import("mermaid").then(({ default: m }) => {
    m.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "base",
      fontFamily: "Inter Variable, Inter, system-ui, sans-serif",
      themeVariables: {
        darkMode: true,
        background: "transparent",
        primaryColor: "#262C37",
        primaryTextColor: "#E8EAED",
        primaryBorderColor: "#5F6672",
        lineColor: "#9AA0A6",
        secondaryColor: "#1F2530",
        tertiaryColor: "#1B2029",
        textColor: "#E8EAED",
        mainBkg: "#262C37",
        nodeBorder: "#5F6672",
        clusterBkg: "#1F2530",
        clusterBorder: "#3A414D",
        edgeLabelBackground: "#1B2029",
        actorBkg: "#262C37",
        actorBorder: "#5F6672",
        noteBkgColor: "#2E3440",
        noteTextColor: "#E8EAED",
        fontSize: "15px",
      },
    });
    return m;
  });
  return mermaidReady;
}

let mermaidSeq = 0;
export function MermaidBody({ src }: { src: string }) {
  const [svg, setSvg] = useState<string>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let alive = true;
    loadMermaid()
      .then((m) => m.render(`mmd-${++mermaidSeq}`, src))
      .then((r) => alive && setSvg(r.svg))
      .catch((e) => alive && setError(String(e?.message ?? e)));
    return () => {
      alive = false;
    };
  }, [src]);
  if (error)
    return (
      <div className="render-error">
        <span>Não consegui desenhar este diagrama.</span>
        <pre>{src}</pre>
      </div>
    );
  if (!svg) return <div className="loading-box">desenhando…</div>;
  return <div className="mermaid-body" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function EquationBody({ eq }: { eq: NonNullable<Card["equation"]> }) {
  const main = useMemo(() => tex(eq.latex, true), [eq.latex]);
  return (
    <div className="equation">
      <div className="equation-main" dangerouslySetInnerHTML={{ __html: main }} />
      <ul className="equation-terms">
        {eq.terms.map((t, i) => {
          const color = PALETTE[t.color] ?? "#9AA0A6";
          return (
            <li key={i} style={{ ["--term" as string]: color }}>
              <span className="term-tex" dangerouslySetInnerHTML={{ __html: tex(`\\textcolor{${color}}{${t.tex}}`) }} />
              <span className="term-meaning" dangerouslySetInnerHTML={{ __html: markdown(t.meaning).replace(/^<p>|<\/p>\s*$/g, "") }} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// --- Widget interativo em iframe sandbox --------------------------------------
const WIDGET_CSS = `
:root{--fg:#E8EAED;--muted:#9AA0A6;--stroke:#5F6672;--fill:#262C37;${Object.entries(PALETTE)
  .map(([k, v]) => `--${k}:${v};`)
  .join("")}color-scheme:dark}
html,body{margin:0;padding:0;background:transparent;color:var(--fg);font:14px/1.5 "Inter Variable",Inter,system-ui,sans-serif;overflow:hidden}
body{padding:4px 2px}
input[type=range]{accent-color:var(--blue);width:100%}
button{background:var(--fill);color:var(--fg);border:1px solid var(--stroke);border-radius:8px;padding:4px 10px;cursor:pointer}
label{color:var(--muted);font-size:13px}
canvas,svg{max-width:100%}`;

// CSP sem rede: o widget não consegue buscar nada fora do iframe.
const WIDGET_CSP = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:`;

const RESIZE_SCRIPT = `<script>
(function(){var last=0;function send(){var h=Math.ceil(document.documentElement.scrollHeight);if(Math.abs(h-last)>2){last=h;parent.postMessage({__etpWidgetHeight:h},"*")}}
new ResizeObserver(send).observe(document.documentElement);window.addEventListener("load",send);setTimeout(send,50);setTimeout(send,500)})();
window.onerror=function(m){var d=document.createElement("div");d.style.cssText="color:#FF6B6B;font-size:12px;margin-top:8px";d.textContent="erro no widget: "+m;document.body.appendChild(d)};
</script>`;

export function WidgetBody({ html }: { html: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(320);
  const srcDoc = useMemo(
    () =>
      `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escapeHtml(
        WIDGET_CSP,
      )}"><style>${WIDGET_CSS}</style>${RESIZE_SCRIPT}</head><body>${html}</body></html>`,
    [html],
  );
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source === ref.current?.contentWindow && typeof e.data?.__etpWidgetHeight === "number") {
        setHeight(Math.min(900, Math.max(120, e.data.__etpWidgetHeight)));
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);
  return (
    <iframe
      ref={ref}
      className="widget-frame"
      title="widget interativo"
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      style={{ height }}
    />
  );
}
