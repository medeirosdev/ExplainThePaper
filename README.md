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
```

1. **Ingestão.** Metadados e PDF do arXiv, ou um PDF enviado. O texto de cada página é extraído com
   pdf.js, sem dependências do sistema.
2. **Planejamento.** O agente lê o paper inteiro e devolve um outline estruturado
   (`--json-schema`): resumo em uma frase, TL;DR, pré-requisitos, conceitos com cores, glossário e
   as seções da explicação, cada uma com seu plano de cards.
3. **Geração.** Uma chamada por seção, em paralelo. A saída é validada e normalizada antes de chegar
   à interface, e cada seção concluída é salva em disco e transmitida via SSE.
4. **Leitura.** Os cards são renderizados com KaTeX, Mermaid, SVG sanitizado e iframes isolados.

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
    prompts/             guia de estilo e prompts de cada etapa
  web/               React + Vite
    src/components/      página inicial, leitor, PDF, painel de explicação
    src/cards/           renderizadores de cada tipo de card
packages/
  shared/            tipos, paleta e JSON Schemas usados pelos dois lados
```

**Pronto para desktop.** Um único processo serve a API e a interface compilada. Para virar aplicativo,
o servidor roda como *sidecar* de uma janela Tauri ou Electron. A interface usa caminhos relativos e
roteamento por hash, e a pasta de dados, a porta e o caminho dos CLIs são configuráveis.

**Segurança.**
- O servidor escuta apenas em `127.0.0.1` e recusa requisições de outras origens.
- Os agentes rodam sem ferramentas (`--tools ""`), sem acesso a arquivos ou shell.
- O SVG gerado passa por sanitização.
- Os widgets rodam em iframe com `sandbox` e uma CSP que bloqueia qualquer acesso à rede.

## Roadmap

Os próximos passos estão no [PLAN.md](PLAN.md). Entre eles:
- crítico visual que revisa cada ilustração a partir de um screenshot;
- cards no estilo Excalidraw;
- figuras do próprio paper anotadas;
- aplicativo desktop com Tauri.

## Contribuindo

Issues e pull requests são bem-vindos. Antes de abrir um PR, rode `npm run typecheck` e `npm test`. Para mudanças
na qualidade das explicações, inclua no PR um paper de exemplo e capturas dos cards antes e depois.
