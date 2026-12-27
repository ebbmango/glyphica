import { describe, expect, it } from "vitest";

import { breakSizes, cutIntoPieces } from "./quotation-pieces";

const shown = (...parameters: Parameters<typeof cutIntoPieces>) =>
  cutIntoPieces(...parameters).map(({ kind, mapping, text }) => [text, kind, mapping]);

describe("cutIntoPieces", () => {
  it("cuts at the edges of the mapped ranges and between words and gaps", () => {
    expect(shown("One is, the root.", [[[0, 3]], [[8, 11], [12, 16]]])).toEqual([
      ["One", "latin", 0],
      [" ", "gap", undefined],
      ["is", "latin", undefined],
      [", ", "gap", undefined],
      ["the", "latin", 1],
      [" ", "gap", undefined],
      ["root", "latin", 1],
      [".", "gap", undefined],
    ]);
  });

  it("keeps the spaces and punctuation inside a mapped range with it", () => {
    expect(shown("one's own", [[[0, 9]]])).toEqual([["one's own", "latin", 0]]);
  });

  it("keeps two mappings that touch apart", () => {
    expect(shown("天地", [[[0, 1]], [[1, 2]]])).toEqual([["天", "chinese", 0], ["地", "chinese", 1]]);
  });

  it("cuts at line breaks and counts 𠃑 as one character", () => {
    expect(cutIntoPieces("𠃑上下", [], [2])).toEqual([
      { start: 0, text: "𠃑上", kind: "chinese" },
      { start: 2, text: "下", kind: "chinese" },
    ]);
  });

  it("loses no character", () => {
    const text = "天 is the highest. It is “high”, one's own.";
    expect(cutIntoPieces(text, [[[0, 1]], [[9, 16]]], [18]).map((piece) => piece.text).join("")).toBe(text);
  });
});

describe("breakSizes", () => {
  it("uses the small screen's breaks everywhere when there are no others", () => {
    expect([...breakSizes({ sm: { zh: [3], en: [] } }, "zh")]).toEqual([[3, ["sm", "md", "lg", "xl"]]]);
  });

  it("replaces them from the size that has its own, for that language only", () => {
    const breaks = { sm: { zh: [3], en: [5] }, lg: { zh: [6] } };
    expect([...breakSizes(breaks, "zh")]).toEqual([[3, ["sm", "md"]], [6, ["lg", "xl"]]]);
    expect([...breakSizes(breaks, "en")]).toEqual([[5, ["sm", "md", "lg", "xl"]]]);
  });

  it("reads an empty list as no breaks", () => {
    expect([...breakSizes({ sm: { zh: [3], en: [] }, md: { zh: [] } }, "zh")]).toEqual([[3, ["sm"]]]);
  });
});
