{{style}}

---

# Your task: plan the visual explanation of this paper

Read the whole paper below and produce a structured plan (the JSON schema is enforced).

- `title`: the paper's title. `oneSentence`: the paper in one sentence a smart friend would understand.
- `tldr`: 3–5 bullets with the key contributions/results (faithful to the paper, include key numbers).
- `whyItMatters`: 2–3 sentences of context: what problem, why it was hard, what changed.
- `prerequisites`: 3–6 concepts the reader should know beforehand (short phrases).
- `concepts`: the 4–8 central concepts/quantities of the paper. `id` in kebab-case, a distinct `color` per concept
  (each palette color used at most once), `definition` in one sentence. These colors will be used everywhere.
- `glossary`: 6–15 terms/symbols/acronyms a reader may not know, with one-sentence definitions.
- `sections`: 4–9 sections that follow the paper's *logical story* (not necessarily its headings): merge tiny
  sections, skip references/acknowledgments, include appendix material only if essential.
  - `id` kebab-case and unique, `title` short and inviting (e.g. "The bottleneck of recurrence"),
    `pages`: the 1-indexed pages this section covers, `summary`: 1–2 sentences.
  - `cardPlans`: 2–4 cards per section, each with a `type` and a concrete `idea` describing exactly what the
    visual shows (e.g. "svg: two timelines side by side, RNN processes tokens one by one vs. transformer all at
    once, with arrows showing dependency length"). Vary the types. The first section must open with an `svg`
    "big picture" card showing the problem and the core idea. Include at least one `equation` card for each key
    equation, at least one `widget` overall where an interactive toy truly builds intuition, and an `example` card
    where a concrete calculation helps. Last section: results + limitations.

# Paper
Title: {{title}}
Authors: {{authors}}

{{paper}}
