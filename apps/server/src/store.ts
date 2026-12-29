import fs from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_SETTINGS,
  type Card,
  type Outline,
  type PaperMeta,
  type PaperState,
  type QuizQuestion,
  type Settings,
} from "@etp/shared";
import { config } from "./config.ts";

const papersDir = () => path.join(config.dataDir, "papers");
export const paperDir = (id: string) => {
  if (!/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error(`id inválido: ${id}`);
  return path.join(papersDir(), id);
};
export const paperFile = (id: string, name: string) => path.join(paperDir(id), name);

async function readJson<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (e: any) {
    if (e?.code === "ENOENT") return undefined;
    throw e;
  }
}

/** Escrita atômica (tmp + rename) para não corromper JSON se o processo cair. */
async function writeJson(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}

export const store = {
  async init() {
    await fs.mkdir(papersDir(), { recursive: true });
  },

  async getSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...(await readJson<Partial<Settings>>(path.join(config.dataDir, "settings.json"))) };
  },
  async saveSettings(s: Partial<Settings>): Promise<Settings> {
    const merged = { ...(await this.getSettings()), ...s };
    await writeJson(path.join(config.dataDir, "settings.json"), merged);
    return merged;
  },

  async listPapers(): Promise<PaperMeta[]> {
    let ids: string[] = [];
    try {
      ids = await fs.readdir(papersDir());
    } catch {
      return [];
    }
    const metas = await Promise.all(ids.map((id) => readJson<PaperMeta>(path.join(papersDir(), id, "meta.json"))));
    return metas.filter((m): m is PaperMeta => !!m).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async exists(id: string) {
    try {
      await fs.access(paperFile(id, "meta.json"));
      return true;
    } catch {
      return false;
    }
  },

  getMeta: (id: string) => readJson<PaperMeta>(paperFile(id, "meta.json")),
  saveMeta: (meta: PaperMeta) => writeJson(paperFile(meta.id, "meta.json"), meta),
  async patchMeta(id: string, patch: Partial<PaperMeta>): Promise<PaperMeta> {
    const meta = await this.getMeta(id);
    if (!meta) throw new Error(`paper não encontrado: ${id}`);
    const next = { ...meta, ...patch };
    await this.saveMeta(next);
    return next;
  },

  getPages: async (id: string) => (await readJson<string[]>(paperFile(id, "pages.json"))) ?? [],
  savePages: (id: string, pages: string[]) => writeJson(paperFile(id, "pages.json"), pages),

  getOutline: (id: string) => readJson<Outline>(paperFile(id, "outline.json")),
  saveOutline: (id: string, o: Outline) => writeJson(paperFile(id, "outline.json"), o),

  getCards: async (id: string) => (await readJson<Card[]>(paperFile(id, "cards.json"))) ?? [],
  saveCards: (id: string, cards: Card[]) => writeJson(paperFile(id, "cards.json"), cards),

  getQuiz: (id: string) => readJson<QuizQuestion[]>(paperFile(id, "quiz.json")),
  saveQuiz: (id: string, q: QuizQuestion[]) => writeJson(paperFile(id, "quiz.json"), q),

  async getState(id: string): Promise<PaperState | undefined> {
    const meta = await this.getMeta(id);
    if (!meta) return undefined;
    const [outline, cards, quiz] = await Promise.all([this.getOutline(id), this.getCards(id), this.getQuiz(id)]);
    return { meta, outline, cards, quiz };
  },

  async deletePaper(id: string) {
    await fs.rm(paperDir(id), { recursive: true, force: true });
  },

  /** Apaga a explicação gerada (mantém o PDF e o texto). */
  async resetExplanation(id: string) {
    await Promise.all(
      ["outline.json", "cards.json", "quiz.json"].map((f) => fs.rm(paperFile(id, f), { force: true })),
    );
  },
};
