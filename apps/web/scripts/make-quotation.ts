// Writes a quotation file from a short note of its texts and mappings.
//
//   node scripts/make-quotation.ts NOTE...      one file per note, into app/content/quotations
//
// A note is plain text, its fields in this order (author, place and link optional):
//
//   tag: wieger-002-fawning-kindliness
//   source: Shuowen Jiezi Xizhuan
//   author: Xu Kai
//   place: volume 35
//   link: https://…
//   zh:
//   佞者女子之仁，
//   故于文女仁為佞。
//   en:
//   Fawning is a womanly kindliness;
//   thus, in writing, 女 and 仁 make 佞.
//   pinyin: ning4 zhe3 nü3 zi3 …
//   match:
//   佞=Fawning; 者=is; 女子=womanly; …
//
// Several authors are separated by commas. A place that starts with a kind of
// division (volume, chapter, page…) is stored as that kind and its number.
// Line ends in zh and en become the line breaks of every screen size. Pinyin
// names every character in order, "-" for none. In a match, "+" joins
// characters that stand apart, "…" joins English words that stand apart, and
// "#2" picks the second place a text occurs. An English word takes the punctuation
// attached to it along, so that both light up. Without it a character takes its
// first place not yet matched, and an English text that occurs twice is an error.

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { formatQuotation, locatorLabels, parseQuotation, type Quotation, type Range } from "../app/quotation-file.ts";

const notePattern =
  /^tag: (?<tag>.+)\nsource: (?<source>.+)\n(?:author: (?<author>.+)\n)?(?:place: (?<place>.+)\n)?(?:link: (?<link>.+)\n)?zh:\n(?<zh>[^]+?)\nen:\n(?<en>[^]+?)\npinyin: (?<pinyin>.+)\nmatch:\n(?<match>[^]+)$/;

export function quotationFromNote(note: string): Quotation {
  const fields = notePattern.exec(note.trim())?.groups;
  if (!fields) throw new Error("the note does not have its fields in order: tag, source, author, place, link, zh, en, pinyin, match");
  const { tag, source, author, place, link } = fields;

  const zh = joinLines(fields.zh, "");
  const en = joinLines(fields.en, " ");
  const usedZh: Range[] = [];
  const usedEn: Range[] = [];

  const mappings = fields.match.split(/;|\n/).map((pair) => pair.trim()).filter(Boolean).map((pair) => {
    const [characters, english] = pair.split("=").map((side) => side.trim());
    if (!characters || !english) throw new Error(`"${pair}" is not written 字=word`);
    return {
      zh: inOrder(characters.split("+").flatMap((piece) => find(zh.text, piece, usedZh, true))),
      en: inOrder(english.split("…").flatMap((piece) => find(en.text, piece, usedEn, false))),
    };
  });

  const given = fields.pinyin.trim().split(/\s+/);
  const count = zh.text.match(/\p{Script=Han}/gu)?.length ?? 0;
  if (given.length !== count) throw new Error(`${count} characters but ${given.length} pinyin`);
  const pinyin = [...zh.text].map((character) => {
    if (!/\p{Script=Han}/u.test(character)) return null;
    const next = given.shift()!;
    return next === "-" ? null : next;
  });

  const quotation = {
    id: randomUUID(),
    tag,
    attestation: {
      text: zh.text,
      pinyin,
      provenance: {
        source: { type: "classic", title: source, author: author ? author.split(",").map((name) => name.trim()) : [] },
        ...(place && placeOf(place)),
      },
      ...(link && { link }),
    },
    translation: { text: en.text, provenance: { source: { type: "webpage", title: "Glyphica", author: [] } } },
    mappings,
    breaks: { sm: { zh: zh.breaks, en: en.breaks } },
  };
  return parseQuotation(quotation, `${tag}.json`);
}

/** The lines as one text, and the positions where they were joined. */
function joinLines(lines: string, separator: string): { text: string; breaks: number[] } {
  const breaks: number[] = [];
  const text = lines.trim().split("\n").map((line) => line.trim()).reduce((joined, line) => {
    breaks.push([...joined, ...separator].length);
    return joined + separator + line;
  });
  return { text, breaks };
}

function placeOf(place: string) {
  const [first, ...rest] = place.split(" ");
  const label = locatorLabels.find((each) => each === first.toLowerCase());
  return label && rest.length > 0 ? { label, locator: rest.join(" ") } : { locator: place };
}

/** Where a piece of a match stands in the text: one range for each word, or for the characters together. */
function find(text: string, piece: string, used: Range[], takeFirst: boolean): Range[] {
  const written = piece.trim();
  const [, wanted, place] = /^(.*?)(?:#(\d+))?$/.exec(written)!;
  // The words as the text may have them: with punctuation between them, but not inside a longer word.
  const words = wanted.split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);
  const pattern = words.map((word) => `(${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`).join("[^\\p{L}\\p{N}]+");
  const letter = "[\\p{Script=Latin}\\p{N}]";
  const matches = words.length === 0 ? [] : [...text.matchAll(new RegExp(`(?<!${letter}|${letter}['’])${pattern}(?!${letter}|['’]${letter})`, "dgu"))];

  // In the translation, a mark that touches a word on one side and a space on the other belongs to it.
  const widened = ([start, end]: [number, number]): [number, number] => takeFirst ? [start, end] : [
    start - (/(?<=^|\s)\p{P}*$/u.exec(text.slice(0, start))?.[0].length ?? 0),
    end + (/^\p{P}*(?=\s|$)/u.exec(text.slice(end))?.[0].length ?? 0),
  ];
  const position = (index: number) => [...text.slice(0, index)].length;
  const places = matches.map((match) => match.indices!.slice(1).map(widened).map(([start, end]): Range => [position(start), position(end)]));
  const isFree = (ranges: Range[]) => ranges.every(([start, end]) => used.every(([from, to]) => end <= from || start >= to));

  if (!place && !takeFirst && places.length > 1) throw new Error(`"${written}" occurs ${places.length} times: add #1, #2…`);
  const found = place ? places[Number(place) - 1] : takeFirst ? places.find(isFree) : places[0];
  if (!found) throw new Error(`"${written}" is not in the text, or is already matched`);
  if (!isFree(found)) throw new Error(`"${written}" is already matched`);
  used.push(...found);
  return found;
}

/** Ranges in the order of the text, those that touch joined into one. */
function inOrder(ranges: Range[]): Range[] {
  const joined: Range[] = [];
  for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
    const last = joined[joined.length - 1];
    if (last && last[1] === start) last[1] = end;
    else joined.push([start, end]);
  }
  return joined;
}

if (import.meta.main) {
  for (const path of process.argv.slice(2)) {
    const quotation = quotationFromNote(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), path), "utf8"));
    const output = join(import.meta.dirname, "../app/content/quotations", `${quotation.tag}.json`);
    // Writing it again would give the quotation another ID, and an ID never changes.
    if (existsSync(output)) throw new Error(`${quotation.tag}.json already exists: edit that file instead`);
    writeFileSync(output, formatQuotation(quotation));
    console.log(`wrote ${quotation.tag}.json`);
  }
}
