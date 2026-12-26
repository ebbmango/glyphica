// Checks quotation files against docs/quotation-contract.md.
//
//   node scripts/validate-quotations.ts            every file in app/content/quotations
//   node scripts/validate-quotations.ts FILE...    these files, wherever they are
//
// With no arguments each file must also be named by its tag, and no two may
// share an ID or a tag. Exits 1 on any problem.

import { readdirSync, readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";

import { parseQuotation, type Quotation, QuotationFileError, repeatedNames } from "../app/quotation-file.ts";

const directory = resolve(import.meta.dirname, "../app/content/quotations");
// pnpm runs scripts inside apps/web; INIT_CWD is where the command was typed.
const invokedFrom = process.env.INIT_CWD ?? process.cwd();
const given = process.argv.slice(2);
const problems: string[] = [];
const valid = new Map<string, Quotation>();

const files = given.length > 0
  ? given.map((path) => resolve(invokedFrom, path))
  : readdirSync(directory)
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => resolve(directory, name));

for (const file of files) check(file);
if (given.length === 0) {
  for (const [file, { tag }] of valid) {
    if (basename(file) !== `${tag}.json`) problems.push(`${file}: must be named ${tag}.json, by its tag`);
  }
  problems.push(...repeatedNames(valid));
}

if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`${problems.length} problem(s) in quotation files`);
  process.exit(1);
}
console.log(`${files.length} quotation file(s) valid`);

function label(file: string): string {
  const fromHere = relative(invokedFrom, file);
  return fromHere && !fromHere.startsWith("..") ? fromHere : file;
}

function check(file: string) {
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    problems.push(`${label(file)}: ${error instanceof SyntaxError ? "is not valid JSON: " : ""}${(error as Error).message}`);
    return;
  }

  try {
    valid.set(label(file), parseQuotation(value, label(file)));
  } catch (error) {
    if (!(error instanceof QuotationFileError)) throw error;
    problems.push(error.message);
  }
}
