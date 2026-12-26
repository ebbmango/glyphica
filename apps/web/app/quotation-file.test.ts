import { describe, expect, it } from "vitest";

import { parseQuotation, type Quotation, QuotationFileError, repeatedNames } from "./quotation-file";
import { contractExample, type LooseJson } from "./test/contract-example";

/** A valid quotation, fresh each time, so that each test can break one thing in it. */
function example(): LooseJson {
  return {
    id: "3f8a1c5e-9b2d-4e7f-a6c1-0d5b8e4f2a97",
    tag: "wieger-002-urgent-frontier",
    attestation: {
      text: "邊事甚亟。",
      pinyin: ["bian1", "shi4", "shen4", "ji2", null],
      provenance: {
        source: { type: "classic", title: "Songshi", author: [] },
        label: "volume",
        locator: "412, Biography of Wang Deng",
      },
      link: "https://zh.wikisource.org/wiki/x",
    },
    translation: {
      text: "Affairs on the frontier were very urgent.",
      provenance: { source: { type: "webpage", title: "Glyphica", author: [] } },
    },
    mappings: [
      { zh: [[0, 1]], en: [[15, 23]] },
      { zh: [[1, 2]], en: [[0, 7]] },
      { zh: [[2, 3]], en: [[29, 33]] },
      { zh: [[3, 4]], en: [[34, 40]] },
    ],
    breaks: { sm: { zh: [2], en: [24] } },
  };
}

function problemOf(change: (quotation: LooseJson) => void): string {
  const quotation = example();
  change(quotation);
  try {
    parseQuotation(quotation, "x.json");
  } catch (error) {
    if (error instanceof QuotationFileError) return error.problem;
    throw error;
  }
  throw new Error("expected the quotation to be rejected");
}

function accepted(change: (quotation: LooseJson) => void): Quotation {
  const quotation = example();
  change(quotation);
  return parseQuotation(quotation, "x.json");
}

describe("parseQuotation", () => {
  it("accepts a valid quotation and returns it unchanged", () => {
    expect(parseQuotation(example(), "x.json")).toEqual(example());
  });

  it("accepts the contract's own example", () => {
    expect(parseQuotation(contractExample(), "x.json").tag).toBe("wieger-001-blocked-air");
  });

  it("names the file in the error", () => {
    expect(() => parseQuotation([], "wieger-002-x.json")).toThrow("wieger-002-x.json: the file must be an object");
  });

  it("rejects unknown keys", () => {
    expect(problemOf((q) => (q.formatVersion = 1))).toBe('the file has an unknown key "formatVersion"');
  });

  it("rejects an ID that is not a UUID and a tag that is not course, lesson and two words", () => {
    expect(problemOf((q) => (q.id = "L002H-Q02"))).toBe("id must be a lower-case UUID");
    for (const tag of ["urgent-frontier", "wieger-2-urgent", "wieger-002", "wieger-002-Urgent-Frontier", "wieger-002-urgent", "wieger-002-very-urgent-frontier"]) {
      expect(problemOf((q) => (q.tag = tag))).toMatch(/^tag must be a course, a lesson and two words/);
    }
  });
});

describe("mappings", () => {
  it("rejects ranges that share a character, in either language and in any order", () => {
    expect(problemOf((q) => (q.mappings[0].en = [[15, 23], [3, 14]]))).toBe("mappings overlap in en: [0, 7] and [3, 14]");
    expect(problemOf((q) => (q.mappings[3].zh = [[0, 1]]))).toBe("mappings overlap in zh: [0, 1] and [0, 1]");
  });

  it("finds a long range that covers a shorter one", () => {
    expect(problemOf((q) => (q.mappings = [{ zh: [[2, 3]], en: [[29, 33]] }, { zh: [[0, 1]], en: [[0, 40]] }]))).toBe(
      "mappings overlap in en: [0, 40] and [29, 33]",
    );
  });

  it("accepts ranges that only touch", () => {
    expect(accepted((q) => (q.mappings = example().mappings)).mappings.map((mapping) => mapping.zh)).toEqual([
      [[0, 1]],
      [[1, 2]],
      [[2, 3]],
      [[3, 4]],
    ]);
  });

  it("accepts words that no mapping covers, and several ranges on one side", () => {
    expect(accepted((q) => (q.mappings = [])).mappings).toEqual([]);
    expect(accepted((q) => (q.mappings[0].en = [[11, 14], [15, 23]])).mappings[0].en).toHaveLength(2);
  });

  it("rejects a mapping with an empty side", () => {
    expect(problemOf((q) => (q.mappings[0].en = []))).toBe("mappings[0].en must have at least one range");
    expect(problemOf((q) => (q.mappings[1].zh = []))).toBe("mappings[1].zh must have at least one range");
  });

  it("rejects ranges outside the text, empty ranges and malformed ones", () => {
    expect(problemOf((q) => (q.mappings[0].zh = [[4, 6]]))).toMatch(/^mappings\[0\]\.zh\[0\] falls outside the text/);
    expect(problemOf((q) => (q.mappings[0].zh = [[-1, 1]]))).toMatch(/falls outside the text/);
    expect(problemOf((q) => (q.mappings[0].zh = [[1, 1]]))).toBe("mappings[0].zh[0] must end after it starts");
    expect(problemOf((q) => (q.mappings[0].zh = [[0]]))).toMatch(/must be two whole numbers/);
    expect(problemOf((q) => (q.mappings[0].zh = [[0, 0.5]]))).toMatch(/must be two whole numbers/);
  });

  it("rejects a range that starts or ends with a space or punctuation, but not one with spaces inside", () => {
    expect(problemOf((q) => (q.mappings[3].en = [[34, 41]]))).toBe(
      'mappings[3].en[0] must not start or end with a space or punctuation ("urgent.")',
    );
    expect(problemOf((q) => (q.mappings[0].en = [[14, 23]]))).toMatch(/\(" frontier"\)$/);
    expect(accepted((q) => (q.mappings[0].en = [[11, 23]])).mappings[0].en).toEqual([[11, 23]]);
  });
});

describe("characters", () => {
  it("counts 𠃑 as one character", () => {
    const quotation = accepted((q) => {
      q.attestation.text = "𠃑上。";
      q.attestation.pinyin = [null, "shang4", null];
      q.mappings = [{ zh: [[1, 2]], en: [[0, 7]] }];
      q.breaks.sm.zh = [1];
    });
    expect([...quotation.attestation.text][1]).toBe("上");
    expect(quotation.attestation.pinyin).toHaveLength(3);
  });

  it("rejects pinyin that does not have one entry per character", () => {
    expect(problemOf((q) => q.attestation.pinyin.pop())).toBe("attestation.pinyin has 4 entries for 5 characters");
    expect(problemOf((q) => (q.attestation.pinyin[0] = ""))).toBe("attestation.pinyin[0] must be null or a non-empty string");
    expect(problemOf((q) => (q.attestation.pinyin[4] = "ji2"))).toBe(
      'attestation.pinyin[4] must be null, because "。" is punctuation',
    );
  });
});

describe("provenance", () => {
  it("rejects either text without a source", () => {
    expect(problemOf((q) => delete q.attestation.provenance)).toBe("attestation.provenance must be an object");
    expect(problemOf((q) => delete q.translation.provenance)).toBe("translation.provenance must be an object");
    expect(problemOf((q) => delete q.translation.provenance.source)).toBe("translation.provenance.source must be an object");
  });

  it("keeps the author, the date and the place", () => {
    const provenance = {
      source: { type: "book", title: "Shuowen Jiezi Xizhuan", author: ["Xu Kai"], date: "10th century" },
      label: "volume",
      locator: "35",
    };
    expect(accepted((q) => (q.attestation.provenance = provenance)).attestation.provenance).toEqual(provenance);
  });

  it("rejects an unknown type or label, a label without a locator and a bad link", () => {
    expect(problemOf((q) => (q.attestation.provenance.source.type = "scroll"))).toMatch(/source\.type must be one of/);
    expect(problemOf((q) => (q.attestation.provenance.label = "vol."))).toMatch(/provenance\.label must be one of/);
    expect(problemOf((q) => delete q.attestation.provenance.locator)).toBe(
      "attestation.provenance has a label but no locator",
    );
    expect(problemOf((q) => (q.attestation.link = "ctext.org/x"))).toBe(
      "attestation.link must be an absolute http or https URL",
    );
  });
});

describe("breaks", () => {
  it("requires sm, and lets a larger size give one language only", () => {
    expect(problemOf((q) => delete q.breaks.sm)).toBe("breaks.sm must be an object");
    expect(problemOf((q) => delete q.breaks.sm.en)).toBe("breaks.sm.en must be an array");
    expect(accepted((q) => (q.breaks.lg = { en: [] })).breaks).toEqual({ sm: { zh: [2], en: [24] }, lg: { en: [] } });
  });

  it("rejects a break outside the text or out of order", () => {
    expect(problemOf((q) => (q.breaks.sm.zh = [5]))).toBe("breaks.sm.zh[0] must fall between two characters of the text");
    expect(problemOf((q) => (q.breaks.md = { zh: [0] }))).toBe("breaks.md.zh[0] must fall between two characters of the text");
    expect(problemOf((q) => (q.breaks.sm.zh = [3, 2]))).toBe("breaks.sm.zh[1] must be larger than the position before it");
  });

  it("rejects a break inside an English word, but not inside a mapped phrase", () => {
    expect(problemOf((q) => (q.breaks.sm.en = [19]))).toBe('breaks.sm.en[0] splits a word between "n" and "t"');
    expect(accepted((q) => {
      q.mappings[0].en = [[11, 23]];
      q.breaks.sm.en = [15];
    }).breaks.sm.en).toEqual([15]);
  });

  it("allows a break between two Chinese characters inside a translation", () => {
    expect(accepted((q) => {
      q.translation.text = "Affairs 天地 end.";
      q.mappings = [];
      q.breaks.sm.en = [9];
    }).breaks.sm.en).toEqual([9]);
  });
});

describe("repeatedNames", () => {
  it("names the file that repeats an ID or a tag, and the file that had it first", () => {
    const first = parseQuotation(example(), "a.json");
    const other = { ...first, id: "00000000-0000-4000-8000-000000000000", tag: "wieger-002-other-name" };

    expect(repeatedNames(new Map([["a.json", first], ["b.json", other]]))).toEqual([]);
    expect(repeatedNames(new Map([["a.json", first], ["b.json", { ...other, tag: first.tag }]]))).toEqual([
      "b.json: repeats tag wieger-002-urgent-frontier of a.json",
    ]);
    expect(repeatedNames(new Map([["a.json", first], ["b.json", { ...other, id: first.id }]]))).toEqual([
      `b.json: repeats ID ${first.id} of a.json`,
    ]);
  });
});
