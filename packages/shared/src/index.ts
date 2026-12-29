// Tipos e JSON Schemas compartilhados entre server e web.

export type AgentKind = "claude" | "agy";
export type Depth = "intuitive" | "undergrad" | "expert";
export type CardType = "note" | "svg" | "mermaid" | "equation" | "widget" | "example";

/** Paleta fixa: cada conceito do paper recebe uma destas cores e ela se repete em tudo. */
export const PALETTE = {
  blue: "#5B9BFF",
  orange: "#FF9F43",
  green: "#3DDC97",
  pink: "#FF6B9D",
  yellow: "#FFD166",
  purple: "#B38CFF",
  teal: "#2EC4D6",
  red: "#FF6B6B",
} as const;
export type PaletteColor = keyof typeof PALETTE;

export interface Settings {
  agent: AgentKind;
  /** Modelo do planner (precisa ser forte). Vazio = padrão do CLI. */
  plannerModel: string;
  /** Modelo dos geradores de cards. Vazio = padrão do CLI. */
  generatorModel: string;
  language: string; // ex: "Português (Brasil)"
  depth: Depth;
  concurrency: number;
}

export const DEFAULT_SETTINGS: Settings = {
  agent: "claude",
  plannerModel: "",
  generatorModel: "",
  language: "Português (Brasil)",
  depth: "undergrad",
  concurrency: 3,
};

export type PaperStatus =
  | "ingesting"
  | "ready" // ingerido, ainda sem explicação
  | "planning"
  | "generating"
  | "done"
  | "error";

export interface PaperMeta {
  id: string;
  title: string;
  authors: string[];
  abstract?: string;
  arxivId?: string;
  numPages: number;
  createdAt: string;
  status: PaperStatus;
  error?: string;
  /** Seções concluídas / total (durante a geração). */
  progress?: { done: number; total: number };
  /** Quando a fase atual (planning/generating) começou (ISO). */
  phaseStartedAt?: string;
}

export type SectionStatus = "queued" | "running" | "done" | "error";

export interface SectionLive {
  status: SectionStatus;
  /** ms epoch de quando começou a ser desenhada */
  startedAt?: number;
  error?: string;
}

/** Item da biblioteca: meta + prévia (primeiro desenho SVG gerado). */
export interface PaperListItem extends PaperMeta {
  cardCount: number;
  preview?: string;
}

export interface Concept {
  id: string;
  name: string;
  color: PaletteColor;
  definition: string;
}

export interface CardPlan {
  type: CardType;
  idea: string;
}

export interface SectionPlan {
  id: string;
  title: string;
  pages: number[];
  summary: string;
  cardPlans: CardPlan[];
}

export interface GlossaryEntry {
  term: string;
  definition: string;
}

export interface Outline {
  title: string;
  oneSentence: string;
  tldr: string[];
  whyItMatters: string;
  prerequisites: string[];
  concepts: Concept[];
  glossary: GlossaryEntry[];
  sections: SectionPlan[];
}

export interface Anchor {
  page: number;
  quote: string;
}

export interface EquationTerm {
  tex: string;
  color: PaletteColor;
  meaning: string;
}

export interface Card {
  id: string;
  sectionId: string;
  type: CardType;
  title: string;
  caption: string;
  anchor?: Anchor;
  /** markdown (note/example) — pode conter $math$ */
  body?: string;
  svg?: string;
  mermaid?: string;
  equation?: { latex: string; terms: EquationTerm[] };
  /** HTML+JS autocontido, roda num iframe sandbox */
  widgetHtml?: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface PaperState {
  meta: PaperMeta;
  outline?: Outline;
  cards: Card[];
  quiz?: QuizQuestion[];
  /** Estado ao vivo das seções (só existe enquanto o servidor está gerando). */
  live?: Record<string, SectionLive>;
}

/** Eventos enviados por SSE ao frontend. */
export type StreamEvent =
  | { type: "snapshot"; state: PaperState }
  | { type: "meta"; meta: PaperMeta }
  | { type: "outline"; outline: Outline }
  | { type: "cards"; sectionId: string; cards: Card[] }
  | ({ type: "section_status"; sectionId: string } & SectionLive)
  | { type: "quiz"; quiz: QuizQuestion[] }
  | { type: "card_busy"; cardId: string; busy: boolean; error?: string }
  | { type: "log"; message: string };

// ---------------------------------------------------------------------------
// JSON Schemas (structured output dos CLIs). Mantidos simples (sem oneOf)
// para funcionar tanto no Claude quanto no Antigravity.

const colorEnum = Object.keys(PALETTE);
const cardTypeEnum: CardType[] = ["note", "svg", "mermaid", "equation", "widget", "example"];

export const OUTLINE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    oneSentence: { type: "string" },
    tldr: { type: "array", items: { type: "string" } },
    whyItMatters: { type: "string" },
    prerequisites: { type: "array", items: { type: "string" } },
    concepts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          color: { type: "string", enum: colorEnum },
          definition: { type: "string" },
        },
        required: ["id", "name", "color", "definition"],
      },
    },
    glossary: {
      type: "array",
      items: {
        type: "object",
        properties: { term: { type: "string" }, definition: { type: "string" } },
        required: ["term", "definition"],
      },
    },
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          pages: { type: "array", items: { type: "integer" } },
          summary: { type: "string" },
          cardPlans: {
            type: "array",
            items: {
              type: "object",
              properties: {
                type: { type: "string", enum: cardTypeEnum },
                idea: { type: "string" },
              },
              required: ["type", "idea"],
            },
          },
        },
        required: ["id", "title", "pages", "summary", "cardPlans"],
      },
    },
  },
  required: ["title", "oneSentence", "tldr", "whyItMatters", "prerequisites", "concepts", "glossary", "sections"],
} as const;

const cardSchema = {
  type: "object",
  properties: {
    type: { type: "string", enum: cardTypeEnum },
    title: { type: "string" },
    caption: { type: "string" },
    anchor: {
      type: "object",
      properties: { page: { type: "integer" }, quote: { type: "string" } },
      required: ["page", "quote"],
    },
    body: { type: "string" },
    svg: { type: "string" },
    mermaid: { type: "string" },
    equation: {
      type: "object",
      properties: {
        latex: { type: "string" },
        terms: {
          type: "array",
          items: {
            type: "object",
            properties: {
              tex: { type: "string" },
              color: { type: "string", enum: colorEnum },
              meaning: { type: "string" },
            },
            required: ["tex", "color", "meaning"],
          },
        },
      },
      required: ["latex", "terms"],
    },
    widgetHtml: { type: "string" },
  },
  required: ["type", "title", "caption"],
} as const;

export const CARDS_SCHEMA = {
  type: "object",
  properties: { cards: { type: "array", items: cardSchema } },
  required: ["cards"],
} as const;

export const QUIZ_SCHEMA = {
  type: "object",
  properties: {
    quiz: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          answerIndex: { type: "integer" },
          explanation: { type: "string" },
        },
        required: ["question", "options", "answerIndex", "explanation"],
      },
    },
  },
  required: ["quiz"],
} as const;
