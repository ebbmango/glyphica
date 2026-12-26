import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { parseQuotation, type Quotation, type Range } from "../app/quotation-file";
import { quotationFromNote } from "./make-quotation";

const directory = join(import.meta.dirname, "../app/content/quotations");
const committed = readdirSync(directory).filter((name) => name.endsWith(".json"));

/** Writes the note that should give this quotation back. */
function noteOf({ attestation, breaks, mappings, tag, translation }: Quotation): string {
  const { label, locator, source } = attestation.provenance;
  const slice = (text: string, start: number, end?: number) => [...text].slice(start, end).join("");
  const lines = (text: string, positions: number[]) =>
    [0, ...positions].map((start, index) => slice(text, start, positions[index]).trim()).join("\n");
  /** The range's text with the number of its place, as "Heaven#2". */
  const place = (text: string, range: Range) => {
    // Written without the punctuation that touches it, which the script adds back.
    let [start, end] = range;
    while (/\p{P}/u.test(slice(text, start, start + 1))) start++;
    while (/\p{P}/u.test(slice(text, end - 1, end))) end--;
    const piece = slice(text, start, end);
    const isWord = (at: number) =>
      !/[\p{Script=Latin}\p{N}'’]/u.test(slice(text, at - 1, at)) && !/[\p{Script=Latin}\p{N}'’]/u.test(slice(text, at + end - start, at + end - start + 1));
    const starts = [...text].map((_, at) => at).filter((at) => slice(text, at, at + end - start) === piece && isWord(at));
    return `${piece}#${starts.indexOf(start) + 1}`;
  };
  return [
    `tag: ${tag}`,
    `source: ${source.title}`,
    ...(source.author.length > 0 ? [`author: ${source.author.join(", ")}`] : []),
    ...(locator ? [`place: ${[label, locator].filter(Boolean).join(" ")}`] : []),
    ...(attestation.link ? [`link: ${attestation.link}`] : []),
    "zh:",
    lines(attestation.text, breaks.sm.zh),
    "en:",
    lines(translation.text, breaks.sm.en),
    `pinyin: ${[...attestation.text].flatMap((character, index) => /\p{Script=Han}/u.test(character) ? [attestation.pinyin[index] ?? "-"] : []).join(" ")}`,
    "match:",
    ...mappings.map(({ zh, en }) =>
      `${zh.map((range) => place(attestation.text, range)).join("+")}=${en.map((range) => place(translation.text, range)).join(" … ")}`),
  ].join("\n");
}

describe("quotationFromNote", () => {
  it.each(committed)("makes %s again from a note of it, with a new ID", (name) => {
    const quotation = parseQuotation(JSON.parse(readFileSync(join(directory, name), "utf8")), name);
    const made = quotationFromNote(noteOf(quotation));

    expect(made.id).not.toBe(quotation.id);
    expect({ ...made, id: quotation.id }).toEqual(quotation);
  });

  const note = (match: string, en = "Heaven, earth's Heaven\nof old") =>
    `tag: test-999-two-words\nsource: Test\nzh:\n天地之天\nen:\n${en}\npinyin: tian1 di4 zhi1 tian1\nmatch:\n${match}`;

  it("takes a repeated character in order, and joins words that stand apart", () => {
    const quotation = quotationFromNote(note("天=Heaven#1; 天=Heaven#2 … old; 地=earth's"));
    expect(quotation.mappings).toEqual([
      { zh: [[0, 1]], en: [[0, 7]] },
      { zh: [[3, 4]], en: [[16, 22], [26, 29]] },
      { zh: [[1, 2]], en: [[8, 15]] },
    ]);
    expect(quotation.breaks).toEqual({ sm: { zh: [], en: [23] } });
  });

  it("gives an unmatched character its pinyin too", () => {
    expect(quotationFromNote(note("地=earth's")).attestation.pinyin).toEqual(["tian1", "di4", "zhi1", "tian1"]);
  });

  it("gives an English word the punctuation that touches it, on either side", () => {
    const made = quotationFromNote(note("天=sky; 地=earth", "The (sky), 地; “earth”."));
    expect(made.mappings.map(({ en }) => en)).toEqual([[[4, 10]], [[14, 22]]]);
  });

  it("keeps a hyphenated word in one piece", () => {
    expect(quotationFromNote(note("天=The sky-high", "The sky-high Heaven")).mappings[0].en).toEqual([[0, 3], [4, 12]]);
  });

  it("reads a place as its kind and its number, or as it is written", () => {
    const placed = (place: string) =>
      quotationFromNote(note("地=earth's").replace("source: Test", `source: Test\nauthor: Xu Kai, Li Shigu\nplace: ${place}`)).attestation.provenance;
    expect(placed("volume 35")).toEqual({
      source: { type: "classic", title: "Test", author: ["Xu Kai", "Li Shigu"] },
      label: "volume",
      locator: "35",
    });
    expect(placed("“Quli I”, §2")).toMatchObject({ locator: "“Quli I”, §2" });
    expect(placed("“Quli I”, §2")).not.toHaveProperty("label");
  });

  it("refuses a match it cannot place for certain", () => {
    expect(() => quotationFromNote(note("天=Heaven"))).toThrow("occurs 2 times");
    expect(() => quotationFromNote(note("天=sky"))).toThrow("not in the text");
    expect(() => quotationFromNote(note("天=earth"))).toThrow("not in the text");
    expect(() => quotationFromNote(note("天=Heaven#1; 地=Heaven#1"))).toThrow("already matched");
    expect(() => quotationFromNote(note("天 Heaven#1"))).toThrow("is not written");
  });
});
