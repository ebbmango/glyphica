import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Sense } from "./dictionary";
import { Quote } from "./quote";

function example(tag: string): Element {
  const { container } = render(<ol><Sense gloss="one"><Quote tag={tag} /></Sense></ol>);
  return container.querySelector(".dictionary-example") as Element;
}

describe("a quotation as a sense's example", () => {
  it("shows the source, linked, with its author and place below it", () => {
    const source = example("wieger-002-fawning-kindliness").querySelector(".dictionary-example-source");
    expect(source?.querySelector("a")).toHaveTextContent("Shuowen Jiezi Xizhuan");
    expect(source?.querySelector(".quote-source-details")).toHaveTextContent("Xu Kai · vol. 35");
  });

  it("adds no details markup when the source has no author and no place", () => {
    expect(example("wieger-001-dao-one").querySelector(".quote-source-details")).toBeNull();
  });

  it("writes the Chinese on one line, with a wide space where a line ends without punctuation", () => {
    const chinese = (tag: string) => example(tag).querySelector('[lang="zh-Hant"]')?.textContent;
    expect(chinese("wieger-001-blood-energy")).toBe("少之時，血氣未定　及其壯也，血氣方剛　及其老也，血氣既衰");
    expect(chinese("wieger-001-dao-one")).toBe("惟初太始，道立於一，造分天地，化成萬物。");
  });
});
