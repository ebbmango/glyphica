import { describe, expect, it } from "vitest";

import { formatQuotation, parseQuotation, type Quotation, type Range, repeatedNames } from "../../quotation-file";

const files = import.meta.glob<string>("./*.json", { eager: true, query: "?raw", import: "default" });
const quotations = new Map<string, Quotation>(
  Object.entries(files).map(([path, text]) => [path, parseQuotation(JSON.parse(text), path)]),
);

function quotation(tag: string): Quotation {
  return quotations.get(`./${tag}.json`)!;
}

/** The pieces of `text` that `ranges` cover, counted by whole characters. */
function pieces(text: string, ranges: Range[]): string[] {
  return ranges.map(([start, end]) => [...text].slice(start, end).join(""));
}

/** Every mapping of a quotation as [Chinese pieces, English pieces]. */
function mappedWords({ attestation, translation, mappings }: Quotation): [string[], string[]][] {
  return mappings.map(({ zh, en }) => [pieces(attestation.text, zh), pieces(translation.text, en)]);
}

describe("the committed quotations", () => {
  it("has the 28 quotations of Lessons 1 and 2, none repeating an ID or a tag", () => {
    expect(quotations.size).toBeGreaterThanOrEqual(28);
    expect(repeatedNames(quotations)).toEqual([]);
  });

  it.each([...quotations])("%s is named by its tag and laid out as the writer lays it out", (path, parsed) => {
    expect(path).toBe(`./${parsed.tag}.json`);
    expect(formatQuotation(parsed)).toBe(files[path]);
  });

  it("maps 天子 to all of “the Son of Heaven”", () => {
    expect(mappedWords(quotation("wieger-001-mandate-from-heaven"))).toContainEqual([["天子"], ["The", "Son", "of", "Heaven"]]);
  });

  it("maps 本 to “the” and “foundation”", () => {
    expect(mappedWords(quotation("wieger-001-one-foundation"))).toContainEqual([["本"], ["the", "foundation"]]);
  });

  it("counts 𠃑 as one character, and gives it no pinyin", () => {
    const { attestation, mappings } = quotation("wieger-001-blocked-breath");
    const position = [...attestation.text].indexOf("𠃑");

    expect(attestation.pinyin[position]).toBeNull();
    expect(mappings.flatMap(({ zh }) => zh)).toContainEqual([position, position + 1]);
    expect(attestation.pinyin[position + 1]).toBe("shang4");
  });

  it("gives every Chinese character but 𠃑 its pinyin", () => {
    const without = [...quotations.values()].flatMap(({ attestation }) =>
      [...attestation.text].filter((character, index) => /\p{Script=Han}/u.test(character) && !attestation.pinyin[index]),
    );
    expect(without).toEqual(["𠃑"]);
  });
});
