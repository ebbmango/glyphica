import type { Options } from "@mdx-js/rollup";

// Vite's config loader wants the extension on imports reached from a config file.
import rehypeHanRuns from "./rehype-han-runs.ts";
import remarkDictionaryPage from "./remark-dictionary-page.ts";
import remarkLessonCharacters from "./remark-lesson-characters.ts";
import remarkLessonHeader from "./remark-lesson-header.ts";
import remarkLessonRules from "./remark-lesson-rules.ts";
import remarkCharacterForms from "./remark-character-forms.ts";

/** How lessons and dictionary pages compile, for the app build and for the tests alike. */
export const mdxOptions: Options = {
  remarkPlugins: [remarkLessonHeader, remarkLessonRules, remarkLessonCharacters, remarkDictionaryPage, remarkCharacterForms],
  rehypePlugins: [rehypeHanRuns],
};
