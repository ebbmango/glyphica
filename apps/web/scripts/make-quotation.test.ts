import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { parseQuotationFile, type QuotationFile } from "../app/quotation-file";
import { quotationFromNote } from "./make-quotation";

const directory = join(import.meta.dirname, "../app/content/quotes");
const committed = readdirSync(directory).filter((name) => /^L.*\.json$/.test(name));

/** The quotation with positions for IDs, since only the IDs may differ between two makers. */
function content(file: QuotationFile) {
  const source = new Map(file.attestation.tokens.map((token, index) => [token.id, index]));
  const target = new Map(file.translation.tokens.map((token, index) => [token.id, index]));
  const positions = (ids: number[], of: Map<number, number>) => ids.map((id) => of.get(id)!).sort((a, b) => a - b);
  return {
    ...file,
    attestation: file.attestation.tokens.map(({ text, type, pinyin }) => ({ text, type, pinyin })),
    translation: file.translation.tokens.map(({ text, type }) => ({ text, type })),
    alignment: {
      breaks: file.alignment.breaks,
      mappings: file.alignment.mappings
        .map((mapping) => JSON.stringify([positions(mapping.sourceTokenIds, source), positions(mapping.targetTokenIds, target)]))
        .sort(),
    },
  };
}

/** Writes the note that should give this quotation back. */
function noteOf(name: string, file: QuotationFile): string {
  const lines = (tokens: { text: string }[], breaks: number[]) =>
    [0, ...breaks].map((start, index) => tokens.slice(start, breaks[index]).map((token) => token.text).join("").trim()).join("\n");
  const bare = (text: string) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") || text;
  const place = (tokens: { id: number; text: string }[], id: number) => {
    const token = tokens.find((each) => each.id === id)!;
    return `${bare(token.text)}#${tokens.filter((each) => bare(each.text) === bare(token.text)).indexOf(token) + 1}`;
  };
  return [
    `name: ${name}`,
    `provenance: ${file.provenance}`,
    ...(file.sourceDetails ? [`details: ${file.sourceDetails}`] : []),
    ...(file.sourceLink ? [`link: ${file.sourceLink}`] : []),
    "zh:",
    lines(file.attestation.tokens, file.alignment.breaks.attestation),
    "en:",
    lines(file.translation.tokens, file.alignment.breaks.translation),
    `pinyin: ${file.attestation.tokens.filter((token) => token.type === "character").map((token) => token.pinyin ?? "-").join(" ")}`,
    "match:",
    ...file.alignment.mappings.map(
      (mapping) =>
        `${mapping.sourceTokenIds.map((id) => place(file.attestation.tokens, id)).join("+")}=${mapping.targetTokenIds.map((id) => place(file.translation.tokens, id)).join(" … ").replace(/#\d+ … -#\d+ … /g, "-")}`,
    ),
  ].join("\n");
}

describe("quotationFromNote", () => {
  it.each(committed)("makes %s again from a note of it", (fileName) => {
    const name = fileName.replace(/\.json$/, "");
    const file = parseQuotationFile(JSON.parse(readFileSync(join(directory, fileName), "utf8")), fileName);
    expect(content(quotationFromNote(noteOf(name, file)).file)).toEqual(content(file));
  });

  const note = (match: string) =>
    `name: L999A-Q01-test\nprovenance: Test\nzh:\n天地之天\nen:\nHeaven, earth's Heaven\nof old\npinyin: tian1 di4 zhi1 tian1\nmatch:\n${match}`;

  it("takes a repeated character in order, joins words, and leaves unmatched characters without pinyin", () => {
    const { file } = quotationFromNote(note("天=Heaven#1; 天=Heaven#2 … old; 地=earth's"));
    expect(file.alignment.mappings.map((mapping) => [mapping.sourceTokenIds, mapping.targetTokenIds])).toEqual([[[0], [0]], [[3], [4, 8]], [[1], [2]]]);
    expect(file.alignment.breaks).toEqual({ attestation: [], translation: [6] });
    expect(file.attestation.tokens[2]).not.toHaveProperty("pinyin");
  });

  it("lights the hyphen of a hyphenated word with the word", () => {
    const { file } = quotationFromNote(note("天=Heaven").replace("Heaven, earth's Heaven\nof old", "The sky-high Heaven").replace("天=Heaven", "天=The sky-high"));
    expect(file.alignment.mappings[0].targetTokenIds.map((id) => file.translation.tokens[id].text)).toEqual(["The", "sky", "-", "high"]);
  });

  it("refuses a match it cannot place for certain", () => {
    expect(() => quotationFromNote(note("天=Heaven"))).toThrow("occurs 2 times");
    expect(() => quotationFromNote(note("天=sky"))).toThrow("not in the text");
    expect(() => quotationFromNote(note("天=Heaven#1; 地=Heaven#1"))).toThrow("already matched");
    expect(() => quotationFromNote(note("天 Heaven#1"))).toThrow("is not written");
  });
});
