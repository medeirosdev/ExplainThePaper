<div align="center">

<img src="docs/logo.svg" width="88" alt="ExplainThePaper" />

# ExplainThePaper

**Papers explicados em ilustrações.**

O paper fica à esquerda. À direita, um agente ilustra intuições, anota equações e monta exemplos
interativos, trecho por trecho.

<p>
  <img src="https://img.shields.io/badge/Claude_Code-CLI-D97757?style=flat-square" alt="Claude Code" />
  <img src="https://img.shields.io/badge/Antigravity-CLI-4285F4?style=flat-square" alt="Antigravity" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Node-20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node 20+" />
</p>

<a href="#começando">Começando</a>
&nbsp;&middot;&nbsp;
<a href="#usando">Usando</a>
&nbsp;&middot;&nbsp;
<a href="#como-funciona">Como funciona</a>
&nbsp;&middot;&nbsp;
<a href="#arquitetura">Arquitetura</a>
&nbsp;&middot;&nbsp;
<a href="PLAN.md">Roadmap</a>

<br />
<br />

<img src="docs/screenshots/landing.png" alt="Página inicial do ExplainThePaper" width="100%" />

</div>

<br />

## Por que

Ler um paper denso é lento porque a intuição quase nunca está escrita: ela fica na cabeça dos autores.
O ExplainThePaper usa o agente que você já tem instalado (Claude Code ou Antigravity) para reconstruir
essa intuição em forma visual, ao lado do texto original, sem tirar você do paper.

- **Sem API key.** O app chama o CLI em modo headless e usa a sua assinatura.
- **Local.** PDFs, explicações e configurações ficam na sua máquina.
- **Fiel ao paper.** Cada card aponta para o trecho exato que explica, e um clique o destaca no PDF.

<div align="center">
  <img src="docs/screenshots/reader.png" alt="Leitor com o PDF à esquerda e as explicações visuais à direita" width="100%" />
  <sub>Leitor: o PDF à esquerda; à direita, uma ilustração de intuição e a anatomia da equação, com as cores de cada conceito.</sub>
</div>

<br />

## Destaques

| | |
|---|---|
| **Intuição ilustrada** | Diagramas SVG e analogias que mostram a ideia antes da notação. |
| **Anatomia da equação** | Cada termo na cor do seu conceito, com uma frase explicando o que ele faz. |
| **Widgets interativos** | Pequenos simuladores com controles deslizantes, rodando num iframe isolado. |
| **Fluxo do método** | O pipeline do paper como diagrama Mermaid. |
| **Exemplos numéricos** | Contas pequenas, feitas à mão, que tornam o abstrato concreto. |
| **Cores consistentes** | Cada conceito ganha uma cor fixa, usada em todas as ilustrações e equações. |
| **Explique este trecho** | Selecione qualquer passagem do PDF, faça uma pergunta e ganhe cards novos na hora. |
| **Sincronia com o PDF** | O painel acompanha a página que você está lendo; os cards levam de volta ao trecho citado. |
| **Glossário e quiz** | Termos e símbolos explicados, e perguntas conceituais para testar o entendimento. |
| **Geração em streaming** | As seções aparecem conforme ficam prontas, com progresso e estimativa de tempo. |
| **Retomável** | Se a geração parar no meio, ela continua de onde parou. |
| **Refazer um card** | Peça para simplificar, dar outro exemplo, redesenhar ou transformar em widget, card a card. |
| **Modo apresentação** | Os cards viram slides em tela cheia, navegáveis pelo teclado. |
| **Exportar** | A explicação inteira vira um único arquivo HTML, com fontes embutidas, que abre offline. |
| **Atalhos de teclado** | `j`/`k` entre cards, `p` para apresentar, `e`/`g`/`q` para trocar de aba, `?` para ajuda. |

## Galeria

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/equation-example.png" alt="Anatomia da equação e exemplo numérico" />
      <p align="center"><sub><b>Anatomia da equação.</b> Cada termo na cor do seu conceito, seguido de uma conta feita à mão.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/multi-head.png" alt="Ilustração explicando multi-head attention" />
      <p align="center"><sub><b>Intuição ilustrada.</b> Oito cabeças de attention em paralelo, ao lado do trecho do paper.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/presenter.png" alt="Modo apresentação" />
      <p align="center"><sub><b>Modo apresentação.</b> Um card por vez, em tela cheia, para estudar ou apresentar o paper.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/quiz.png" alt="Quiz de compreensão" />
      <p align="center"><sub><b>Quiz.</b> Perguntas conceituais com distratores plausíveis e explicação de cada resposta.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/library.png" alt="Biblioteca com miniaturas" />
      <p align="center"><sub><b>Biblioteca.</b> Cada paper aparece com uma miniatura da primeira ilustração gerada.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/export.png" alt="Explicação exportada em HTML" />
      <p align="center"><sub><b>Exportação.</b> Um único HTML, que abre offline, para compartilhar a explicação.</sub></p>
    </td>
  </tr>
</table>

## Começando

**Requisitos**

- Node.js 20 ou mais recente
- Pelo menos um dos CLIs no `PATH`, já autenticado:
  [Claude Code](https://code.claude.com) (`claude`) ou Antigravity (`agy`)

**Instalação**

```bash
git clone git@github.com:medeirosdev/ExplainThePaper.git
cd ExplainThePaper
npm install
npm run build
npm start
```

Abra **http://localhost:4317**, cole um link do arXiv (ou arraste um PDF) e clique em
*Gerar explicação visual*.

**Desenvolvimento**

```bash
npm run dev            # backend em :4317 e Vite em :5173 (abra http://localhost:5173)
ETP_POLL=1 npm run dev # se o sistema acusar "ENOSPC: file watchers"
npm run typecheck
npm test
```

## Usando

1. **Importe um paper.** Cole um link ou ID do arXiv na página inicial, arraste um PDF para a janela,
   ou clique num dos exemplos.
2. **Gere a explicação.** Clique em *Gerar explicação visual*. Primeiro aparecem a visão geral e os
   conceitos com suas cores; depois as seções vão surgindo conforme ficam prontas. A barra no topo do
   painel mostra quantas estão prontas, quantas estão em andamento e quanto tempo falta.
3. **Leia lado a lado.** Com *seguir PDF* ligado, o painel acompanha a página que você está lendo.
   O botão `p. N` de cada card leva ao trecho correspondente e o destaca.
4. **Pergunte sobre um trecho.** Selecione qualquer passagem do PDF, escreva uma pergunta (opcional)
   e clique em *Explicar visualmente*. Os novos cards aparecem em *Suas perguntas*.
5. **Ajuste o que não ficou bom.** O ícone de varinha refaz um card ("simplifique", "outro exemplo",
   "redesenhe", "transforme em widget" ou uma instrução livre). O ícone de seta circular refaz a seção
   inteira.
6. **Compartilhe.** Apresente em tela cheia ou exporte tudo como um único arquivo HTML.

**Atalhos de teclado**

| Tecla | Ação |
|---|---|
| `j` / `k` | Próximo / anterior card |
| `p` | Modo apresentação (setas ou espaço para navegar, `Esc` para sair) |
| `e` / `g` / `q` | Abas Explicação, Glossário e Quiz |
| `?` | Mostra a ajuda de atalhos |

**Tempo de geração**

Medido com Claude Code no modelo padrão e três seções em paralelo:

| Etapa | Tempo típico |
|---|---|
| Planejamento (leitura do paper inteiro) | 1,5 a 2 min |
| Cada seção | 1 a 3,5 min (papers mais matemáticos levam mais) |
| Paper completo, 8 a 9 seções | 8 a 12 min |
| Quiz | cerca de 30 s |
| Refazer um card ou explicar um trecho | cerca de 1 min |

Para acelerar, use um modelo mais rápido em *Modelo das ilustrações* e mantenha o mais forte no
planner, ou aumente *Seções em paralelo*.

## Como funciona

```mermaid
flowchart LR
    A[arXiv ou PDF] --> B[Ingestão<br/>texto por página]
    B --> C[Planner<br/>lê o paper inteiro]
    C --> D{{Outline<br/>conceitos, cores,<br/>seções, plano de cards}}
    D --> E1[Seção 1]
    D --> E2[Seção 2]
    D --> E3[Seção N]
    E1 & E2 & E3 --> F[Cards validados]
    F -- SSE --> G[Interface]
    D --> H[Quiz]
    G -- trecho selecionado --> I[Explicar trecho]
    G -- instrução --> J[Refazer card]
    I & J --> F
```

1. **Ingestão.** Metadados e PDF do arXiv, ou um PDF enviado. O texto de cada página é extraído com
   pdf.js, sem dependências do sistema.
2. **Planejamento.** O agente lê o paper inteiro e devolve um outline estruturado
   (`--json-schema`): resumo em uma frase, TL;DR, pré-requisitos, conceitos com cores, glossário e
   as seções da explicação, cada uma com seu plano de cards.
3. **Geração.** Uma chamada por seção, em paralelo. A saída é validada e normalizada antes de chegar
   à interface, e cada seção concluída é salva em disco e transmitida via SSE.
4. **Leitura.** Os cards são renderizados com KaTeX, Mermaid, SVG sanitizado e iframes isolados.
5. **Interação.** Explicar um trecho e refazer um card são chamadas curtas ao agente, com o contexto
   das páginas ao redor e o mapa de cores do paper, para manter tudo consistente.

Os dois CLIs são chamados do mesmo jeito: `-p` (modo headless), `--output-format json` e
`--json-schema`, lendo o campo `structured_output` da resposta. O Claude recebe o prompt pelo stdin e
roda sem nenhuma ferramenta; o Antigravity lê o prompt de um arquivo na pasta do paper.

O estilo das explicações (tom, paleta, regras de layout das ilustrações e dos widgets) fica em
[`apps/server/prompts`](apps/server/prompts). Edite esses arquivos para mudar o resultado; em
desenvolvimento eles são relidos a cada geração.

## Configuração

Pela interface, em *Configurações*:

| Opção | Descrição |
|---|---|
| Agente | Claude Code ou Antigravity (o app detecta o que está instalado) |
| Modelo do planner | Modelo usado para ler e planejar. Vale usar o mais forte |
| Modelo das ilustrações | Modelo usado nas seções. Um modelo mais rápido reduz bastante o tempo |
| Profundidade | Intuitiva, graduação ou especialista |
| Idioma | Idioma das explicações |
| Seções em paralelo | Quantas seções são geradas ao mesmo tempo |

Por variáveis de ambiente:

| Variável | Padrão | Descrição |
|---|---|---|
| `ETP_PORT` | `4317` | Porta do servidor |
| `ETP_DATA_DIR` | `./data` | Onde ficam papers e explicações |
| `ETP_DESKTOP` | | Se definida, usa a pasta de dados padrão do sistema operacional |
| `ETP_CLAUDE_BIN` / `ETP_AGY_BIN` | `claude` / `agy` | Caminho dos CLIs |
| `ETP_AGENT_TIMEOUT_MS` | `1200000` | Tempo máximo de cada chamada ao agente |
| `ETP_MAX_PAPER_CHARS` | `250000` | Limite de texto enviado ao planner |

## Arquitetura

```
apps/
  server/            Node + Hono
    src/index.ts         rotas HTTP, SSE, arquivos estáticos, proteção de origem
    src/pipeline.ts      planner, seções em paralelo, quiz, perguntas, retomada
    src/agents/runner.ts adaptadores do claude e do agy (headless + structured output)
    src/ingest.ts        arXiv e upload, extração de texto com pdf.js
    src/store.ts         persistência em disco com escrita atômica
    src/*.test.ts        testes (node:test)
    prompts/             style.md (guia de estilo), planner, generator, ask, refine, quiz
  web/               React + Vite
    src/components/      página inicial, leitor, PDF, painel de explicação, apresentação
    src/cards/           renderizadores de cada tipo de card e menu de refazer
    src/lib/render.ts    markdown, KaTeX e sanitização
    src/lib/export.ts    exportação para HTML autocontido
packages/
  shared/            tipos, paleta e JSON Schemas usados pelos dois lados
docs/                logo e capturas de tela
```

**Dados.** Cada paper fica em `data/papers/<id>/` (ou em `ETP_DATA_DIR`):

| Arquivo | Conteúdo |
|---|---|
| `source.pdf` | PDF original |
| `pages.json` | texto extraído de cada página |
| `meta.json` | título, autores, status e progresso |
| `outline.json` | plano da explicação: conceitos, cores, glossário, seções |
| `cards.json` | todos os cards, em ordem de leitura |
| `quiz.json` | perguntas do quiz |
| `tasks/` | prompts enviados ao agente, úteis para depurar |

**API local.** O frontend conversa com o servidor por HTTP; a mesma API serve para scripts e para o
futuro app desktop.

| Método e rota | Função |
|---|---|
| `GET /api/papers` | Lista a biblioteca, com miniaturas |
| `POST /api/papers/arxiv` | Importa do arXiv (`{ "input": "1706.03762" }`) |
| `POST /api/papers/upload` | Importa um PDF (multipart, campo `file`) |
| `GET /api/papers/:id` | Estado completo de um paper |
| `GET /api/papers/:id/events` | Eventos em tempo real (SSE) |
| `POST /api/papers/:id/explain` | Gera ou continua a explicação (`{ "force": true }` refaz tudo) |
| `POST /api/papers/:id/cancel` | Interrompe a geração |
| `POST /api/papers/:id/ask` | Explica um trecho (`{ "quote", "page", "question" }`) |
| `POST /api/papers/:id/sections/:sid/regenerate` | Refaz uma seção |
| `POST /api/papers/:id/cards/:cid/refine` | Refaz um card (`{ "instruction" }`) |
| `DELETE /api/papers/:id/cards/:cid` | Remove um card |
| `GET` / `PUT /api/settings` | Lê e salva as configurações |

**Pronto para desktop.** Um único processo serve a API e a interface compilada. Para virar aplicativo,
o servidor roda como *sidecar* de uma janela Tauri ou Electron. A interface usa caminhos relativos e
roteamento por hash, e a pasta de dados, a porta e o caminho dos CLIs são configuráveis.

**Segurança.**
- O servidor escuta apenas em `127.0.0.1` e recusa requisições de outras origens.
- Os agentes rodam sem ferramentas (`--tools ""`), sem acesso a arquivos ou shell.
- O SVG gerado passa por sanitização.
- Os widgets rodam em iframe com `sandbox` e uma CSP que bloqueia qualquer acesso à rede.

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| `CLI "claude" não encontrado no PATH` | Instale o CLI ou aponte `ETP_CLAUDE_BIN` / `ETP_AGY_BIN` para o executável |
| `ENOSPC: System limit for number of file watchers` em `npm run dev` | Rode `ETP_POLL=1 npm run dev` ou aumente `fs.inotify.max_user_watches` |
| "Não consegui extrair texto do PDF" | O PDF é escaneado (só imagem). OCR ainda não é suportado |
| A interface não mudou depois de atualizar | Recarregue com Ctrl+Shift+R uma vez |
| Uma seção falhou | Clique na seta circular da seção para refazê-la; as outras não são afetadas |
| A geração parou no meio | Abra o paper e clique em *Continuar geração*; ela retoma de onde parou |

## Roadmap

Os próximos passos estão no [PLAN.md](PLAN.md). Entre eles:
- crítico visual que revisa cada ilustração a partir de um screenshot;
- cards no estilo Excalidraw;
- figuras do próprio paper anotadas;
- aplicativo desktop com Tauri.

## Contribuindo

Issues e pull requests são bem-vindos. Antes de abrir um PR, rode `npm run typecheck` e `npm test`. Para mudanças
na qualidade das explicações, inclua no PR um paper de exemplo e capturas dos cards antes e depois.
