import { describe, expect, it } from "vitest";

import { formatQuotation, type Quotation, type Range } from "../../quotation-file";
import { lessonSources } from "../../test/lesson-sources";
import { quotationByTag, quotations } from "./index";

// Every file passed the checks when ./index loaded. What remains to guard here
// is the content itself, the layout, and that files and lessons agree.
const files = import.meta.glob<string>("./*.json", { eager: true, query: "?raw", import: "default" });

/** The pieces of `text` that `ranges` cover, counted by whole characters. */
function pieces(text: string, ranges: Range[]): string[] {
  return ranges.map(([start, end]) => [...text].slice(start, end).join(""));
}

/** Every mapping of a quotation as [Chinese pieces, English pieces]. */
function mappedWords({ attestation, translation, mappings }: Quotation): [string[], string[]][] {
  return mappings.map(({ zh, en }) => [pieces(attestation.text, zh), pieces(translation.text, en)]);
}

describe("the committed quotations", () => {
  it("has a file for every tag the lessons use, and a lesson for every file", () => {
    const used = new Set(
      Array.from(lessonSources().values()).flatMap((mdx) => Array.from(mdx.matchAll(/<Quote tag="([^"]+)"/g), (match) => match[1])),
    );
    expect([...used].sort()).toEqual([...quotations.keys()].sort());
    expect(used.size).toBe(28);
  });

  it.each([...quotations])("%s is named by its tag, laid out as the writer lays it out, and keeps its text", (tag, quotation) => {
    expect(files[`./${tag}.json`]).toBe(formatQuotation(quotation));
    expect({ attestation: quotation.attestation.text, translation: quotation.translation.text }).toMatchSnapshot();
  });

  it("maps 天子 to all of “the Son of Heaven”", () => {
    expect(mappedWords(quotationByTag("wieger-001-heaven-mandate"))).toContainEqual([["天子"], ["The", "Son", "of", "Heaven"]]);
  });

  it("maps 本 to “the” and “foundation”", () => {
    expect(mappedWords(quotationByTag("wieger-001-one-foundation"))).toContainEqual([["本"], ["the", "foundation"]]);
  });

  it("counts 𠃑 as one character, and gives it no pinyin", () => {
    const { attestation, mappings } = quotationByTag("wieger-001-blocked-air");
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
