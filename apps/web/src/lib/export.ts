import type { PaperState } from "@etp/shared";
import { escapeHtml, inline } from "./render";

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

/**
 * Junta todo o CSS da página e embute as fontes (Inter, Kalam, KaTeX) como data URLs,
 * para o HTML exportado funcionar offline. Subconjuntos de fonte que não cobrem o
 * alfabeto latino (cirílico, vietnamita...) são descartados para reduzir o tamanho.
 */
async function collectCss(): Promise<string> {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSFontFaceRule) {
        const range = rule.style.getPropertyValue("unicode-range");
        if (range && !/U\+0+-|U\+0000|U\+0100/i.test(range)) continue;
        const m = rule.style.getPropertyValue("src").match(/url\(["']?([^"')]+?\.woff2[^"')]*)["']?\)/);
        if (!m) continue;
        try {
          const data = await toDataUrl(new URL(m[1], sheet.href ?? location.href).href);
          parts.push(rule.cssText.replace(/src:[^;]+;/, `src: url("${data}") format("woff2");`));
        } catch {}
      } else {
        parts.push(rule.cssText);
      }
    }
  }
  return parts.join("\n");
}

/** Transforma o painel de explicação já renderizado num documento HTML autocontido. */
export async function exportHtml(state: PaperState, rendered: HTMLElement) {
  const node = rendered.cloneNode(true) as HTMLElement;
  node.querySelectorAll(".card-actions, .regen, .gen-status, .empty-state, .card-skeleton, .section-live, .section-queued, .refine-menu").forEach((n) => n.remove());
  // chips de página viram texto simples
  node.querySelectorAll("button").forEach((b) => {
    const span = document.createElement("span");
    span.className = b.className;
    span.innerHTML = b.innerHTML;
    b.replaceWith(span);
  });

  const { meta, outline, quiz } = state;
  const glossary = outline?.glossary.length
    ? `<section class="section"><h3 class="section-title"><span class="section-num">G</span>Glossário</h3><dl class="glossary">${outline.glossary
        .map((g) => `<div class="gloss-item"><dt>${inline(g.term)}</dt><dd>${inline(g.definition)}</dd></div>`)
        .join("")}</dl></section>`
    : "";
  const quizHtml = quiz?.length
    ? `<section class="section"><h3 class="section-title"><span class="section-num">Q</span>Teste seu entendimento</h3>${quiz
        .map(
          (q, i) =>
            `<div class="quiz-q"><p class="quiz-question">${i + 1}. ${inline(q.question)}</p><ol class="export-options" type="A">${q.options
              .map((o) => `<li>${inline(o)}</li>`)
              .join("")}</ol><details><summary>Ver resposta</summary><p class="quiz-expl"><strong>${String.fromCharCode(
              65 + q.answerIndex,
            )}.</strong> ${inline(q.explanation)}</p></details></div>`,
        )
        .join("")}</section>`
    : "";

  const css = await collectCss();
  const title = escapeHtml(outline?.title ?? meta.title);
  const link = meta.arxivId ? `<a href="https://arxiv.org/abs/${escapeHtml(meta.arxivId)}">arXiv:${escapeHtml(meta.arxivId)}</a>` : "";
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · explicado visualmente</title>
<style>${css}
html,body{height:auto;overflow:auto}
.export-wrap{max-width:900px;margin:0 auto;padding:48px 24px 80px}
.export-head h1{font-size:34px;letter-spacing:-0.03em;margin:0 0 8px;line-height:1.15}
.export-head p{color:var(--muted);margin:0 0 28px}
.export-options{margin:0 0 8px;padding-left:22px;color:#cfd3d8}
details summary{cursor:pointer;color:var(--accent);font-size:13.5px}
.export-foot{margin-top:50px;color:var(--faint);font-size:12.5px;text-align:center}
.card{break-inside:avoid}
</style></head>
<body><div class="export-wrap">
<header class="export-head"><h1>${title}</h1><p>${escapeHtml(meta.authors.join(", "))} ${link}</p></header>
${node.innerHTML}
${glossary}
${quizHtml}
<p class="export-foot">Explicação visual gerada com ExplainThePaper</p>
</div></body></html>`;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = `${(outline?.title ?? meta.title).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 80)}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
