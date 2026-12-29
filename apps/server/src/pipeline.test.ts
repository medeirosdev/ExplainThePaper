import assert from "node:assert/strict";
import { test } from "node:test";
import type { Card, Outline } from "@etp/shared";
import { fill, normalizeCards, normalizeOutline, pagesText } from "./pipeline.ts";

test("fill substitui só as variáveis conhecidas", () => {
  assert.equal(fill("Olá {{nome}}, {{x}}", { nome: "Ana" }), "Olá Ana, {{x}}");
});

test("pagesText numera páginas e respeita o limite", () => {
  const pages = ["um", "dois", "três"];
  const out = pagesText(pages, [1, 3], 10_000);
  assert.match(out, /=== Page 1 ===\num/);
  assert.match(out, /=== Page 3 ===\ntrês/);
  assert.doesNotMatch(out, /Page 2/);
  assert.match(pagesText(pages, [1, 2, 3], 25), /truncated/);
});

test("normalizeOutline corrige ids, cores e páginas inválidas", () => {
  const raw = {
    title: "T",
    oneSentence: "s",
    tldr: ["a"],
    whyItMatters: "w",
    prerequisites: [],
    glossary: [],
    concepts: [{ id: "Query Vector", name: "Query", color: "magenta", definition: "d" }],
    sections: [
      { id: "Intro!", title: "Intro", pages: [0, 2, 2, 99], summary: "", cardPlans: [] },
      { id: "intro", title: "Intro de novo", pages: [3, 1], summary: "", cardPlans: [] },
      { id: "ask", title: "Reservado", pages: [], summary: "", cardPlans: [] },
    ],
  } as unknown as Outline;
  const o = normalizeOutline(raw, 5);
  assert.equal(o.concepts[0].id, "query-vector");
  assert.equal(o.concepts[0].color, "blue"); // cor inválida cai na paleta
  assert.deepEqual(o.sections.map((s) => s.id), ["intro", "intro-2", "ask-2"]); // únicos, sem colidir com "ask"
  assert.deepEqual(o.sections[0].pages, [2]); // fora do intervalo e duplicadas removidas
  assert.deepEqual(o.sections[1].pages, [1, 3]); // ordenadas
});

test("normalizeCards descarta cards sem conteúdo e atribui ids", () => {
  const raw = [
    { type: "svg", title: "ok", caption: "", svg: "<svg viewBox='0 0 1 1'></svg>" },
    { type: "svg", title: "sem svg", caption: "" },
    { type: "equation", title: "eq", caption: "", equation: { latex: "x^2", terms: [] } },
    { type: "widget", title: "vazio", caption: "", widgetHtml: "" },
    { type: "inventado", title: "?", caption: "" },
  ] as unknown as Card[];
  const cards = normalizeCards(raw, "sec");
  assert.deepEqual(cards.map((c) => c.title), ["ok", "eq"]);
  assert.ok(cards.every((c) => c.sectionId === "sec" && c.id.startsWith("sec-")));
  assert.notEqual(cards[0].id, cards[1].id);
});
