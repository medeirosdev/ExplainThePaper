import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArxivId } from "./ingest.ts";

test("parseArxivId reconhece IDs e URLs do arXiv", () => {
  const cases: [string, string | undefined][] = [
    ["1706.03762", "1706.03762"],
    ["1706.03762v7", "1706.03762v7"],
    ["arXiv:2006.11239", "2006.11239"],
    ["https://arxiv.org/abs/1706.03762", "1706.03762"],
    ["https://arxiv.org/pdf/1706.03762v5", "1706.03762v5"],
    ["https://arxiv.org/pdf/1706.03762.pdf", "1706.03762"],
    ["https://arxiv.org/abs/2010.11929?context=cs", "2010.11929"],
    ["https://arxiv.org/html/2401.00001v1#S2", "2401.00001v1"],
    ["hep-th/9901001", "hep-th/9901001"],
    ["  1512.03385  ", "1512.03385"],
    ["attention is all you need", undefined],
    ["https://example.com/paper.pdf", undefined],
  ];
  for (const [input, expected] of cases) assert.equal(parseArxivId(input), expected, input);
});
