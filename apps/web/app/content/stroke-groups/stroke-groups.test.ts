import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { strokeGroupReadings, strokeGroups } from "./index";

const strokeCount = (character: string): number =>
  JSON.parse(readFileSync(join(import.meta.dirname, "../stroke-order", `${character}.json`), "utf8")).strokes.length;

describe("Wieger's stroke groups", () => {
  it("name only strokes the character has, each in one group at most, every group named", () => {
    for (const [character, groups] of Object.entries(strokeGroupReadings.wieger)) {
      const count = strokeCount(character);
      const strokes = groups.flatMap((group) => group.strokes);
      expect(new Set(strokes).size, `${character} names a stroke twice`).toBe(strokes.length);
      for (const stroke of strokes) expect(stroke >= 1 && stroke <= count, `${character} has no stroke ${stroke}`).toBe(true);
      for (const group of groups) expect(group.part.trim(), `${character} has an unnamed group`).not.toBe("");
    }
  });
});

describe("strokeGroups", () => {
  it("lists the reading's groups, then each ungrouped stroke on its own", () => {
    expect(strokeGroups("天", 4)).toEqual([{ strokes: [1], name: "space" }, { strokes: [2, 3, 4], name: "man" }]);
  });

  it("keeps the names the prose links to", () => {
    expect(strokeGroups("雨", 8).map((group) => group.name)).toEqual(["heaven", "cloud", "falling", "drops"]);
  });

  it("gives a character the reading leaves out one group per stroke", () => {
    expect(strokeGroups("三", 3)).toEqual([{ strokes: [1] }, { strokes: [2] }, { strokes: [3] }]);
  });
});
