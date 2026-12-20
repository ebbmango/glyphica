import { useEffect, useState } from "react";

/**
 * Stroke-order data, one JSON file per character, copied by
 * scripts/extract-stroke-order.ts from animCJK (Taiwan order) or Make Me a
 * Hanzi (mainland order). Both are drawn from AR PL UKai, the headword font.
 * Coordinates: a 1024 box, y up, drawn with `scale(1,-1) translate(0,-900)`.
 */
export type StrokeOrder = {
  character: string;
  source: string;
  licence: string;
  /** Each stroke's outline as SVG path data, in stroke order. */
  strokes: string[];
  /** Each stroke's centre line, in writing direction, as [x, y] points. */
  medians: number[][][];
};

// Each file is its own chunk, loaded when its character shows.
const files = import.meta.glob<StrokeOrder>("./*.json", { import: "default" });

/** The loader of a character's stroke data, or undefined when it has none. */
export function strokeOrderLoader(character: string): (() => Promise<StrokeOrder>) | undefined {
  return files[`./${character.normalize("NFKC")}.json`];
}

/** A character's stroke data once loaded; null until then, and for a character without data. */
export function useStrokeOrderIfAny(character: string): StrokeOrder | null {
  const load = strokeOrderLoader(character);
  const [data, setData] = useState<StrokeOrder | null>(null);
  useEffect(() => {
    setData(null);
    if (!load) return;
    let cancelled = false;
    void load().then((loaded) => {
      if (!cancelled) setData(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);
  return data;
}

/** A character's stroke data once loaded; null until then. Throws for a character without data. */
export function useStrokeOrder(character: string): StrokeOrder | null {
  if (!strokeOrderLoader(character)) throw new Error(`No stroke data for ${character}: add it with scripts/extract-stroke-order.ts`);
  return useStrokeOrderIfAny(character);
}

/** The stroke numbers (counted from 1, in stroke order) a `highlight` prop names, checked against the character's strokes. */
export function highlightedStrokes(data: StrokeOrder, highlight: string): Set<number> {
  const strokes = new Set(highlight.split(/\s+/).filter(Boolean).map(Number));
  for (const stroke of strokes) {
    if (!Number.isInteger(stroke) || stroke < 1 || stroke > data.strokes.length) {
      throw new Error(`${data.character} has strokes 1–${data.strokes.length}; highlight="${highlight}" names ${stroke}`);
    }
  }
  if (!strokes.size) throw new Error(`highlight on ${data.character} names no strokes`);
  return strokes;
}
