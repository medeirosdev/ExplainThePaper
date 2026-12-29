import crypto from "node:crypto";
import fs from "node:fs/promises";
import type { PaperMeta } from "@etp/shared";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { paperDir, paperFile, store } from "./store.ts";

/** Aceita "1706.03762", "1706.03762v7", URLs abs/pdf/html do arXiv e ids antigos ("hep-th/9901001"). */
export function parseArxivId(input: string): string | undefined {
  const s = input.trim();
  const m =
    s.match(/arxiv\.org\/(?:abs|pdf|html)\/([^\s?#]+?)(?:\.pdf)?(?:[?#].*)?$/i) ??
    s.match(/^(?:arxiv:)?(\d{4}\.\d{4,5}(?:v\d+)?)$/i) ??
    s.match(/^(?:arxiv:)?([a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)$/i);
  return m?.[1];
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

async function fetchArxivMeta(arxivId: string) {
  const res = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`);
  if (!res.ok) throw new Error(`arXiv API respondeu ${res.status}`);
  const xml = await res.text();
  const entry = xml.split("<entry>")[1];
  if (!entry) throw new Error(`paper ${arxivId} não encontrado no arXiv`);
  const title = decode(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? arxivId);
  const abstract = decode(entry.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] ?? "");
  const authors = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => decode(m[1]));
  return { title, abstract, authors };
}

/** Extrai o texto de cada página com pdf.js (sem depender de poppler/pdftotext). */
export async function extractPdf(data: Uint8Array) {
  const task = getDocument({ data, useSystemFonts: true });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items as any[]) {
      if (typeof item.str !== "string") continue;
      text += item.str + (item.hasEOL ? "\n" : "");
    }
    // junta palavras hifenizadas no fim da linha e normaliza espaços
    pages.push(text.replace(/(\w)-\n(\w)/g, "$1$2").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim());
    page.cleanup();
  }
  let title: string | undefined;
  try {
    const md = await doc.getMetadata();
    title = (md.info as any)?.Title || undefined;
  } catch {}
  await task.destroy();
  return { pages, title };
}

async function savePaper(meta: PaperMeta, pdf: Uint8Array, pages: string[]) {
  await fs.mkdir(paperDir(meta.id), { recursive: true });
  await fs.writeFile(paperFile(meta.id, "source.pdf"), pdf);
  await store.savePages(meta.id, pages);
  await store.saveMeta(meta);
  return meta;
}

export async function ingestArxiv(input: string): Promise<PaperMeta> {
  const arxivId = parseArxivId(input);
  if (!arxivId) throw new Error("Não reconheci um ID/URL do arXiv");
  const id = `arxiv-${arxivId.replace(/[^a-zA-Z0-9.]/g, "_")}`;
  const existing = await store.getMeta(id);
  if (existing) return existing;

  const [info, pdfRes] = await Promise.all([fetchArxivMeta(arxivId), fetch(`https://arxiv.org/pdf/${arxivId}`)]);
  if (!pdfRes.ok) throw new Error(`Falha ao baixar o PDF (${pdfRes.status})`);
  const pdf = new Uint8Array(await pdfRes.arrayBuffer());
  // pdf.js pode transferir o buffer, então passamos uma cópia
  const { pages } = await extractPdf(pdf.slice());

  return savePaper(
    {
      id,
      arxivId,
      title: info.title,
      authors: info.authors,
      abstract: info.abstract,
      numPages: pages.length,
      createdAt: new Date().toISOString(),
      status: "ready",
    },
    pdf,
    pages,
  );
}

export async function ingestUpload(fileName: string, pdf: Uint8Array): Promise<PaperMeta> {
  if (!(pdf[0] === 0x25 && pdf[1] === 0x50 && pdf[2] === 0x44 && pdf[3] === 0x46)) {
    throw new Error("O arquivo não parece ser um PDF");
  }
  const hash = crypto.createHash("sha1").update(pdf).digest("hex").slice(0, 12);
  const id = `pdf-${hash}`;
  const existing = await store.getMeta(id);
  if (existing) return existing;

  const { pages, title } = await extractPdf(pdf.slice());
  if (pages.join("").trim().length < 200) {
    throw new Error("Não consegui extrair texto do PDF (é escaneado? OCR ainda não é suportado)");
  }
  const firstLine = pages[0]?.split("\n").find((l) => l.trim().length > 10)?.trim();
  return savePaper(
    {
      id,
      title: title || firstLine || fileName.replace(/\.pdf$/i, ""),
      authors: [],
      numPages: pages.length,
      createdAt: new Date().toISOString(),
      status: "ready",
    },
    pdf,
    pages,
  );
}
