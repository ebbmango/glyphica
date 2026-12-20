import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { highlightedStrokes, strokeOrderLoader, type StrokeOrder } from "./index";

const dir = import.meta.dirname;
const lessons = join(dir, "../lessons");
const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
const read = (character: string): StrokeOrder => JSON.parse(readFileSync(join(dir, `${character}.json`), "utf8"));
const lessonText = (lesson: string) => readFileSync(join(lessons, `${lesson}.mdx`), "utf8");

describe("stroke-order data", () => {
  it("gives each file its source, its licence, and one median per stroke", () => {
    for (const name of files) {
      const data = JSON.parse(readFileSync(join(dir, name), "utf8"));
      expect(`${data.character}.json`).toBe(name);
      expect(data.source).toMatch(/^(animCJK|Make Me a Hanzi) /);
      expect(data.licence).toBe("Arphic Public License, public/fonts/ARPHICPL.TXT");
      expect(data.medians).toHaveLength(data.strokes.length);
    }
  });

  it("covers every section character of Lessons 1–5", () => {
    for (const lesson of ["001", "002", "003", "004", "005"]) {
      for (const [, character] of lessonText(lesson).matchAll(/<CharDisplay[^>]*?character="([^"]+)"[^>]*?label=/g)) {
        expect(strokeOrderLoader(character), `${character} in Lesson ${lesson}`).toBeDefined();
      }
    }
  });

  it("has every stroke a lesson highlights", () => {
    for (const lesson of readdirSync(lessons).filter((name) => name.endsWith(".mdx")).map((name) => name.slice(0, -4))) {
      for (const [, list, highlight] of lessonText(lesson).matchAll(/<CharacterFocus[^>]*?characters?="([^"]+)"[^>]*?highlight="([^"]+)"/g)) {
        for (const character of list.split(/\s+/).filter(Boolean)) {
          expect(() => highlightedStrokes(read(character), highlight), `${character} in Lesson ${lesson}`).not.toThrow();
        }
      }
    }
  });
});

describe("highlightedStrokes", () => {
  const shi = read("示");

  it("reads space-separated stroke numbers in stroke order", () => {
    expect([...highlightedStrokes(shi, " 3 4\n5 ")]).toEqual([3, 4, 5]);
  });

  it("refuses a stroke the character does not have", () => {
    expect(() => highlightedStrokes(shi, "1 6")).toThrow("示 has strokes 1–5");
    expect(() => highlightedStrokes(shi, "0")).toThrow("示 has strokes 1–5");
    expect(() => highlightedStrokes(shi, "two")).toThrow("示 has strokes 1–5");
    expect(() => highlightedStrokes(shi, " ")).toThrow("names no strokes");
  });
});
