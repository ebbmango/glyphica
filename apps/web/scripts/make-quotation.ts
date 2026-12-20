// Writes a quotation file from a short note of its texts and matches.
//
//   node scripts/make-quotation.ts NOTE...      one file per note, into app/content/quotes
//
// A note is plain text, its fields in this order (details and link optional):
//
//   name: L001I-Q01-blocked-breath
//   provenance: Shuowen Jiezi
//   details: Xu Shen
//   link: https://…
//   zh:
//   气欲舒出。𠃑上礙於一也。
//   en:
//   Air wishes to come out.
//   The upward flow is blocked by the horizontal stroke.
//   pinyin: qi4 yu4 shu1 chu1 - shang4 ai4 yu2 yi1 ye3
//   match:
//   气=Air; 欲=wishes; 舒=come; …
//
// Line ends in zh and en become the quotation's line breaks. Pinyin names every
// character in order, "-" for none. In a match, "+" joins characters that stand
// apart, "…" joins English words that stand apart, and "#2" picks the second
// place a text occurs. Without it a character takes its first place not yet
// matched, and an English text that occurs twice is an error. A character left
// out of the matches gets no pinyin, as in Quote Slicer.

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import type { SourceToken, TargetToken } from "../app/quote-slicer-export.ts";
import { formatQuotationFile, parseQuotationFile, quotationFormatVersion, quoteIdFromAssetName, type QuotationFile } from "../app/quotation-file.ts";

const notePattern =
  /^name: (?<name>.+)\nprovenance: (?<provenance>.+)\n(?:details: (?<details>.+)\n)?(?:link: (?<link>.+)\n)?zh:\n(?<zh>[^]+?)\nen:\n(?<en>[^]+?)\npinyin: (?<pinyin>.+)\nmatch:\n(?<match>[^]+)$/;

export function quotationFromNote(note: string): { name: string; file: QuotationFile } {
  const fields = notePattern.exec(note.trim())?.groups;
  if (!fields) throw new Error("the note does not have its fields in order: name, provenance, details, link, zh, en, pinyin, match");
  const { name, provenance, details, link, zh, en } = fields;
  if (quoteIdFromAssetName(name) === null) throw new Error(`${name} is not a Quote asset name`);

  const source = readSource(zh);
  const target = readTarget(en);
  const usedSource = new Set<number>();
  const usedTarget = new Set<number>();

  const mappings = fields.match.split(/;|\n/).map((pair) => pair.trim()).filter(Boolean).map((pair) => {
    const [characters, english] = pair.split("=").map((side) => side.trim());
    if (!characters || !english) throw new Error(`"${pair}" is not written 字=word`);

    const sourceTokenIds = characters.split("+").flatMap((piece) => {
      const found = find(source.tokens, [...withoutPlace(piece)], piece, usedSource, true);
      found.forEach((id) => usedSource.add(id));
      return found;
    });
    const targetTokenIds = english.split("…").flatMap((piece) => {
      const words = readTarget(withoutPlace(piece)).tokens.filter(isWord).map((token) => token.text);
      const found = find(target.tokens.filter(isWord), words, piece, usedTarget, false);
      found.forEach((id) => usedTarget.add(id));
      // The hyphen of a word such as "smooth-tongued" is a token of its own: it lights up with the word.
      const hyphens = target.tokens.filter(({ id, text }) => text === "-" && id > found[0] && id < found[found.length - 1]);
      return [...found, ...hyphens.map((token) => token.id)].sort((a, b) => a - b);
    });
    return { id: randomUUID(), sourceTokenIds, targetTokenIds };
  });

  const characters = source.tokens.filter((token) => token.type === "character");
  const pinyin = fields.pinyin.trim().split(/\s+/);
  if (pinyin.length !== characters.length) throw new Error(`${characters.length} characters but ${pinyin.length} pinyin`);
  characters.forEach((token, index) => {
    if (usedSource.has(token.id) && pinyin[index] !== "-") token.pinyin = pinyin[index];
  });

  const file = {
    formatVersion: quotationFormatVersion,
    provenance,
    ...(details && { sourceDetails: details }),
    ...(link && { sourceLink: link }),
    attestation: { tokens: source.tokens },
    translation: { tokens: target.tokens },
    alignment: { mappings, breaks: { attestation: source.breaks, translation: target.breaks } },
  };
  return { name, file: parseQuotationFile(file, `${name}.json`) };
}

const isWord = (token: TargetToken) => token.type === "text" || token.type === "hanzi";
const withoutPlace = (piece: string) => piece.trim().replace(/#\d+$/, "");
/** A word as a match may write it: without the punctuation around it. */
const bare = (text: string) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") || text;

/** The IDs of the run of tokens that reads as these texts. */
function find(tokens: { id: number; text: string }[], texts: string[], piece: string, used: Set<number>, takeFirst: boolean): number[] {
  const places = tokens
    .map((_, start) => tokens.slice(start, start + texts.length))
    .filter((run) => texts.length > 0 && run.length === texts.length && run.every((token, index) => bare(token.text) === bare(texts[index])));
  const place = /#(\d+)$/.exec(piece.trim())?.[1];
  const free = places.filter((run) => run.every((token) => !used.has(token.id)));
  if (!place && !takeFirst && places.length > 1) throw new Error(`"${piece.trim()}" occurs ${places.length} times: add #1, #2…`);
  const run = place ? places[Number(place) - 1] : free[0];
  if (!run) throw new Error(`"${piece.trim()}" is not in the text, or is already matched`);
  if (run.some((token) => used.has(token.id))) throw new Error(`"${piece.trim()}" is already matched`);
  return run.map((token) => token.id);
}

// The two readers below split text as Quote Slicer does (its src/lib/tokenize.ts),
// so files made here and there have the same tokens.

function readSource(text: string) {
  const tokens: SourceToken[] = [];
  const breaks: number[] = [];
  for (const line of text.split("\n")) {
    if (tokens.length > 0) breaks.push(tokens.length);
    for (const char of line) {
      const id = tokens.length;
      if (/\p{Script=Han}/u.test(char)) tokens.push({ id, text: char, type: "character" });
      else tokens.push({ id, text: char, pinyin: null, type: /\p{N}/u.test(char) ? "number" : /[\p{P}\p{S}]/u.test(char) ? "punctuation" : "symbol" });
    }
  }
  return { tokens, breaks };
}

const targetPiece =
  /\p{Script=Han}|(?<![A-Za-z0-9])[^\p{L}\p{N}\s]*[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*[^\p{L}\p{N}\s]*(?![A-Za-z0-9])|[^\S\n]+|[^\p{L}\p{N}\s]+/gu;

function readTarget(text: string) {
  const tokens: TargetToken[] = [];
  const breaks: number[] = [];
  const add = (piece: string) => {
    if (!piece) return;
    const type = /^\s+$/.test(piece) ? "whitespace" : /^\p{Script=Han}$/u.test(piece) ? "hanzi" : /[\p{L}\p{N}]/u.test(piece) ? "text" : "punctuation";
    tokens.push({ id: tokens.length, text: piece, type });
  };
  for (const line of text.trim().split("\n").map((each) => each.trim())) {
    if (tokens.length > 0) {
      add(" ");
      breaks.push(tokens.length);
    }
    let cursor = 0;
    for (const match of line.matchAll(targetPiece)) {
      add(line.slice(cursor, match.index)); // letters the pattern does not know, such as ā
      add(match[0]);
      cursor = match.index + match[0].length;
    }
    add(line.slice(cursor));
  }
  return { tokens, breaks };
}

if (import.meta.main) {
  for (const path of process.argv.slice(2)) {
    const { name, file } = quotationFromNote(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), path), "utf8"));
    const output = join(import.meta.dirname, "../app/content/quotes", `${name}.json`);
    if (existsSync(output)) throw new Error(`${name}.json already exists: delete it first to replace it`);
    writeFileSync(output, formatQuotationFile(file));
    console.log(`wrote ${name}.json`);
  }
}
