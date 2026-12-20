import wieger from "./wieger.json";

/**
 * Strokes grouped into the parts a reading sees in a character, by stroke
 * number (counted from 1 in the order of app/content/stroke-order). Only
 * Wieger's reading for now (wieger.json, our own work, Emanuel's call per
 * character); other readings, such as a dictionary's, would get files beside it.
 */
export type StrokeGroup = {
  part: string;
  strokes: number[];
  /** What `<PartWords part="…">` calls the group in a lesson's prose; groups sharing a name light together. */
  name?: string;
};

const readings: Record<string, Record<string, StrokeGroup[]>> = { wieger };

/**
 * A character's strokes in groups by a reading, each listed once: the reading's
 * groups first, then each stroke no group names as a group of its own.
 */
export function strokeGroups(character: string, strokeCount: number, reading = "wieger"): Pick<StrokeGroup, "strokes" | "name">[] {
  const groups: Pick<StrokeGroup, "strokes" | "name">[] = (readings[reading][character.normalize("NFKC")] ?? []).map(({ strokes, name }) => ({ strokes, name }));
  const grouped = new Set(groups.flatMap((group) => group.strokes));
  for (let stroke = 1; stroke <= strokeCount; stroke++) if (!grouped.has(stroke)) groups.push({ strokes: [stroke] });
  return groups;
}

export { readings as strokeGroupReadings };
