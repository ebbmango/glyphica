import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { formPartData } from "./index";

const files = import.meta.glob<string>("./*.json", { eager: true, import: "default", query: "?raw" });
const forms = join(import.meta.dirname, "../../../public/forms");

describe("historical-form parts", () => {
  it("names each file after a picture in public/forms, and uses that picture's own shapes", () => {
    for (const [path, raw] of Object.entries(files)) {
      const data = JSON.parse(raw);
      expect(path).toBe(`./${data.form}.json`);
      const svg = join(forms, `${data.form}.svg`);
      expect(existsSync(svg)).toBe(true);
      const picture = readFileSync(svg, "utf8").replace(/\s+/g, " ");
      expect(Object.keys(data.parts).length).toBeGreaterThan(1);
      for (const shapes of Object.values<string[]>(data.parts)) {
        expect(shapes.length).toBeGreaterThan(0);
        for (const shape of shapes) expect(picture).toContain(shape);
      }
    }
  });

  it("splits the 六書通 丹 vessel into its crucible and the cinnabar dot", () => {
    expect(Object.keys(formPartData.get("liushutong-丹-v2-n93-L2")!.parts)).toEqual(["crucible", "cinnabar"]);
  });
});
