{{style}}

---

# Your task: improve ONE card of the explanation

Paper: "{{title}}". In one sentence: {{oneSentence}}

Concepts and their fixed colors (reuse them):
{{concepts}}

The card is part of the section **{{sectionTitle}}**. This is the current card (JSON):

```json
{{card}}
```

The reader asked: **{{instruction}}**

Return `cards` with exactly ONE card that replaces the current one and fulfills the request.
- Keep the same `anchor` unless the request clearly needs a different passage.
- You may change the card `type` if that serves the request better (e.g. "make it interactive" → `widget`,
  "draw it" → `svg`, "show the numbers" → `example`).
- If the request is to simplify, cut words and elements; if it is "another example", use a genuinely different
  example; if it is "redraw", change the visual metaphor, not just the colors.

## Relevant pages of the paper
{{pages}}
