import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { serve } from "@hono/node-server";
import type { PaperListItem, Settings, StreamEvent } from "@etp/shared";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { detectAgents } from "./agents/runner.ts";
import { bus } from "./bus.ts";
import { config } from "./config.ts";
import { ingestArxiv, ingestUpload } from "./ingest.ts";
import {
  askSelection,
  cancel,
  deleteCard,
  explainPaper,
  getLive,
  isRunning,
  recoverInterrupted,
  refineCard,
  regenerateSection,
} from "./pipeline.ts";
import { paperFile, store } from "./store.ts";

const app = new Hono();

/**
 * O servidor executa CLIs de agentes na máquina do usuário, então só aceita
 * requisições do próprio app (localhost ou a janela desktop). Isso bloqueia sites
 * de terceiros que tentem chamar a API local pelo navegador.
 */
const allowedOrigin = (o: string) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) || /^(tauri:\/\/localhost|https?:\/\/tauri\.localhost)$/.test(o);

app.use("/api/*", async (c, next) => {
  const origin = c.req.header("origin");
  if (origin && !allowedOrigin(origin)) return c.json({ error: "origem não permitida" }, 403);
  await next();
});

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message }, 400);
});

const paperId = (c: { req: { param: (k: string) => string } }) => {
  const id = c.req.param("id");
  if (!/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error("id inválido");
  return id;
};

// --- infos e configurações -------------------------------------------------
app.get("/api/health", async (c) => c.json({ ok: true, agents: await detectAgents(), dataDir: config.dataDir }));
app.get("/api/settings", async (c) => c.json(await store.getSettings()));
app.put("/api/settings", async (c) => {
  const body = (await c.req.json()) as Partial<Settings>;
  const clean: Partial<Settings> = {};
  if (body.agent === "claude" || body.agent === "agy") clean.agent = body.agent;
  if (typeof body.plannerModel === "string") clean.plannerModel = body.plannerModel.trim();
  if (typeof body.generatorModel === "string") clean.generatorModel = body.generatorModel.trim();
  if (typeof body.language === "string" && body.language.trim()) clean.language = body.language.trim();
  if (body.depth === "intuitive" || body.depth === "undergrad" || body.depth === "expert") clean.depth = body.depth;
  if (typeof body.concurrency === "number") clean.concurrency = Math.min(8, Math.max(1, Math.round(body.concurrency)));
  return c.json(await store.saveSettings(clean));
});

// --- biblioteca -------------------------------------------------------------
app.get("/api/papers", async (c) => {
  const metas = await store.listPapers();
  const items: PaperListItem[] = await Promise.all(
    metas.map(async (m) => {
      const cards = await store.getCards(m.id);
      return { ...m, cardCount: cards.length, preview: cards.find((x) => x.type === "svg")?.svg };
    }),
  );
  return c.json(items);
});

app.post("/api/papers/arxiv", async (c) => {
  const { input } = await c.req.json<{ input: string }>();
  return c.json(await ingestArxiv(String(input ?? "")));
});

app.post("/api/papers/upload", async (c) => {
  const body = await c.req.parseBody();
  const file = body.file;
  if (!(file instanceof File)) throw new Error("envie o PDF no campo 'file'");
  if (file.size > 100 * 1024 * 1024) throw new Error("PDF maior que 100 MB");
  return c.json(await ingestUpload(file.name, new Uint8Array(await file.arrayBuffer())));
});

app.get("/api/papers/:id", async (c) => {
  const state = await store.getState(paperId(c));
  return state ? c.json({ ...state, live: getLive(paperId(c)), running: isRunning(paperId(c)) }) : c.json({ error: "não encontrado" }, 404);
});

app.get("/api/papers/:id/pdf", async (c) => {
  const file = paperFile(paperId(c), "source.pdf");
  const stat = await fs.stat(file);
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
    headers: { "content-type": "application/pdf", "content-length": String(stat.size) },
  });
});

app.delete("/api/papers/:id", async (c) => {
  const id = paperId(c);
  cancel(id);
  await store.deletePaper(id);
  return c.json({ ok: true });
});

// --- geração ----------------------------------------------------------------
app.post("/api/papers/:id/explain", async (c) => {
  const id = paperId(c);
  if (!(await store.exists(id))) return c.json({ error: "não encontrado" }, 404);
  const { force } = await c.req.json<{ force?: boolean }>().catch(() => ({ force: false }));
  if (isRunning(id)) return c.json({ error: "já está gerando" }, 409);
  void explainPaper(id, { force }); // roda em segundo plano; progresso via SSE
  return c.json({ started: true }, 202);
});

app.post("/api/papers/:id/cancel", (c) => {
  cancel(paperId(c));
  return c.json({ ok: true });
});

app.post("/api/papers/:id/sections/:sid/regenerate", async (c) => {
  const id = paperId(c);
  void regenerateSection(id, c.req.param("sid")).catch((e) => console.error(e));
  return c.json({ started: true }, 202);
});

app.post("/api/papers/:id/ask", async (c) => {
  const id = paperId(c);
  const body = await c.req.json<{ quote: string; page: number; question?: string }>();
  if (!body.quote?.trim()) throw new Error("selecione um trecho");
  void askSelection(id, body).catch((e) => console.error(e));
  return c.json({ started: true }, 202);
});

app.post("/api/papers/:id/cards/:cardId/refine", async (c) => {
  const id = paperId(c);
  const { instruction } = await c.req.json<{ instruction: string }>();
  if (!instruction?.trim()) throw new Error("diga o que mudar no card");
  void refineCard(id, c.req.param("cardId"), instruction).catch((e) => console.error(e));
  return c.json({ started: true }, 202);
});

app.delete("/api/papers/:id/cards/:cardId", async (c) => {
  await deleteCard(paperId(c), c.req.param("cardId"));
  return c.json({ ok: true });
});

// --- streaming (SSE) --------------------------------------------------------
app.get("/api/papers/:id/events", (c) => {
  const id = paperId(c);
  return streamSSE(c, async (stream) => {
    const queue: StreamEvent[] = [];
    let wake: (() => void) | undefined;
    const unsub = bus.subscribe(id, (e) => {
      queue.push(e);
      wake?.();
    });
    stream.onAbort(() => {
      unsub();
      wake?.();
    });
    const state = await store.getState(id);
    if (state) await stream.writeSSE({ data: JSON.stringify({ type: "snapshot", state: { ...state, live: getLive(id) } }) });
    while (!stream.aborted) {
      if (!queue.length) {
        // espera um evento ou envia um ping a cada 20s para manter a conexão viva
        await Promise.race([new Promise<void>((r) => (wake = r)), stream.sleep(20_000)]);
        wake = undefined;
        if (!queue.length && !stream.aborted) await stream.writeSSE({ event: "ping", data: "" });
        continue;
      }
      await stream.writeSSE({ data: JSON.stringify(queue.shift()) });
    }
    unsub();
  });
});

// --- frontend estático (produção / desktop) ----------------------------------
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".map": "application/json",
  ".wasm": "application/wasm",
};

app.get("*", async (c) => {
  const rel = decodeURIComponent(new URL(c.req.url).pathname);
  const root = path.resolve(config.webDist);
  let file = path.resolve(root, "." + rel);
  if (!file.startsWith(root)) return c.notFound();
  try {
    if ((await fs.stat(file)).isDirectory()) file = path.join(file, "index.html");
  } catch {
    file = path.join(root, "index.html"); // fallback do SPA
  }
  try {
    const data = await fs.readFile(file);
    // index.html nunca em cache (senão o navegador mostra a versão antiga depois de um build);
    // arquivos com hash no nome (assets/) podem ficar em cache para sempre.
    const cache = file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache";
    return c.body(data, 200, {
      "content-type": MIME[path.extname(file)] ?? "application/octet-stream",
      "cache-control": cache,
    });
  } catch {
    return c.text("Frontend não compilado. Em dev use `npm run dev` e abra http://localhost:5173", 404);
  }
});

// ---------------------------------------------------------------------------
await store.init();
await recoverInterrupted();
serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
  console.log(`ExplainThePaper server → http://${config.host}:${info.port}  (dados: ${config.dataDir})`);
});
