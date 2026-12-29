import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");

/** Pasta de dados padrão por SO (usada quando empacotado como desktop). */
function defaultUserDataDir(): string {
  const home = os.homedir();
  if (process.platform === "win32") return path.join(process.env.APPDATA ?? home, "ExplainThePaper");
  if (process.platform === "darwin") return path.join(home, "Library", "Application Support", "ExplainThePaper");
  return path.join(process.env.XDG_DATA_HOME ?? path.join(home, ".local", "share"), "ExplainThePaper");
}

/**
 * Tudo configurável por variável de ambiente, para que o app desktop (Tauri/Electron)
 * possa iniciar este servidor como sidecar apontando para os próprios diretórios.
 */
export const config = {
  port: Number(process.env.ETP_PORT ?? 4317),
  host: process.env.ETP_HOST ?? "127.0.0.1",
  dataDir: process.env.ETP_DATA_DIR ?? (process.env.ETP_DESKTOP ? defaultUserDataDir() : path.join(repoRoot, "data")),
  webDist: process.env.ETP_WEB_DIST ?? path.join(repoRoot, "apps", "web", "dist"),
  promptsDir: process.env.ETP_PROMPTS_DIR ?? path.resolve(here, "..", "prompts"),
  claudeBin: process.env.ETP_CLAUDE_BIN ?? "claude",
  agyBin: process.env.ETP_AGY_BIN ?? "agy",
  /** Tempo máximo de uma chamada de agente. */
  agentTimeoutMs: Number(process.env.ETP_AGENT_TIMEOUT_MS ?? 20 * 60 * 1000),
  /** Limite de caracteres do texto do paper enviado ao planner. */
  maxPaperChars: Number(process.env.ETP_MAX_PAPER_CHARS ?? 250_000),
};
