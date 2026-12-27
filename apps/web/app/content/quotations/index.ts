import { parseQuotation, type Quotation, repeatedNames } from "../../quotation-file";

// Every committed quotation, checked as the module loads: an invalid file, or
// an ID or tag used twice, stops the build before any page is pre-rendered.
const files = import.meta.glob<unknown>("./*.json", { eager: true, import: "default" });
const byFile = new Map(
  Object.entries(files).map(([path, value]) => {
    const file = path.replace(/^\.\//, "");
    return [file, parseQuotation(value, file)];
  }),
);
const problems = repeatedNames(byFile);
if (problems.length > 0) throw new Error(problems.join("\n"));

/** Every committed quotation by its tag. */
export const quotations: ReadonlyMap<string, Quotation> = new Map(
  Array.from(byFile.values(), (quotation) => [quotation.tag, quotation]),
);

/** The quotation with this tag. Throws for a tag that no file carries. */
export function quotationByTag(tag: string): Quotation {
  const quotation = quotations.get(tag);
  if (!quotation) throw new Error(`Unknown quotation tag "${tag}": no file in app/content/quotations carries it`);
  return quotation;
}
