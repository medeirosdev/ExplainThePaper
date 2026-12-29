# ExplainThePaper

O paper à esquerda e, à direita, desenhos, intuições, equações anotadas, exemplos numéricos e
mini-widgets interativos que explicam o paper de forma **visual**. Quem gera tudo é o
**Claude Code CLI** ou o **Antigravity CLI** (`agy`), usando a sua própria assinatura, sem API key.

```
┌──────────────────────────────┬──────────────────────────────────────┐
│  PDF                         │  Visão geral · conceitos com cores   │
│                              │  1  O gargalo da recorrência         │
│  ████ trecho destacado ◀─────┼──   [intuição]  desenho SVG          │
│                              │     [equação]   termos coloridos     │
│  selecione → ✨ explicar      │     [interativo] slider de temperatura│
└──────────────────────────────┴──────────────────────────────────────┘
```

## Requisitos

- Node.js 20 ou mais recente
- `claude` (Claude Code) e/ou `agy` (Antigravity) no PATH, já autenticados

## Rodando

```bash
npm install
npm run build      # compila o frontend
npm start          # http://localhost:4317
```

Desenvolvimento, com hot reload no frontend:

```bash
npm run dev        # backend :4317 + Vite :5173 (abra http://localhost:5173)
# se aparecer "ENOSPC: System limit for number of file watchers":
ETP_POLL=1 npm run dev
```

## Como funciona

1. **Ingestão**: um ID/URL do arXiv (metadados + PDF) ou um PDF enviado. O texto de cada página é
   extraído com pdf.js.
2. **Planner**: o agente lê o paper inteiro e devolve um JSON estruturado (`--json-schema`) com:
   - TL;DR e conceitos-chave, cada um com uma **cor fixa**;
   - glossário;
   - seções e o plano de cards de cada uma.
3. **Geradores**: uma chamada por seção, em paralelo. Os cards são transmitidos para a UI por SSE
   conforme ficam prontos.
4. **Quiz** de compreensão no final.
5. **"Explicar visualmente"**: selecione um trecho no PDF (com uma pergunta opcional) e ganhe
   cards novos na hora.

Tipos de card: `note`, `svg`, `mermaid`, `equation` (KaTeX com os termos coloridos), `widget`
(HTML+JS em iframe sandbox sem rede) e `example`.

Todo o estilo das explicações fica em [`apps/server/prompts/`](apps/server/prompts). Edite esses
arquivos para ajustar o tom e o visual; em dev eles são relidos a cada geração.

## Estrutura

```
apps/server     API (Hono), SSE, adaptadores dos CLIs, pipeline, prompts
apps/web        React + Vite: biblioteca, leitor de PDF, painel de cards
packages/shared tipos e JSON Schemas compartilhados
data/           papers importados e explicações geradas (fora do git)
```

## Variáveis de ambiente

| Variável | Padrão | Uso |
|---|---|---|
| `ETP_PORT` | `4317` | porta do servidor |
| `ETP_DATA_DIR` | `./data` | onde ficam os papers |
| `ETP_DESKTOP` | — | se definida, usa a pasta de dados do SO |
| `ETP_CLAUDE_BIN` / `ETP_AGY_BIN` | `claude` / `agy` | caminho dos CLIs |
| `ETP_AGENT_TIMEOUT_MS` | 20 min | tempo máximo de cada chamada |

Veja o [PLAN.md](PLAN.md) para o roadmap (desktop com Tauri, Excalidraw, crítico visual, narração…).
