// One-time conversion of the token files in app/content/quotes to the new
// format in app/content/quotations (#110). Goes away with the old format.
//
//   node scripts/convert-quotations.ts

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { formatQuotation, parseQuotation, parseQuotationFile, type Provenance, type Range } from "../app/quotation-file.ts";

const from = resolve(import.meta.dirname, "../app/content/quotes");
const to = resolve(import.meta.dirname, "../app/content/quotations");

/** The characters the old files left without pinyin because no mapping covers them. */
const missingPinyin: Record<string, string> = { 也: "ye3", 者: "zhe3", 之: "zhi1", 惟: "wei2" };

/** What each old "details" line says, split into the author and the place. */
const details: Record<string, { author?: string; label?: Provenance["label"]; locator?: string }> = {
  "Wang Bi": { author: "Wang Bi" },
  "Zhu Junsheng": { author: "Zhu Junsheng" },
  "Dong Zhongshu": { author: "Dong Zhongshu" },
  "Duan Yucai": { author: "Duan Yucai" },
  "Li Shigu · vol. 25": { author: "Li Shigu", label: "volume", locator: "25" },
  "Xu Kai · vol. 35": { author: "Xu Kai", label: "volume", locator: "35" },
  "Kong Yingda’s subcommentary · vol. 27": { author: "Kong Yingda", label: "volume", locator: "27" },
  "Vol. 412, Biography of Wang Deng": { label: "volume", locator: "412, Biography of Wang Deng" },
  "“Bianwu” (Distinguishing Things)": { locator: "“Bianwu” (Distinguishing Things)" },
  "“Quli I” (Rules of Propriety I), §2": { locator: "“Quli I” (Rules of Propriety I), §2" },
};

type Token = { id: number; text: string };

/** Where each token starts, and after the last one, where the text ends. */
function startsOf(tokens: Token[]): number[] {
  const starts = [0];
  for (const token of tokens) starts.push(starts[starts.length - 1] + [...token.text].length);
  return starts;
}

/** The mapped tokens as ranges: tokens that touch become one range, and the punctuation around it is left out. */
function rangesOf(ids: number[], tokens: Token[]): Range[] {
  const starts = startsOf(tokens);
  const characters = tokens.flatMap((token) => [...token.text]);
  const ranges: Range[] = [];

  tokens.forEach((token, index) => {
    if (!ids.includes(token.id)) return;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === starts[index]) last[1] = starts[index + 1];
    else ranges.push([starts[index], starts[index + 1]]);
  });

  for (const range of ranges) {
    while (range[0] < range[1] && /\p{P}/u.test(characters[range[0]])) range[0]++;
    while (range[0] < range[1] && /\p{P}/u.test(characters[range[1] - 1])) range[1]--;
  }
  return ranges;
}

mkdirSync(to, { recursive: true });
for (const name of readdirSync(from).filter((file) => file.endsWith(".json")).sort()) {
  const old = parseQuotationFile(JSON.parse(readFileSync(resolve(from, name), "utf8")), name);
  const [, lesson, slug] = /^L(\d{3})[A-Z]-Q\d{2}-(.+)\.json$/.exec(name)!;
  const tag = `wieger-${lesson}-${slug}`;
  const output = resolve(to, `${tag}.json`);
  if (existsSync(output)) throw new Error(`${tag}.json already exists; converting again would change its ID`);

  const place = old.sourceDetails === undefined ? {} : details[old.sourceDetails];
  if (!place) throw new Error(`${name}: unknown details "${old.sourceDetails}"`);
  const { author, ...rest } = place;
  const zh = old.attestation.tokens;
  const en = old.translation.tokens;
  const breaksAt = (positions: number[], tokens: Token[]) => positions.map((position) => startsOf(tokens)[position]);

  const quotation = {
    id: randomUUID(),
    tag,
    attestation: {
      text: zh.map((token) => token.text).join(""),
      pinyin: zh.map((token) => token.pinyin ?? missingPinyin[token.text] ?? null),
      provenance: { source: { type: "classic", title: old.provenance, author: author ? [author] : [] }, ...rest },
      ...(old.sourceLink && { link: old.sourceLink }),
    },
    translation: {
      text: en.map((token) => token.text).join(""),
      provenance: { source: { type: "webpage", title: "Glyphica", author: [] } },
    },
    mappings: old.alignment.mappings.map((mapping) => ({
      zh: rangesOf(mapping.sourceTokenIds, zh),
      en: rangesOf(mapping.targetTokenIds, en),
    })),
    breaks: { sm: { zh: breaksAt(old.alignment.breaks.attestation, zh), en: breaksAt(old.alignment.breaks.translation, en) } },
  };
  writeFileSync(output, formatQuotation(parseQuotation(quotation, `${tag}.json`)));
}
