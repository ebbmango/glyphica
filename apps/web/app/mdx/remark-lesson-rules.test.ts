import { join } from "node:path";
import { render } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { lessonComponents } from "../components/lesson";
import { compileDictionaryPage, dictionaryDirectory } from "../test/compile-dictionary-page";

const lessonTwo = join(dictionaryDirectory, "../lessons/002.mdx");
const header = '<LessonHeader number={2} subtitle="About 二." />\n\n';

async function rules(source: string) {
  const { default: Content } = await compileDictionaryPage(header + source, lessonTwo);
  const { container } = render(createElement(Content, { components: lessonComponents }));
  return [...container.querySelectorAll("hr")];
}

describe("remarkLessonRules", () => {
  it("draws <hr/> dashed and <hr solid/> solid", async () => {
    const [dashed, solid] = await rules("A.\n\n<hr/>\n\nB.\n\n<hr solid/>\n\nC.");

    expect(dashed).toHaveClass("lesson-divider", "lesson-divider-dashed");
    expect(solid).toHaveClass("lesson-divider", "lesson-divider-solid");
  });

  it("puts chapter on the rule as the strip's marker, on either kind", async () => {
    const [dashed, solid] = await rules('<hr chapter="※"/>\n\nA.\n\n<hr solid chapter="上"/>\n\nB.');

    expect(dashed).toHaveAttribute("data-progress-marker", "※");
    expect(dashed).toHaveClass("lesson-divider-dashed");
    expect(solid).toHaveAttribute("data-progress-marker", "上");
    expect(solid).toHaveClass("lesson-divider-solid");
  });

  it("finds rules inside other components", async () => {
    const [rule] = await rules("<Commentary>\n\nA.\n\n<hr/>\n\nB.\n\n</Commentary>");
    expect(rule).toHaveClass("lesson-divider-dashed");
  });

  it("refuses markdown's ---, naming the file", async () => {
    await expect(rules("A.\n\n---\n\nB.")).rejects.toThrow("002.mdx: write a rule as <hr/> or <hr solid/>, not ---");
  });

  it.each([
    ['<hr className="x"/>', 'takes only solid and chapter="…"'],
    ['<hr solid="yes"/>', "writes solid bare"],
    ['<hr chapter=""/>', "needs the strip's symbol in quotes"],
    ["<hr chapter={x}/>", "needs the strip's symbol in quotes"],
    ["<hr>text</hr>", "holds no text"],
  ])("refuses %s", async (tag, message) => {
    await expect(rules(`A.\n\n${tag}\n\nB.`)).rejects.toThrow(message);
  });
});
