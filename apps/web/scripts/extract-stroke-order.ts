/**
 * Copy the stroke-order data the site's headwords and stroke highlights need into
 * app/content/stroke-order/, one JSON file per character, for Hanzi Writer
 * (#78). Rerun when a lesson or dictionary page adds a headword.
 *
 * Usage, from apps/web:
 *   node scripts/extract-stroke-order.ts STROKE_DATA_DIR
 *
 * STROKE_DATA_DIR holds clones of animCJK (github.com/parsimonhi/animCJK) and
 * Make Me a Hanzi (github.com/skishore/makemeahanzi). animCJK's
 * graphicsZhHant.txt (Taiwan stroke order) comes first; Make Me a Hanzi's
 * graphics.txt (mainland order) fills in what it lacks. Both are drawn from
 * AR PL UKai, the headword font, and carry the Arphic Public License
 * (public/fonts/ARPHICPL.TXT). The files are copied unchanged, so they need
 * no change notice.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { headwordFromFileName } from "../app/content/dictionary/dictionary-files.ts";

const web = join(import.meta.dirname, "..");
const outDir = join(web, "app/content/stroke-order");

type Graphics = { character: string; strokes: string[]; medians: number[][][] };

/** The characters drawn from stroke data: dictionary headwords, lesson section characters and highlighted characters. */
function headwords(): Set<string> {
  const chars = new Set<string>();
  for (const name of readdirSync(join(web, "app/content/dictionary"))) {
    const headword = headwordFromFileName(name);
    if (headword) chars.add(headword);
  }
  const lessons = join(web, "app/content/lessons");
  for (const name of readdirSync(lessons).filter((n) => n.endsWith(".mdx"))) {
    for (const [, character] of readFileSync(join(lessons, name), "utf8").matchAll(/<CharDisplay[^>]*?character="([^"]+)"/g)) {
      chars.add(character.normalize("NFKC"));
    }
    // Characters a CharacterFocus draws with some strokes highlighted.
    for (const [, list] of readFileSync(join(lessons, name), "utf8").matchAll(/<CharacterFocus[^>]*?characters?="([^"]+)"[^>]*?highlight=/g)) {
      for (const character of list.split(/\s+/).filter(Boolean)) chars.add(character.normalize("NFKC"));
    }
  }
  return chars;
}

function load(path: string, wanted: Set<string>): Map<string, Graphics> {
  const found = new Map<string, Graphics>();
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line) continue;
    const data = JSON.parse(line) as Graphics;
    if (wanted.has(data.character)) found.set(data.character, data);
  }
  return found;
}

function commit(dir: string): string {
  return execFileSync("git", ["-C", dir, "log", "-1", "--format=%h %cs"], { encoding: "utf8" }).trim();
}

function main() {
  const dataDir = process.argv[2];
  if (!dataDir) throw new Error("Usage: node scripts/extract-stroke-order.ts STROKE_DATA_DIR");
  const wanted = headwords();
  const sources = [
    { dir: "animCJK", file: "graphicsZhHant.txt", name: "animCJK graphicsZhHant.txt (Taiwan stroke order)" },
    { dir: "makemeahanzi", file: "graphics.txt", name: "Make Me a Hanzi graphics.txt (mainland stroke order)" },
  ].map((source) => ({
    ...source,
    label: `${source.name}, commit ${commit(join(dataDir, source.dir))}`,
    data: load(join(dataDir, source.dir, source.file), wanted),
  }));

  const missing: string[] = [];
  let written = 0;
  for (const character of [...wanted].sort()) {
    const source = sources.find((s) => s.data.has(character));
    if (!source) {
      missing.push(character);
      continue;
    }
    const { strokes, medians } = source.data.get(character)!;
    const file = { character, source: source.label, licence: "Arphic Public License, public/fonts/ARPHICPL.TXT", strokes, medians };
    writeFileSync(join(outDir, `${character}.json`), `${JSON.stringify(file)}\n`);
    written++;
  }
  console.log(`${written} of ${wanted.size} headwords written to app/content/stroke-order; no data: ${missing.join("") || "none"}`);
}

main();
