import DOMPurify from "dompurify";
import katex from "katex";
import { marked } from "marked";

/** Renderiza LaTeX com KaTeX (nunca lança; mostra o erro inline). */
export function tex(src: string, displayMode = false) {
  return katex.renderToString(src, { displayMode, throwOnError: false, strict: "ignore", output: "html" });
}

/**
 * Markdown + math. A matemática é trocada por placeholders antes do markdown (para o
 * parser não estragar `_` e `*`), o HTML é sanitizado e só então o KaTeX volta para o lugar.
 */
export function markdown(src: string) {
  const math: string[] = [];
  const hold = (html: string) => `@@MATH${math.push(html) - 1}@@`;
  let text = src
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => hold(tex(m.trim(), true)))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => hold(tex(m.trim(), true)))
    .replace(/\\\((.+?)\\\)/g, (_, m) => hold(tex(m.trim())))
    .replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g, (_, pre, m) => pre + hold(tex(m)));
  const html = DOMPurify.sanitize(marked.parse(text, { async: false, gfm: true }) as string);
  return html.replace(/@@MATH(\d+)@@/g, (_, i) => math[Number(i)]);
}

/** Inline (sem <p>), para legendas e títulos curtos. */
export function inline(src: string) {
  return markdown(src).replace(/^<p>([\s\S]*)<\/p>\s*$/, "$1");
}

/** SVG gerado pelo LLM: remove scripts, handlers, foreignObject e referências externas. */
export function sanitizeSvg(svg: string) {
  const clean = DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["foreignObject", "script", "image", "a"],
  });
  // deixa o SVG responsivo
  return clean.replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, "<svg$1").replace(/<svg([^>]*?)\s(width|height)="[^"]*"/g, "<svg$1");
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
