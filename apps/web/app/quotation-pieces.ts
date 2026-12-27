import type { Breaks, Range } from "./quotation-file";

/** A run of text the site shows as one unit: one mapping, or none, and one kind of writing. */
export type Piece = {
  /** Where it starts in the text, by whole characters. */
  start: number;
  text: string;
  /** `gap` is a space or punctuation that no mapping covers: pointing at it changes nothing. */
  kind: "chinese" | "latin" | "gap";
  /** The position of its mapping in the quotation's list, if it is in one. */
  mapping?: number;
};

/**
 * Cuts a text into pieces, given one side of each mapping: at the edges of the
 * mapped ranges, at the line breaks, and wherever the kind of writing changes.
 */
export function cutIntoPieces(text: string, mappedRanges: Range[][], breakPositions: Iterable<number> = []): Piece[] {
  const characters = [...text];
  const mappingAt = new Map<number, number>();
  mappedRanges.forEach((ranges, mapping) => {
    for (const [start, end] of ranges) for (let i = start; i < end; i++) mappingAt.set(i, mapping);
  });
  const cuts = new Set([...mappedRanges.flat(2), ...breakPositions]);

  const pieces: Piece[] = [];
  characters.forEach((character, index) => {
    const mapping = mappingAt.get(index);
    const kind = kindOf(character, mapping !== undefined);
    const last = pieces[pieces.length - 1];

    if (last && last.kind === kind && !cuts.has(index)) last.text += character;
    else pieces.push({ start: index, text: character, kind, ...(mapping !== undefined && { mapping }) });
  });
  return pieces;
}

function kindOf(character: string, isMapped: boolean): Piece["kind"] {
  if (/\p{Script=Han}/u.test(character)) return "chinese";
  return !isMapped && /[\s\p{P}]/u.test(character) ? "gap" : "latin";
}

export const screenSizes = ["sm", "md", "lg", "xl"] as const;
export type ScreenSize = (typeof screenSizes)[number];

/**
 * Every position where a line of this language breaks on some screen, with the
 * sizes it breaks on. A size without breaks of its own takes those of the next
 * smaller one; an empty list means it has none.
 */
export function breakSizes(breaks: Breaks, language: "zh" | "en"): Map<number, ScreenSize[]> {
  const sizesAt = new Map<number, ScreenSize[]>();
  let positions: number[] = breaks.sm[language];

  for (const size of screenSizes) {
    positions = breaks[size]?.[language] ?? positions;
    for (const position of positions) sizesAt.set(position, [...(sizesAt.get(position) ?? []), size]);
  }
  return sizesAt;
}
