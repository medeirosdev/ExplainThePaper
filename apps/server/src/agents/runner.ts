import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import type { AgentKind } from "@etp/shared";
import { config } from "../config.ts";

export interface RunOptions {
  /** Prompt completo (instruções + conteúdo do paper). */
  prompt: string;
  /** JSON Schema da resposta estruturada. */
  schema: object;
  /** Diretório de trabalho do agente (a pasta do paper). */
  cwd: string;
  /** Nome curto da tarefa, usado em logs e no nome do arquivo de prompt. */
  label: string;
  model?: string;
  signal?: AbortSignal;
}

/**
 * Um adaptador por CLI. Os dois rodam em modo headless (-p) e devolvem `structured_output`
 * quando recebem --json-schema; só muda como o prompt chega até eles.
 */
interface Adapter {
  bin: string;
  buildArgs(opts: RunOptions, promptFile: string): string[];
  /** Se true, o prompt é escrito no stdin; senão o agente lê o arquivo. */
  promptViaStdin: boolean;
  parse(stdout: string): unknown;
}

const adapters: Record<AgentKind, Adapter> = {
  claude: {
    bin: config.claudeBin,
    promptViaStdin: true,
    buildArgs: (o) => [
      "-p",
      "--output-format", "json",
      "--json-schema", JSON.stringify(o.schema),
      // Nenhuma ferramenta: o conteúdo inteiro já vai no prompt. Mais rápido e seguro.
      "--tools", "",
      "--strict-mcp-config",
      "--no-session-persistence",
      ...(o.model ? ["--model", o.model] : []),
    ],
    parse(stdout) {
      const out = JSON.parse(stdout);
      if (out.is_error || out.subtype !== "success") {
        throw new Error(`claude: ${out.subtype ?? "erro"} ${out.result ?? ""}`.trim());
      }
      return out.structured_output ?? extractJson(out.result);
    },
  },
  agy: {
    bin: config.agyBin,
    // O agy não lê o prompt do stdin: o prompt vai num arquivo e o agente o lê.
    promptViaStdin: false,
    buildArgs: (o, promptFile) => [
      `--print=Read the file ${promptFile} (relative to the current directory) and follow its instructions exactly. Reply only with the structured output.`,
      "--output-format", "json",
      "--json-schema", JSON.stringify(o.schema),
      ...(o.model ? ["--model", o.model] : []),
    ],
    parse(stdout) {
      const out = JSON.parse(stdout);
      if (out.status && out.status !== "SUCCESS") throw new Error(`agy: ${out.status} ${out.response ?? ""}`.trim());
      return out.structured_output ?? extractJson(out.response);
    },
  },
};

/** Fallback: tira o primeiro objeto JSON de um texto (caso o CLI não devolva structured_output). */
function extractJson(text: unknown): unknown {
  if (typeof text !== "string") throw new Error("resposta sem structured_output");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(raw);
}

export async function runStructured<T>(agent: AgentKind, opts: RunOptions): Promise<T> {
  const adapter = adapters[agent];
  const tasksDir = path.join(opts.cwd, "tasks");
  await fs.mkdir(tasksDir, { recursive: true });
  const promptFile = path.join("tasks", `${opts.label}.md`);
  // Sempre salva o prompt: útil para depurar e obrigatório no agy.
  await fs.writeFile(path.join(opts.cwd, promptFile), opts.prompt);

  const args = adapter.buildArgs(opts, promptFile);
  const started = Date.now();
  console.log(`[agent:${agent}] ▶ ${opts.label}`);

  const stdout = await new Promise<string>((resolve, reject) => {
    const child = spawn(adapter.bin, args, {
      cwd: opts.cwd,
      stdio: [adapter.promptViaStdin ? "pipe" : "ignore", "pipe", "pipe"],
      env: process.env,
    });
    let out = "";
    let err = "";
    child.stdout!.on("data", (d) => (out += d));
    child.stderr!.on("data", (d) => (err += d));

    const kill = (reason: string) => {
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 3000).unref();
      reject(new Error(reason));
    };
    const timer = setTimeout(() => kill(`timeout após ${config.agentTimeoutMs / 1000}s`), config.agentTimeoutMs);
    const onAbort = () => kill("cancelado");
    opts.signal?.addEventListener("abort", onAbort, { once: true });

    child.on("error", (e: any) => {
      clearTimeout(timer);
      reject(e.code === "ENOENT" ? new Error(`CLI "${adapter.bin}" não encontrado no PATH`) : e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
      if (code === 0 || out.trim().startsWith("{")) resolve(out);
      else reject(new Error(`${adapter.bin} saiu com código ${code}: ${(err || out).slice(-800)}`));
    });

    if (adapter.promptViaStdin && child.stdin) {
      child.stdin.on("error", () => {}); // processo pode morrer antes de ler tudo
      child.stdin.end(opts.prompt);
    }
  });

  const result = adapter.parse(stdout) as T;
  console.log(`[agent:${agent}] ✔ ${opts.label} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  return result;
}

/** Quais CLIs estão instalados (mostrado nas configurações). */
export async function detectAgents(): Promise<Record<AgentKind, boolean>> {
  const check = (bin: string) =>
    new Promise<boolean>((resolve) => {
      const c = spawn(bin, ["--version"], { stdio: "ignore" });
      c.on("error", () => resolve(false));
      c.on("close", () => resolve(true));
    });
  const [claude, agy] = await Promise.all([check(config.claudeBin), check(config.agyBin)]);
  return { claude, agy };
}

/** Limitador de concorrência simples. */
export function limiter(max: number) {
  let active = 0;
  const queue: (() => void)[] = [];
  return async function run<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((r) => queue.push(r));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      queue.shift()?.();
    }
  };
}
