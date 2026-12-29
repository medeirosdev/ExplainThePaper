# ExplainThePaper — Plano

O paper fica à esquerda. À direita, uma explicação **visual** que vai se montando em tempo real:
desenhos, intuições, equações anotadas, exemplos e widgets interativos. Quem gera é o Claude Code CLI
ou o Antigravity CLI (`agy`), sem API key, usando a assinatura do usuário.

Legenda: ✅ feito · 🔜 próximo · 💡 ideia futura

---

## 1. Arquitetura (web local, pronta para desktop)

```
┌───────────── Janela ─────────────┐        ┌─────────── Servidor local (Node) ───────────┐
│ navegador (localhost:4317)       │  HTTP  │ Hono · SSE · pipeline · adaptadores de CLI  │
│   ou                             │◀──────▶│ ingestão (pdf.js) · disco (ETP_DATA_DIR)    │
│ Tauri/Electron (webview)         │  SSE   │        │ spawn                              │
└──────────────────────────────────┘        │        ▼                                    │
                                            │  claude -p --json-schema … | agy -p …       │
                                            └─────────────────────────────────────────────┘
```

O que já deixa o app **pronto para desktop**:
- ✅ **Um processo só serve tudo**. O backend entrega a API e o frontend compilado. O app desktop só
  precisa iniciar o servidor como *sidecar* e abrir uma webview.
- ✅ **Tudo configurável por env**: porta, pasta de dados (`ETP_DESKTOP=1` usa a pasta padrão do SO),
  caminho dos CLIs e dos prompts.
- ✅ **Frontend sem suposições de navegador**:
  - `base: "./"` e roteamento por hash, então funciona em `tauri://`;
  - a URL da API é injetável (`window.__ETP_API__`);
  - não há `alert` nem `confirm`.
- ✅ **Sem dependências de sistema**: a extração de texto usa pdf.js em vez de poppler; fontes e KaTeX
  vêm embutidos e funcionam offline.
- ✅ **Segurança local**:
  - o servidor escuta só em `127.0.0.1`;
  - aceita somente as origens localhost e `tauri://`;
  - SVG passa pelo DOMPurify;
  - widgets rodam em iframe sandbox com CSP sem rede;
  - os CLIs rodam com `--tools ""`, sem acesso a arquivos nem shell.
- 🔜 **App desktop (Tauri 2)** em `apps/desktop`:
  - servidor compilado num binário (`bun build --compile` ou Node SEA) como sidecar;
  - porta livre escolhida na inicialização e passada à webview;
  - ícone na bandeja;
  - abrir `.pdf` com "Abrir com…", arrastar arquivos e atalhos de teclado;
  - auto-update.
- 💡 Electron como alternativa, caso seja preciso um Chromium idêntico em todos os SOs.

## 2. Pipeline de geração

1. ✅ **Ingestão**: arXiv (ID/URL → metadados da API + PDF) ou upload de PDF, com dedupe por hash e
   texto extraído por página.
2. ✅ **Planner**: lê o paper inteiro e devolve o outline estruturado:
   - uma frase-resumo, TL;DR, "por que importa" e pré-requisitos;
   - **conceitos com cor fixa**;
   - glossário;
   - seções, com o plano de cards de cada uma.
3. ✅ **Geradores por seção**, em paralelo com concorrência configurável. Cada seção concluída é salva
   e transmitida via SSE.
4. ✅ **Retomável**: se a geração for cancelada ou cair, continua das seções que faltam.
5. ✅ **Quiz** de compreensão (6 perguntas com explicação).
6. ✅ **"Explicar visualmente"**: o usuário seleciona um trecho no PDF (com pergunta opcional) e recebe
   1–3 cards novos.
7. ✅ Regenerar uma seção, apagar cards, "refazer tudo" com as novas configurações.
8. 🔜 **Crítico visual**: o Playwright renderiza cada card e tira screenshot, o LLM (com visão) aponta
   sobreposição, texto cortado ou cor errada, e o card é corrigido. É o loop Visualizer↔Critic do
   PaperBanana/PaperVizAgent.
9. 🔜 **Figuras do paper**: extrair as imagens do PDF e mandá-las ao gerador, para que ele
   "re-explique a Figura 2" com anotações.
10. 🔜 **Streaming card a card** via servidor MCP "canvas", com ferramentas `add_card` e
    `highlight_pdf`. Hoje o streaming é por seção.
11. 💡 Fonte LaTeX do arXiv como entrada, para ter as equações exatas em vez do texto extraído do PDF.
12. 💡 Cache por hash do prompt, para não pagar duas vezes pela mesma seção com as mesmas configurações.

## 3. Vocabulário visual (tipos de card)

| Tipo | Status | Para quê |
|---|---|---|
| `note` | ✅ | Ideia, contexto, conclusões. Markdown + KaTeX |
| `svg` | ✅ | Intuições, analogias, geometria, antes/depois |
| `mermaid` | ✅ | Pipeline do método, algoritmo, loop de treino |
| `equation` | ✅ | "Anatomia da equação": cada termo na cor do seu conceito, com legenda |
| `widget` | ✅ | Toy interativo ("e se eu mudar X?"), em iframe sandbox |
| `example` | ✅ | Conta pequena feita à mão, com tabelas |
| `excalidraw` | 🔜 | Desenho à mão editável (skeleton + auto-layout com elk), com o usuário podendo mexer |
| `d2` | 💡 | Arquiteturas grandes com layout melhor que o do Mermaid |
| `animation` | 💡 | Manim (offline → mp4) ou animação SVG/JS passo a passo |
| `image` | 💡 | Ilustração/metáfora gerada (Gemini "Nano Banana" via agy, PaperBanana) |
| `comparison` | 💡 | Tabela "este paper vs. trabalhos anteriores" |
| `timeline` | 💡 | Linha do tempo das ideias que levaram ao paper |

Regras de estilo (ver `apps/server/prompts/style.md`):
- uma ideia por card;
- intuição, depois exemplo, depois formalismo;
- legendas de no máximo 35 palavras;
- cor = significado, sempre;
- fidelidade ao paper (nada inventado);
- âncora com citação literal, para que o trecho possa ser destacado no PDF.

## 4. Features de leitura

- ✅ PDF com renderização preguiçosa, zoom, seleção de texto e destaque animado do trecho citado.
- ✅ **Sincronia**: clicar em `p. N` num card leva ao trecho no PDF, e o painel pode seguir a página
  atual do PDF ("seguir PDF").
- ✅ Visão geral: frase-resumo, TL;DR, por que importa, pré-requisitos e conceitos coloridos.
- ✅ Glossário com busca · quiz interativo · ampliar card · baixar card (svg/mmd/tex/html/md).
- ✅ Biblioteca com status, exemplos de um clique, arrastar e soltar PDF.
- ✅ Configurações:
  - agente (Claude/Antigravity, com detecção de instalação);
  - modelo do planner e modelo dos desenhos (separados);
  - idioma, profundidade (intuitiva/graduação/especialista) e concorrência.
- ✅ **Refazer card**: "simplifique", "outro exemplo", "redesenhe", "torne interativo" ou uma instrução livre.
- ✅ **Modo apresentação**: os cards viram slides em tela cheia, com navegação por teclado.
- ✅ **Exportar HTML** único, com fontes embutidas, que abre offline. 🔜 PDF "paper explicado" e Markdown/Obsidian.
- ✅ Atalhos: `j/k` entre cards, `p` apresentar, `e/g/q` abas, `?` ajuda.
- ✅ Página inicial com ilustração animada e biblioteca com miniaturas das ilustrações geradas.
- ✅ Progresso real da geração: seções em andamento e na fila, cronômetro e estimativa.
- ✅ Testes unitários (`npm test`) para ingestão e normalização da saída do LLM.
- 💡 **Narração** (TTS) de cada seção, no estilo podcast/vídeo explicativo.
- 💡 **Flashcards** (exportar para Anki) a partir do glossário e do quiz.
- 💡 **Mapa de pré-requisitos** (grafo) com links para explicações curtas de cada conceito.
- 💡 **Comparar dois papers** lado a lado (o que mudou, mesmas cores para conceitos equivalentes).
- 💡 **Papers relacionados** e citações-chave (Semantic Scholar/arXiv), com mini-explicação.
- 💡 Anotações e marca-texto do usuário salvos por paper · progresso de leitura.
- 💡 Tema claro e escolha do estilo visual ("quadro-negro", "caderno", "Distill").
- 💡 Modelos locais (Ollama) como terceiro adaptador, para uso offline.

## 5. Estrutura

```
apps/server/src
  index.ts          rotas HTTP, SSE, estáticos, proteção de origem
  pipeline.ts       planner → seções (paralelo) → quiz · ask · regenerate · retomada
  agents/runner.ts  adaptadores claude/agy (headless + structured output), limitador
  ingest.ts         arXiv + upload, extração com pdf.js
  store.ts          persistência em disco (JSON atômico)
apps/server/prompts style.md · planner.md · generator.md · ask.md · quiz.md
apps/web/src
  components/       Library · Reader · PdfPane · ExplainPane · SplitPane · SettingsDialog
  cards/            CardView + renderers (markdown, svg, mermaid, equação, widget)
  lib/render.ts     markdown+KaTeX, sanitização
packages/shared     tipos, paleta, JSON Schemas
apps/desktop        (🔜) Tauri
```

## 6. Próximos passos (em ordem)

1. **Qualidade visual**: rodar em 5 papers de áreas diferentes, revisar os cards e ajustar `style.md`
   com exemplos bons (*few-shot*).
2. **Crítico visual** com screenshot (Playwright), porque é o que mais aumenta a qualidade.
3. Card **Excalidraw**.
4. Figuras do paper anotadas.
5. **Tauri**: sidecar, ícones e instaladores (AppImage/deb, dmg, msi).
6. Streaming card a card via MCP e figuras do paper.

## 7. Riscos

| Risco | Mitigação |
|---|---|
| SVG feio ou sobreposto | Regras de layout no prompt, crítico com screenshot, Excalidraw/Mermaid com layout automático |
| Latência (cerca de 2 min por seção) | Paralelismo, streaming por seção, skeletons que mostram o que está sendo desenhado, cache |
| Limites da assinatura | Modelo forte só no planner, modelo rápido nos desenhos, retomada sem refazer o que já existe |
| Código gerado executando | DOMPurify, iframe sandbox sem `allow-same-origin`, CSP `default-src 'none'` |
| Mudanças nos CLIs | Adaptador isolado em `runner.ts`; os dois já suportam `-p` + `--json-schema` + `structured_output` |

## 8. Referências

- Excalidraw: [excalidraw-mcp (oficial)](https://github.com/excalidraw/excalidraw-mcp),
  yctimlin/mcp_excalidraw, maaker-ai/excalidraw-mcp, teamchong/drawmode
- PaperBanana / [google-research/papervizagent](https://github.com/google-research/papervizagent):
  Planner → Stylist → Visualizer → Critic
- kader-xai/LearningAIPapers (layout lado a lado) · Manimator (arXiv 2507.14306) · poloclub/transformer-explainer
- Ingestão: docling, marker, MinerU, GROBID
- [Claude Code headless](https://code.claude.com/docs/en/headless) · `agy -p --output-format json --json-schema`
