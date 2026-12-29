{{style}}

---

# Your task: create the cards for ONE section of the explanation

The overall plan of the explanation (for context and consistency):

- Paper: {{title}}
- In one sentence: {{oneSentence}}
- Concepts and their fixed colors:
{{concepts}}
- All sections: {{sectionList}}

## Section to produce now
- id: `{{sectionId}}` · title: **{{sectionTitle}}**
- summary: {{sectionSummary}}
- planned cards (follow this plan; you may refine an idea if it makes the explanation clearly better):
{{cardPlans}}

Return `cards` in reading order. Fill only the fields relevant to each card type (`body` for note/example,
`svg`, `mermaid`, `equation`, `widgetHtml`). Every card needs `title` (≤ 8 words), `caption` and `anchor`.
Before finishing, mentally render each SVG/diagram and fix overlaps, clipped text and wrong colors.

## Relevant pages of the paper
{{pages}}
