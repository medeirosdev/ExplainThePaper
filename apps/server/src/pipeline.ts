import fs from "node:fs/promises";
import path from "node:path";
import {
  CARDS_SCHEMA,
  OUTLINE_SCHEMA,
  PALETTE,
  QUIZ_SCHEMA,
  type Card,
  type Outline,
  type PaletteColor,
  type PaperMeta,
  type QuizQuestion,
  type SectionLive,
  type SectionPlan,
  type SectionStatus,
  type Settings,
} from "@etp/shared";
import { limiter, runStructured } from "./agents/runner.ts";
import { bus } from "./bus.ts";
import { config } from "./config.ts";
import { paperDir, store } from "./store.ts";

export const ASK_SECTION_ID = "ask";

// ---------------------------------------------------------------------------
// Prompts

const promptCache = new Map<string, string>();
async function loadPrompt(name: string) {
  // Em dev relemos sempre, para poder iterar nos prompts sem reiniciar o servidor.
  if (process.env.NODE_ENV === "production" && promptCache.has(name)) return promptCache.get(name)!;
  const text = await fs.readFile(path.join(config.promptsDir, `${name}.md`), "utf8");
  promptCache.set(name, text);
  return text;
}

export function fill(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? String(vars[k]) : `{{${k}}}`));
}

async function styleGuide(s: Settings) {
  return fill(await loadPrompt("style"), { language: s.language, depth: s.depth });
}

export function pagesText(pages: string[], nums: number[], maxChars: number) {
  let out = "";
  for (const n of nums) {
    const text = pages[n - 1];
    if (text === undefined) continue;
    const chunk = `\n=== Page ${n} ===\n${text}\n`;
    if (out.length + chunk.length > maxChars) {
      out += `\n[... truncated ...]\n`;
      break;
    }
    out += chunk;
  }
  return out;
}

const conceptsList = (o: Outline) =>
  o.concepts.map((c) => `  - ${c.name} (id: ${c.id}) → ${c.color} ${PALETTE[c.color]}: ${c.definition}`).join("\n");

// ---------------------------------------------------------------------------
// Normalização da saída do LLM (nunca confiar cegamente no formato)

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "s";

export function normalizeOutline(o: Outline, numPages: number): Outline {
  const colors = Object.keys(PALETTE) as PaletteColor[];
  const used = new Set<string>();
  const uniq = (base: string) => {
    let id = slug(base);
    for (let i = 2; used.has(id) || id === ASK_SECTION_ID; i++) id = `${slug(base)}-${i}`;
    used.add(id);
    return id;
  };
  return {
    ...o,
    tldr: o.tldr ?? [],
    prerequisites: o.prerequisites ?? [],
    glossary: o.glossary ?? [],
    concepts: (o.concepts ?? []).map((c, i) => ({
      ...c,
      id: slug(c.id || c.name),
      color: colors.includes(c.color) ? c.color : colors[i % colors.length],
    })),
    sections: (o.sections ?? []).map((s) => ({
      ...s,
      id: uniq(s.id || s.title),
      pages: [...new Set((s.pages ?? []).filter((p) => p >= 1 && p <= numPages))].sort((a, b) => a - b),
      cardPlans: s.cardPlans ?? [],
    })),
  };
}

export function normalizeCards(raw: Card[], sectionId: string): Card[] {
  const required: Record<Card["type"], (c: Card) => boolean> = {
    note: (c) => !!c.body,
    example: (c) => !!c.body,
    svg: (c) => !!c.svg?.includes("<svg"),
    mermaid: (c) => !!c.mermaid,
    equation: (c) => !!c.equation?.latex,
    widget: (c) => !!c.widgetHtml,
  };
  const stamp = Date.now().toString(36);
  return (raw ?? [])
    .filter((c) => c && required[c.type]?.(c))
    .map((c, i) => ({ ...c, id: `${sectionId}-${stamp}-${i}`, sectionId }));
}

// ---------------------------------------------------------------------------
// Estado dos jobs

const running = new Map<string, AbortController>();
const locks = new Map<string, Promise<unknown>>();

/** Serializa as escritas em cards.json de um paper (seções terminam em paralelo). */
function withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(id) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(id, next.catch(() => {}));
  return next;
}

export const isRunning = (id: string) => running.has(id);

/** Estado ao vivo das seções por paper, para quem conectar (ou recarregar) no meio da geração. */
const live = new Map<string, Record<string, SectionLive>>();
export const getLive = (id: string) => live.get(id) ?? {};

function setSection(id: string, sectionId: string, status: SectionStatus, error?: string) {
  const map = live.get(id) ?? {};
  const startedAt = status === "running" ? Date.now() : map[sectionId]?.startedAt;
  map[sectionId] = { status, startedAt, error };
  live.set(id, map);
  bus.emit(id, { type: "section_status", sectionId, ...map[sectionId] });
}

async function snapshot(id: string) {
  const state = (await store.getState(id))!;
  bus.emit(id, { type: "snapshot", state: { ...state, live: getLive(id) } });
}

async function setMeta(id: string, patch: Partial<PaperMeta>) {
  const meta = await store.patchMeta(id, patch);
  bus.emit(id, { type: "meta", meta });
  return meta;
}

async function addCards(id: string, sectionId: string, cards: Card[], replaceSection = false) {
  await withLock(id, async () => {
    const outline = await store.getOutline(id);
    const order = new Map((outline?.sections ?? []).map((s, i) => [s.id, i]));
    const rank = (c: Card) => order.get(c.sectionId) ?? Number.MAX_SAFE_INTEGER;
    let all = await store.getCards(id);
    if (replaceSection) all = all.filter((c) => c.sectionId !== sectionId);
    all = [...all, ...cards].map((c, i) => ({ c, i }))
      .sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i)
      .map(({ c }) => c);
    await store.saveCards(id, all);
  });
  bus.emit(id, { type: "cards", sectionId, cards });
}

// ---------------------------------------------------------------------------
// Etapas

async function plan(meta: PaperMeta, pages: string[], s: Settings, signal: AbortSignal): Promise<Outline> {
  const paper = pagesText(pages, pages.map((_, i) => i + 1), config.maxPaperChars);
  const prompt = fill(await loadPrompt("planner"), {
    style: await styleGuide(s),
    title: meta.title,
    authors: meta.authors.join(", ") || "unknown",
    paper,
  });
  const raw = await runStructured<Outline>(s.agent, {
    prompt,
    schema: OUTLINE_SCHEMA,
    cwd: paperDir(meta.id),
    label: "planner",
    model: s.plannerModel || undefined,
    signal,
  });
  return normalizeOutline(raw, pages.length);
}

async function generateSection(
  meta: PaperMeta,
  outline: Outline,
  section: SectionPlan,
  pages: string[],
  s: Settings,
  signal: AbortSignal,
): Promise<Card[]> {
  // páginas da seção (ou todas, se o planner não indicou)
  const nums = section.pages.length ? section.pages : pages.map((_, i) => i + 1);
  const prompt = fill(await loadPrompt("generator"), {
    style: await styleGuide(s),
    title: outline.title,
    oneSentence: outline.oneSentence,
    concepts: conceptsList(outline),
    sectionList: outline.sections.map((x) => `"${x.title}"`).join(" → "),
    sectionId: section.id,
    sectionTitle: section.title,
    sectionSummary: section.summary,
    cardPlans: section.cardPlans.map((p, i) => `  ${i + 1}. [${p.type}] ${p.idea}`).join("\n"),
    pages: pagesText(pages, nums, 80_000),
  });
  const out = await runStructured<{ cards: Card[] }>(s.agent, {
    prompt,
    schema: CARDS_SCHEMA,
    cwd: paperDir(meta.id),
    label: `section-${section.id}`,
    model: s.generatorModel || undefined,
    signal,
  });
  return normalizeCards(out.cards, section.id);
}

async function makeQuiz(meta: PaperMeta, outline: Outline, s: Settings, signal: AbortSignal) {
  const prompt = fill(await loadPrompt("quiz"), {
    language: s.language,
    depth: s.depth,
    title: outline.title,
    oneSentence: outline.oneSentence,
    tldr: outline.tldr.map((t) => `- ${t}`).join("\n"),
    concepts: conceptsList(outline),
    sections: outline.sections.map((x) => `- ${x.title}: ${x.summary}`).join("\n"),
  });
  const out = await runStructured<{ quiz: QuizQuestion[] }>(s.agent, {
    prompt,
    schema: QUIZ_SCHEMA,
    cwd: paperDir(meta.id),
    label: "quiz",
    model: s.generatorModel || undefined,
    signal,
  });
  return (out.quiz ?? []).filter((q) => q.options?.length >= 2 && q.answerIndex >= 0 && q.answerIndex < q.options.length);
}

// ---------------------------------------------------------------------------
// API pública do pipeline

/**
 * Gera (ou retoma) a explicação completa. Seções que já têm cards são puladas,
 * então um job cancelado/interrompido continua de onde parou.
 */
export async function explainPaper(id: string, opts: { force?: boolean } = {}) {
  if (running.has(id)) throw new Error("Já existe uma geração em andamento para este paper");
  const ctrl = new AbortController();
  running.set(id, ctrl);
  const { signal } = ctrl;
  const log = (message: string) => bus.emit(id, { type: "log", message });

  try {
    if (opts.force) await store.resetExplanation(id);
    const settings = await store.getSettings();
    const meta = (await store.getMeta(id))!;
    const pages = await store.getPages(id);

    let outline = await store.getOutline(id);
    if (!outline) {
      await setMeta(id, { status: "planning", error: undefined, progress: undefined, phaseStartedAt: new Date().toISOString() });
      log(`Lendo o paper inteiro e planejando a explicação (${settings.agent})…`);
      outline = await plan(meta, pages, settings, signal);
      await store.saveOutline(id, outline);
      bus.emit(id, { type: "outline", outline });
    }

    const existing = new Set((await store.getCards(id)).map((c) => c.sectionId));
    const todo = outline.sections.filter((sec) => !existing.has(sec.id));
    let done = outline.sections.length - todo.length;
    live.set(id, {});
    for (const sec of todo) setSection(id, sec.id, "queued");
    await setMeta(id, {
      status: "generating",
      error: undefined,
      progress: { done, total: outline.sections.length },
      phaseStartedAt: new Date().toISOString(),
    });

    const limit = limiter(Math.max(1, settings.concurrency));
    const errors: string[] = [];
    await Promise.all(
      todo.map((section) =>
        limit(async () => {
          if (signal.aborted) return;
          setSection(id, section.id, "running");
          try {
            const cards = await generateSection(meta, outline!, section, pages, settings, signal);
            await addCards(id, section.id, cards);
            setSection(id, section.id, "done");
          } catch (e: any) {
            errors.push(`${section.title}: ${e.message}`);
            setSection(id, section.id, "error", e.message);
          } finally {
            done++;
            await setMeta(id, { progress: { done, total: outline!.sections.length } });
          }
        }),
      ),
    );
    if (signal.aborted) throw new Error("cancelado");

    if (!(await store.getQuiz(id))) {
      log("Criando quiz de compreensão…");
      try {
        const quiz = await makeQuiz(meta, outline, settings, signal);
        await store.saveQuiz(id, quiz);
        bus.emit(id, { type: "quiz", quiz });
      } catch (e: any) {
        log(`Quiz falhou: ${e.message}`);
      }
    }

    await setMeta(id, {
      status: errors.length ? "error" : "done",
      error: errors.length ? `Algumas seções falharam (use "regenerar"): ${errors.join(" | ")}` : undefined,
    });
  } catch (e: any) {
    console.error(`[pipeline] ${id}:`, e);
    await setMeta(id, { status: e.message === "cancelado" ? "ready" : "error", error: e.message });
  } finally {
    running.delete(id);
    // tira as seções que ficaram "na fila" (cancelamento) do estado ao vivo
    const map = live.get(id);
    if (map) for (const [k, v] of Object.entries(map)) if (v.status === "queued" || v.status === "running") delete map[k];
  }
}

export function cancel(id: string) {
  running.get(id)?.abort();
}

export async function regenerateSection(id: string, sectionId: string) {
  const outline = await store.getOutline(id);
  const section = outline?.sections.find((s) => s.id === sectionId);
  if (!outline || !section) throw new Error("Seção não encontrada");
  const settings = await store.getSettings();
  const meta = (await store.getMeta(id))!;
  const pages = await store.getPages(id);
  setSection(id, sectionId, "running");
  try {
    const cards = await generateSection(meta, outline, section, pages, settings, new AbortController().signal);
    await addCards(id, sectionId, cards, true);
    setSection(id, sectionId, "done");
    await snapshot(id);
  } catch (e: any) {
    setSection(id, sectionId, "error", e.message);
    throw e;
  }
}

/** "Explique isto visualmente": gera cards para um trecho selecionado no PDF. */
export async function askSelection(id: string, input: { quote: string; page: number; question?: string }) {
  const settings = await store.getSettings();
  const meta = (await store.getMeta(id))!;
  const pages = await store.getPages(id);
  const outline = await store.getOutline(id);
  const page = Math.min(Math.max(1, Math.round(input.page)), pages.length);
  const around = [page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages.length);
  const prompt = fill(await loadPrompt("ask"), {
    style: await styleGuide(settings),
    title: meta.title,
    page,
    quote: input.quote.slice(0, 2000),
    question: input.question?.trim() ? `The reader's question: "${input.question.trim().slice(0, 1000)}"` : "",
    concepts: outline ? conceptsList(outline) : "(none defined yet: pick colors from the palette)",
    pages: pagesText(pages, around, 40_000),
  });
  setSection(id, ASK_SECTION_ID, "running");
  try {
    const out = await runStructured<{ cards: Card[] }>(settings.agent, {
      prompt,
      schema: CARDS_SCHEMA,
      cwd: paperDir(id),
      label: `ask-${Date.now()}`,
      model: settings.generatorModel || undefined,
    });
    const cards = normalizeCards(out.cards, ASK_SECTION_ID).map((c) => ({
      ...c,
      anchor: c.anchor ?? { page, quote: input.quote.slice(0, 200) },
    }));
    await addCards(id, ASK_SECTION_ID, cards);
    setSection(id, ASK_SECTION_ID, "done");
    return cards;
  } catch (e: any) {
    setSection(id, ASK_SECTION_ID, "error", e.message);
    throw e;
  }
}

export async function deleteCard(id: string, cardId: string) {
  await withLock(id, async () => {
    await store.saveCards(id, (await store.getCards(id)).filter((c) => c.id !== cardId));
  });
  await snapshot(id);
}

/** Refaz um card seguindo uma instrução do leitor ("simplifique", "outro exemplo"...). */
export async function refineCard(id: string, cardId: string, instruction: string) {
  const cards = await store.getCards(id);
  const card = cards.find((c) => c.id === cardId);
  if (!card) throw new Error("Card não encontrado");
  const settings = await store.getSettings();
  const meta = (await store.getMeta(id))!;
  const pages = await store.getPages(id);
  const outline = await store.getOutline(id);
  const section = outline?.sections.find((s) => s.id === card.sectionId);
  const around = card.anchor ? [card.anchor.page - 1, card.anchor.page, card.anchor.page + 1] : [];
  const nums = [...new Set([...(section?.pages ?? []), ...around])]
    .filter((n) => n >= 1 && n <= pages.length)
    .sort((a, b) => a - b);
  const { id: _omit, sectionId: _s, ...cardJson } = card;
  const prompt = fill(await loadPrompt("refine"), {
    style: await styleGuide(settings),
    title: outline?.title ?? meta.title,
    oneSentence: outline?.oneSentence ?? "",
    concepts: outline ? conceptsList(outline) : "(none: pick colors from the palette)",
    sectionTitle: section?.title ?? "Suas perguntas",
    card: JSON.stringify(cardJson, null, 1).slice(0, 30_000),
    instruction: instruction.trim().slice(0, 1000),
    pages: pagesText(pages, nums.length ? nums : [1], 50_000),
  });

  bus.emit(id, { type: "card_busy", cardId, busy: true });
  try {
    const out = await runStructured<{ cards: Card[] }>(settings.agent, {
      prompt,
      schema: CARDS_SCHEMA,
      cwd: paperDir(id),
      label: `refine-${Date.now()}`,
      model: settings.generatorModel || undefined,
    });
    const [next] = normalizeCards(out.cards, card.sectionId);
    if (!next) throw new Error("O agente não devolveu um card válido");
    next.anchor ??= card.anchor;
    await withLock(id, async () => {
      const all = await store.getCards(id);
      const i = all.findIndex((c) => c.id === cardId);
      if (i >= 0) all[i] = next;
      else all.push(next);
      await store.saveCards(id, all);
    });
    bus.emit(id, { type: "card_busy", cardId, busy: false });
    await snapshot(id);
    return next;
  } catch (e: any) {
    bus.emit(id, { type: "card_busy", cardId, busy: false, error: e.message });
    throw e;
  }
}

/** Ao subir o servidor, jobs que estavam rodando quando ele caiu voltam a "ready". */
export async function recoverInterrupted() {
  for (const m of await store.listPapers()) {
    if (m.status === "planning" || m.status === "generating" || m.status === "ingesting") {
      await store.patchMeta(m.id, { status: "ready", error: "Geração interrompida: clique em continuar." });
    }
  }
}
