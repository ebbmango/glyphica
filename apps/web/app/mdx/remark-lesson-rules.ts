/**
 * The horizontal rules a lesson writes as tags:
 *
 *   <hr/>                     dashed
 *   <hr solid/>               solid
 *   <hr chapter="※"/>         either kind, plus a stop on the chapter strip
 *
 * MDX hands a tag written in the file to the page as it is, past the
 * components a page is given, so this plugin renames each `<hr>` to the
 * `LessonRule` component. Markdown's `---` is retired: it fails the build, so
 * every rule in a file reads the same way. A misspelt attribute fails too,
 * naming the file.
 */

import { attributeValue, findComponents, type MdastNode } from "./mdx-tree.ts";

export default function remarkLessonRules() {
  return (tree: MdastNode, file: { path?: string }) => {
    const fileName = (file.path ?? "").split(/[\\/]/).at(-1) || "This page";
    const fail = (problem: string): never => {
      throw new Error(`${fileName}: ${problem}`);
    };

    if (containsThematicBreak(tree)) fail("write a rule as <hr/> or <hr solid/>, not ---");

    for (const rule of findComponents(tree, "hr")) {
      if (rule.children?.length) fail("<hr/> closes itself and holds no text");
      for (const attribute of rule.attributes ?? []) {
        if (attribute.type !== "mdxJsxAttribute" || (attribute.name !== "solid" && attribute.name !== "chapter")) {
          fail('<hr/> takes only solid and chapter="…"');
        }
      }
      if (attributeValue(rule, "solid") !== undefined && attributeValue(rule, "solid") !== null) {
        fail("<hr solid/> writes solid bare");
      }
      const chapter = attributeValue(rule, "chapter");
      const hasChapter = rule.attributes?.some((attribute) => attribute.name === "chapter");
      if (hasChapter && (typeof chapter !== "string" || chapter.trim() === "")) {
        fail('<hr chapter="…"/> needs the strip\'s symbol in quotes, as in chapter="上"');
      }
      rule.name = "LessonRule";
    }
  };
}

function containsThematicBreak(node: MdastNode): boolean {
  return node.type === "thematicBreak" || (node.children ?? []).some(containsThematicBreak);
}
