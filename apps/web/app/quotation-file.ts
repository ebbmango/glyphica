import type {
  AttestationTranslationAlignment,
  QuoteMapping,
  SourceToken,
  TargetToken,
} from "./quote-slicer-export.ts";

// The new shape of a quotation (#110). It replaces the types below once the files are converted.

/** Characters from `start` up to, but not including, `end`: [0, 2] is two characters. */
export type Range = [start: number, end: number];

/** Pieces of Chinese and pieces of English that say the same thing, and light up together. */
export type Mapping = {
  zh: Range[];
  en: Range[];
};

/** Where new lines start. A larger screen uses its own size's breaks if there are any, or the next smaller size's. */
export type Breaks = {
  sm: { zh: number[]; en: number[] };
  md?: { zh?: number[]; en?: number[] };
  lg?: { zh?: number[]; en?: number[] };
  xl?: { zh?: number[]; en?: number[] };
};

/** A work that is quoted from, in the words of the citation standard CSL. */
export type Source = {
  type: (typeof sourceTypes)[number];
  title: string;
  /** Names, in order. Empty when the work has no known author. */
  author: string[];
  date?: string;
  link?: string;
};

/** Where a text comes from: the source, and the place in it, such as volume 35. */
export type Provenance = {
  source: Source;
  label?: (typeof locatorLabels)[number];
  locator?: string;
  link?: string;
};

export type Attestation = {
  text: string;
  /** One entry per character. `null` where there is no pronunciation, as with punctuation. */
  pinyin: Array<string | null>;
  provenance: Provenance;
  /** The exact sentence. Shown instead of the provenance's link. */
  link?: string;
};

export type Translation = {
  text: string;
  provenance: Provenance;
  link?: string;
};

export type Quotation = {
  /** Random, made by the computer, never changed. */
  id: string;
  /** What pages write, such as `wieger-002-urgent-frontier`. May change. */
  tag: string;
  attestation: Attestation;
  translation: Translation;
  mappings: Mapping[];
  breaks: Breaks;
};

const sourceTypes = ["classic", "book", "webpage"] as const;
const locatorLabels = ["book", "chapter", "line", "page", "part", "section", "volume"] as const;

/**
 * A quotation file as `docs/quotation-contract.md` defines it: the Quote
 * Slicer export plus a format version, the provenance and the source link.
 * This module is also run directly by Node (see `scripts/validate-quotations.ts`),
 * so it uses only erasable TypeScript syntax.
 */
export type QuotationFile = AttestationTranslationAlignment & {
  formatVersion: typeof quotationFormatVersion;
  provenance: string;
  sourceDetails?: string;
  sourceLink?: string;
};

export const quotationFormatVersion = 1;

/** `L001A-Q01-one-foundation`: the Quote ID, then a slug of lower-case words. */
const quoteAssetNamePattern = /^(L\d{3}[A-Z]-Q\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function quoteIdFromAssetName(assetName: string): string | null {
  return quoteAssetNamePattern.exec(assetName)?.[1] ?? null;
}

/**
 * The Quote ID of each committed file, by asset name. A file whose name is not
 * a Quote asset name, or whose Quote ID another file already carries, is a
 * problem naming that file instead.
 */
export function quoteIdsByAssetName(assetNames: string[]): { quoteIds: Map<string, string>; problems: string[] } {
  const quoteIds = new Map<string, string>();
  const owners = new Map<string, string>();
  const problems: string[] = [];

  for (const assetName of assetNames) {
    const quoteId = quoteIdFromAssetName(assetName);
    const owner = quoteId === null ? undefined : owners.get(quoteId);

    if (quoteId === null) problems.push(`${assetName}.json: is not a Quote asset name (<Quote ID>-<slug>.json)`);
    else if (owner) problems.push(`${assetName}.json: repeats Quote ID ${quoteId} of ${owner}.json`);
    else {
      owners.set(quoteId, assetName);
      quoteIds.set(assetName, quoteId);
    }
  }
  return { quoteIds, problems };
}

/** A file that breaks the contract. The message names the file and the problem. */
export class QuotationFileError extends Error {
  readonly problem: string;

  constructor(file: string, problem: string) {
    super(`${file}: ${problem}`);
    this.name = "QuotationFileError";
    this.problem = problem;
  }
}

/**
 * Checks `value` (parsed JSON) against the contract and returns it typed.
 * Throws a `QuotationFileError` naming `file` on the first problem found.
 */
export function parseQuotationFile(value: unknown, file: string): QuotationFile {
  return namingFile(file, () => parseFile(value));
}

/** Checks `value` (parsed JSON) against the new shape and returns it typed, or throws like `parseQuotationFile`. */
export function parseQuotation(value: unknown, file: string): Quotation {
  return namingFile(file, () => parseNewShape(value));
}

/** One problem for every ID or tag that an earlier file already uses. `quotations` is keyed by file name. */
export function repeatedNames(quotations: Map<string, Quotation>): string[] {
  const owners = new Map<string, string>();
  const problems: string[] = [];

  for (const [file, quotation] of quotations) {
    for (const name of [`ID ${quotation.id}`, `tag ${quotation.tag}`]) {
      const owner = owners.get(name);
      if (owner) problems.push(`${file}: repeats ${name} of ${owner}`);
      else owners.set(name, file);
    }
  }
  return problems;
}

function namingFile<Result>(file: string, parse: () => Result): Result {
  try {
    return parse();
  } catch (error) {
    if (error instanceof Problem) throw new QuotationFileError(file, error.message);
    throw error;
  }
}

/**
 * Writes a quotation file in the committed layout: two-space indentation,
 * one token and one mapping per line, number arrays on one line, a final
 * newline. `parseQuotationFile(JSON.parse(formatQuotationFile(file)))` gives
 * `file` back, and formatting a parsed committed file gives its text back.
 */
export function formatQuotationFile(file: QuotationFile): string {
  const lines = [
    "{",
    `  "formatVersion": ${file.formatVersion},`,
    `  "provenance": ${JSON.stringify(file.provenance)},`,
    ...(file.sourceDetails === undefined ? [] : [`  "sourceDetails": ${JSON.stringify(file.sourceDetails)},`]),
    ...(file.sourceLink === undefined ? [] : [`  "sourceLink": ${JSON.stringify(file.sourceLink)},`]),
    '  "attestation": {',
    '    "tokens": [',
    ...oneObjectPerLine(file.attestation.tokens.map(sourceTokenEntries)),
    "    ]",
    "  },",
    '  "translation": {',
    '    "tokens": [',
    ...oneObjectPerLine(file.translation.tokens.map(targetTokenEntries)),
    "    ]",
    "  },",
    '  "alignment": {',
    '    "mappings": [',
    ...oneObjectPerLine(file.alignment.mappings.map(mappingEntries)),
    "    ],",
    '    "breaks": {',
    `      "attestation": ${numberArray(file.alignment.breaks.attestation)},`,
    `      "translation": ${numberArray(file.alignment.breaks.translation)}`,
    "    }",
    "  }",
    "}",
  ];
  return `${lines.join("\n")}\n`;
}

type Entries = Array<[key: string, json: string]>;

function sourceTokenEntries(token: SourceToken): Entries {
  return [
    ["id", String(token.id)],
    ["text", JSON.stringify(token.text)],
    ...(token.pinyin === undefined ? [] : [["pinyin", JSON.stringify(token.pinyin)] as [string, string]]),
    ["type", JSON.stringify(token.type)],
  ];
}

function targetTokenEntries(token: TargetToken): Entries {
  return [
    ["id", String(token.id)],
    ["text", JSON.stringify(token.text)],
    ["type", JSON.stringify(token.type)],
  ];
}

function mappingEntries(mapping: QuoteMapping): Entries {
  return [
    ["id", JSON.stringify(mapping.id)],
    ["sourceTokenIds", numberArray(mapping.sourceTokenIds)],
    ["targetTokenIds", numberArray(mapping.targetTokenIds)],
  ];
}

function numberArray(values: number[]): string {
  return `[${values.join(", ")}]`;
}

function oneObjectPerLine(objects: Entries[]): string[] {
  return objects.map((entries, index) => {
    const body = entries.map(([key, json]) => `"${key}": ${json}`).join(", ");
    return `      { ${body} }${index < objects.length - 1 ? "," : ""}`;
  });
}

class Problem extends Error {}

function fail(at: string, message: string): never {
  throw new Problem(at ? `${at} ${message}` : message);
}

const sourceTokenTypes = ["character", "punctuation", "number", "symbol"] as const;
const targetTokenTypes = ["text", "hanzi", "punctuation", "whitespace"] as const;
const fileKeys = ["formatVersion", "provenance", "sourceDetails", "sourceLink", "attestation", "translation", "alignment"];

function parseFile(value: unknown): QuotationFile {
  const file = expectObject(value, "the file", fileKeys);

  if (file.formatVersion !== quotationFormatVersion) {
    fail("formatVersion", `must be ${quotationFormatVersion}`);
  }
  const provenance = expectText(file.provenance, "provenance");
  if (provenance.trim() === "") fail("provenance", "must not be blank");
  const sourceDetails = "sourceDetails" in file ? expectText(file.sourceDetails, "sourceDetails") : undefined;
  if (sourceDetails?.trim() === "") fail("sourceDetails", "must not be blank");
  const sourceLink = "sourceLink" in file ? expectLink(file.sourceLink, "sourceLink") : undefined;

  const attestation = expectObject(file.attestation, "attestation", ["tokens"]);
  const translation = expectObject(file.translation, "translation", ["tokens"]);
  const sourceTokens = expectTokens(attestation.tokens, "attestation.tokens", parseSourceToken);
  const targetTokens = expectTokens(translation.tokens, "translation.tokens", parseTargetToken);

  const alignment = expectObject(file.alignment, "alignment", ["mappings", "breaks"]);
  const mappings = expectMappings(alignment.mappings, "alignment.mappings", sourceTokens, targetTokens);
  const breaks = expectObject(alignment.breaks, "alignment.breaks", ["attestation", "translation"]);

  return {
    formatVersion: quotationFormatVersion,
    provenance,
    ...(sourceDetails === undefined ? {} : { sourceDetails }),
    ...(sourceLink === undefined ? {} : { sourceLink }),
    attestation: { tokens: sourceTokens },
    translation: { tokens: targetTokens },
    alignment: {
      mappings,
      breaks: {
        attestation: expectBreaks(breaks.attestation, "alignment.breaks.attestation", sourceTokens.length),
        translation: expectBreaks(breaks.translation, "alignment.breaks.translation", targetTokens.length),
      },
    },
  };
}

function expectObject(value: unknown, at: string, allowedKeys: readonly string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(at, "must be an object");
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!allowedKeys.includes(key)) fail(at, `has an unknown key "${key}"`);
  }
  return record;
}

function expectArray(value: unknown, at: string): unknown[] {
  if (!Array.isArray(value)) fail(at, "must be an array");
  return value;
}

function expectText(value: unknown, at: string): string {
  if (typeof value !== "string" || value.length === 0) fail(at, "must be a non-empty string");
  return value;
}

function expectLink(value: unknown, at: string): string {
  const link = expectText(value, at);
  if (protocolOf(link) !== "http:" && protocolOf(link) !== "https:") {
    fail(at, "must be an absolute http or https URL");
  }
  return link;
}

function protocolOf(link: string): string | null {
  try {
    return new URL(link).protocol;
  } catch {
    return null;
  }
}

function expectId(value: unknown, at: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    fail(at, "must be a non-negative integer");
  }
  return value;
}

function expectOneOf<Allowed extends string>(value: unknown, at: string, allowed: readonly Allowed[]): Allowed {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    fail(at, `must be one of ${allowed.map((option) => `"${option}"`).join(", ")}`);
  }
  return value as Allowed;
}

function parseToken<Type extends string>(
  value: unknown,
  at: string,
  types: readonly Type[],
  otherKeys: readonly string[] = [],
): { id: number; text: string; type: Type; raw: Record<string, unknown> } {
  const raw = expectObject(value, at, ["id", "text", "type", ...otherKeys]);
  return {
    id: expectId(raw.id, `${at}.id`),
    text: expectText(raw.text, `${at}.text`),
    type: expectOneOf(raw.type, `${at}.type`, types),
    raw,
  };
}

function parseSourceToken(value: unknown, at: string): SourceToken {
  const { raw, ...token } = parseToken(value, at, sourceTokenTypes, ["pinyin"]);

  if (raw.pinyin === undefined) return token;
  if (raw.pinyin !== null && (typeof raw.pinyin !== "string" || raw.pinyin.length === 0)) {
    fail(`${at}.pinyin`, "must be absent, null or a non-empty string");
  }
  return { ...token, pinyin: raw.pinyin as string | null };
}

function parseTargetToken(value: unknown, at: string): TargetToken {
  const { raw: _raw, ...token } = parseToken(value, at, targetTokenTypes);
  return token;
}

function expectTokens<Token extends { id: number; text: string }>(
  value: unknown,
  at: string,
  parseToken: (value: unknown, at: string) => Token,
): Token[] {
  const tokens = expectArray(value, at).map((token, index) => parseToken(token, `${at}[${index}]`));
  const seen = new Set<number>();

  tokens.forEach((token, index) => {
    if (seen.has(token.id)) fail(`${at}[${index}].id`, `repeats token ID ${token.id}`);
    seen.add(token.id);
  });

  const text = tokens.map((token) => token.text).join("");
  if (text !== text.trim()) fail(at, "must not start or end with whitespace");

  return tokens;
}

/** One side of the alignment, as the mappings see it: its token IDs and the ones already claimed. */
type Side = { tokenIds: Set<number>; claimed: Set<number> };

function sideOf(tokens: Array<{ id: number }>): Side {
  return { tokenIds: new Set(tokens.map((token) => token.id)), claimed: new Set() };
}

function expectMappings(
  value: unknown,
  at: string,
  sourceTokens: SourceToken[],
  targetTokens: TargetToken[],
): QuoteMapping[] {
  const source = sideOf(sourceTokens);
  const target = sideOf(targetTokens);
  const mappingIds = new Set<string>();

  return expectArray(value, at).map((entry, index) => {
    const here = `${at}[${index}]`;
    const mapping = expectObject(entry, here, ["id", "sourceTokenIds", "targetTokenIds"]);
    const id = expectText(mapping.id, `${here}.id`);
    if (mappingIds.has(id)) fail(`${here}.id`, `repeats mapping ID "${id}"`);
    mappingIds.add(id);

    return {
      id,
      sourceTokenIds: expectMappingTokenIds(mapping.sourceTokenIds, `${here}.sourceTokenIds`, source),
      targetTokenIds: expectMappingTokenIds(mapping.targetTokenIds, `${here}.targetTokenIds`, target),
    };
  });
}

function expectMappingTokenIds(value: unknown, at: string, side: Side): number[] {
  const listed = new Set<number>();

  return expectArray(value, at).map((member, index) => {
    const id = expectId(member, `${at}[${index}]`);
    if (!side.tokenIds.has(id)) fail(`${at}[${index}]`, `points at a token ID that does not exist (${id})`);
    if (listed.has(id)) fail(`${at}[${index}]`, `lists token ID ${id} twice`);
    if (side.claimed.has(id)) fail(`${at}[${index}]`, `claims token ID ${id}, which another mapping already claims`);
    listed.add(id);
    side.claimed.add(id);
    return id;
  });
}

function expectBreaks(value: unknown, at: string, tokenCount: number): number[] {
  let previous = 0;

  return expectArray(value, at).map((position, index) => {
    const here = `${at}[${index}]`;
    if (typeof position !== "number" || !Number.isInteger(position)) fail(here, "must be an integer");
    if (tokenCount < 2) fail(here, "cannot exist: a side with fewer than two tokens has no gap to break at");
    if (position <= 0 || position >= tokenCount) {
      fail(here, `must be between 1 and ${tokenCount - 1}, the positions between tokens`);
    }
    if (position <= previous) fail(here, "must be larger than the position before it");
    previous = position;
    return position;
  });
}

// The checker of the new shape. Positions count whole characters, so 𠃑 is one:
// texts are split with [...text], never indexed directly.

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** The course, the lesson, then a short name: `wieger-002-urgent-frontier`. */
const tagPattern = /^[a-z]+-\d{3}(?:-[a-z0-9]+)+$/;

function parseNewShape(value: unknown): Quotation {
  const file = expectObject(value, "the file", ["id", "tag", "attestation", "translation", "mappings", "breaks"]);

  const id = expectText(file.id, "id");
  if (!uuidPattern.test(id)) fail("id", "must be a lower-case UUID");
  const tag = expectText(file.tag, "tag");
  if (!tagPattern.test(tag)) fail("tag", "must be a course, a lesson and a name, such as wieger-002-urgent-frontier");

  const attestation = parseAttestation(file.attestation);
  const translation = parseTranslation(file.translation);
  const zh = [...attestation.text];
  const en = [...translation.text];

  return {
    id,
    tag,
    attestation,
    translation,
    mappings: parseMappings(file.mappings, zh, en),
    breaks: parseBreaks(file.breaks, zh, en),
  };
}

function parseAttestation(value: unknown): Attestation {
  const raw = expectObject(value, "attestation", ["text", "pinyin", "provenance", "link"]);
  const text = expectTrimmed(raw.text, "attestation.text");

  return {
    text,
    pinyin: parsePinyin(raw.pinyin, [...text]),
    provenance: parseProvenance(raw.provenance, "attestation.provenance"),
    ...optional(raw, "link", "attestation", expectLink),
  };
}

function parseTranslation(value: unknown): Translation {
  const raw = expectObject(value, "translation", ["text", "provenance", "link"]);

  return {
    text: expectTrimmed(raw.text, "translation.text"),
    provenance: parseProvenance(raw.provenance, "translation.provenance"),
    ...optional(raw, "link", "translation", expectLink),
  };
}

function parsePinyin(value: unknown, characters: string[]): Array<string | null> {
  const pinyin = expectArray(value, "attestation.pinyin");
  if (pinyin.length !== characters.length) {
    fail("attestation.pinyin", `has ${pinyin.length} entries for ${characters.length} characters`);
  }

  return pinyin.map((entry, index) => {
    const at = `attestation.pinyin[${index}]`;
    if (entry === null) return null;
    if (isSpaceOrPunctuation(characters[index])) fail(at, `must be null, because "${characters[index]}" is punctuation`);
    if (typeof entry !== "string" || entry.trim() === "") fail(at, "must be null or a non-empty string");
    return entry;
  });
}

function parseProvenance(value: unknown, at: string): Provenance {
  const raw = expectObject(value, at, ["source", "label", "locator", "link"]);
  if ("label" in raw && !("locator" in raw)) fail(at, "has a label but no locator");

  return {
    source: parseSource(raw.source, `${at}.source`),
    ...optional(raw, "label", at, (label, here) => expectOneOf(label, here, locatorLabels)),
    ...optional(raw, "locator", at, expectTrimmed),
    ...optional(raw, "link", at, expectLink),
  };
}

function parseSource(value: unknown, at: string): Source {
  const raw = expectObject(value, at, ["type", "title", "author", "date", "link"]);

  return {
    type: expectOneOf(raw.type, `${at}.type`, sourceTypes),
    title: expectTrimmed(raw.title, `${at}.title`),
    author: expectArray(raw.author, `${at}.author`).map((name, index) => expectTrimmed(name, `${at}.author[${index}]`)),
    ...optional(raw, "date", at, expectTrimmed),
    ...optional(raw, "link", at, expectLink),
  };
}

function parseMappings(value: unknown, zh: string[], en: string[]): Mapping[] {
  const mappings = expectArray(value, "mappings").map((entry, index) => {
    const at = `mappings[${index}]`;
    const raw = expectObject(entry, at, ["zh", "en"]);
    return { zh: parseRanges(raw.zh, `${at}.zh`, zh), en: parseRanges(raw.en, `${at}.en`, en) };
  });

  refuseOverlap(mappings.flatMap((mapping) => mapping.zh), "zh");
  refuseOverlap(mappings.flatMap((mapping) => mapping.en), "en");
  return mappings;
}

/** One side of a mapping. Words may be left out of every mapping, but a mapping needs both of its sides. */
function parseRanges(value: unknown, at: string, characters: string[]): Range[] {
  const ranges = expectArray(value, at);
  if (ranges.length === 0) fail(at, "must have at least one range");

  return ranges.map((entry, index) => {
    const here = `${at}[${index}]`;
    const numbers = expectArray(entry, here);
    if (numbers.length !== 2 || !numbers.every(Number.isInteger)) fail(here, "must be two whole numbers, start and end");

    const [start, end] = numbers as Range;
    if (start < 0 || end > characters.length) fail(here, `falls outside the text, which goes from 0 to ${characters.length}`);
    if (start >= end) fail(here, "must end after it starts");
    refuseLooseEdges(characters.slice(start, end), here);
    return [start, end];
  });
}

/** Keeps punctuation out of mapped words. Nothing else depends on this rule, so it can be removed by itself. */
function refuseLooseEdges(characters: string[], at: string): void {
  if (isSpaceOrPunctuation(characters[0]) || isSpaceOrPunctuation(characters[characters.length - 1])) {
    fail(at, `must not start or end with a space or punctuation ("${characters.join("")}")`);
  }
}

/** No character may be in two ranges. In order of start, it is enough to compare each range with the next one. */
function refuseOverlap(ranges: Range[], side: "zh" | "en"): void {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);

  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i + 1][0] < sorted[i][1]) {
      fail("mappings", `overlap in ${side}: [${sorted[i].join(", ")}] and [${sorted[i + 1].join(", ")}]`);
    }
  }
}

function parseBreaks(value: unknown, zh: string[], en: string[]): Breaks {
  const raw = expectObject(value, "breaks", ["sm", "md", "lg", "xl"]);
  const sm = expectObject(raw.sm, "breaks.sm", ["zh", "en"]);

  const parseLarger = (size: unknown, at: string) => {
    const sides = expectObject(size, at, ["zh", "en"]);
    return {
      ...optional(sides, "zh", at, (list, here) => parseBreakList(list, here, zh)),
      ...optional(sides, "en", at, (list, here) => parseBreakList(list, here, en)),
    };
  };

  return {
    sm: { zh: parseBreakList(sm.zh, "breaks.sm.zh", zh), en: parseBreakList(sm.en, "breaks.sm.en", en) },
    ...optional(raw, "md", "breaks", parseLarger),
    ...optional(raw, "lg", "breaks", parseLarger),
    ...optional(raw, "xl", "breaks", parseLarger),
  };
}

function parseBreakList(value: unknown, at: string, characters: string[]): number[] {
  let previous = 0;

  return expectArray(value, at).map((position, index) => {
    const here = `${at}[${index}]`;
    if (typeof position !== "number" || !Number.isInteger(position)) fail(here, "must be a whole number");
    if (position <= 0 || position >= characters.length) fail(here, "must fall between two characters of the text");
    if (position <= previous) fail(here, "must be larger than the position before it");
    if (isInsideWord(characters[position - 1]) && isInsideWord(characters[position])) {
      fail(here, `splits a word between "${characters[position - 1]}" and "${characters[position]}"`);
    }
    previous = position;
    return position;
  });
}

function isSpaceOrPunctuation(character: string): boolean {
  return /^[\s\p{P}]$/u.test(character);
}

/** Chinese characters are left out, because a line may break between any two of them. */
function isInsideWord(character: string): boolean {
  return /^[\p{Script=Latin}\p{M}\p{N}'’]$/u.test(character);
}

function expectTrimmed(value: unknown, at: string): string {
  const text = expectText(value, at);
  if (text !== text.trim()) fail(at, "must not start or end with whitespace");
  return text;
}

/** `{ [key]: parsed }` when the key is there, and nothing when it is not. */
function optional<Key extends string, Value>(
  raw: Record<string, unknown>,
  key: Key,
  at: string,
  parse: (value: unknown, at: string) => Value,
): { [K in Key]?: Value } {
  return key in raw ? ({ [key]: parse(raw[key], `${at}.${key}`) } as { [K in Key]?: Value }) : {};
}

/**
 * Writes a quotation in the committed layout: two-space indentation, with
 * lists, mappings and each size's breaks on one line. Formatting a parsed
 * committed file gives its text back.
 */
export function formatQuotation(quotation: Quotation): string {
  const { id, tag, attestation, translation, mappings, breaks } = quotation;
  const inline = (value: unknown): string => {
    if (Array.isArray(value)) return `[${value.map(inline).join(", ")}]`;
    if (typeof value !== "object" || value === null) return JSON.stringify(value);
    return `{ ${Object.entries(value).map(([key, member]) => `"${key}": ${inline(member)}`).join(", ")} }`;
  };
  const block = (value: object, indent: string): string => {
    const lines = Object.entries(value).map(([key, member]) =>
      `${indent}  "${key}": ${key === "provenance" ? block(member, `${indent}  `) : inline(member)}`);
    return `{\n${lines.join(",\n")}\n${indent}}`;
  };
  const mappingLines = mappings.map((mapping) => `    ${inline(mapping)}`).join(",\n");

  return `{
  "id": ${inline(id)},
  "tag": ${inline(tag)},
  "attestation": ${block(attestation, "  ")},
  "translation": ${block(translation, "  ")},
  "mappings": ${mappings.length === 0 ? "[]" : `[\n${mappingLines}\n  ]`},
  "breaks": ${block(breaks, "  ")}
}
`;
}
