import { act, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { quotationByTag } from "../content/quotations";
import type { Provenance, Quotation } from "../quotation-file";
import { LegacyQuote, Quote, QuoteView } from "./quote";

const daoOne = quotationByTag("wieger-001-dao-one");
const oneOrigin = quotationByTag("wieger-001-one-origin");
const heavenHighest = quotationByTag("wieger-001-heaven-highest");
const blockedAir = quotationByTag("wieger-001-blocked-air");

function textWithAuthoredBreaks(element: Element): string {
  return Array.from(element.childNodes, (node) => {
    if (node.nodeName === "BR") return "\n";
    if (node instanceof Element) return textWithAuthoredBreaks(node);
    return node.textContent ?? "";
  }).join("").replaceAll(" \n", "\n");
}

/** The first piece of the paragraph that reads exactly so. */
function piece(paragraph: Element, text: string): HTMLElement {
  const found = Array.from(paragraph.querySelectorAll<HTMLElement>("span"))
    .find((span) => span.textContent === text && !span.classList.contains("quote-source-group"));
  if (!found) throw new Error(`no piece reads "${text}"`);
  return found;
}

/** The first space between two words. */
const gap = (paragraph: Element) => piece(paragraph, " ");

function paragraphs(container: Element): [chinese: Element, english: Element] {
  const quotation = container.querySelector("blockquote.lesson-quote") as Element;
  return [quotation.children[0], quotation.children[1]];
}

afterEach(() => {
  vi.useRealTimers();
});

describe("LegacyQuote", () => {
  it("accepts inline details and retains the pending-source behavior", () => {
    const { container, rerender } = render(
      <LegacyQuote source="Book of Songs" sourceDetails="Part II, Book VI"><p>The quotation</p></LegacyQuote>,
    );
    expect(container.querySelector(".quote-source-details")).toHaveTextContent("Part II, Book VI");
    rerender(<LegacyQuote source="Book of Songs" sourceDetails="Part II, Book VI" sourcePending><p>The quotation</p></LegacyQuote>);
    expect(container.querySelector(".quote-source")?.innerHTML).toBe("Source pending");
  });

  it("preserves authored quotation content and linked provenance", () => {
    const { container } = render(
      <LegacyQuote source="The textual witness" sourceHref="https://example.com/witness">
        <p lang="zh-Hant">甲<br />乙</p>
        <p>The translation</p>
      </LegacyQuote>,
    );

    const quotation = container.querySelector("blockquote.lesson-quote");

    expect(quotation).not.toBeNull();
    expect(quotation?.children).toHaveLength(3);
    expect(quotation?.children[0]).toHaveAttribute("lang", "zh-Hant");
    expect(quotation?.children[0]).toContainHTML("甲<br>乙");
    expect(quotation?.children[1]).toHaveTextContent("The translation");

    const provenance = quotation?.children[2];
    expect(provenance).toHaveClass("quote-source");
    const sourceLink = within(provenance as HTMLElement).getByRole("link", { name: "The textual witness" });
    expect(sourceLink).toHaveAttribute("href", "https://example.com/witness");
    expect(sourceLink).toHaveAttribute("target", "_blank");
    expect(sourceLink).toHaveAttribute("rel", "noopener noreferrer");
  });
});

describe("Quote", () => {
  it("shows the quotation with its tag, its source, its author and its link", () => {
    const { container } = render(<Quote tag="wieger-001-one-origin" />);
    const quotation = container.querySelector("blockquote.lesson-quote") as Element;

    expect(Array.from(quotation.children, ({ tagName }) => tagName)).toEqual(["P", "P", "FOOTER"]);
    expect(quotation.children[0]).toHaveAttribute("lang", "zh-Hant");
    expect(quotation.children[0].textContent).toBe("一者，數之始也，物之極也。");
    expect(quotation.children[1].textContent).toBe("One is the origin of number and the utmost of things.");
    const link = within(quotation.children[2] as HTMLElement).getByRole("link", { name: "Commentary on the Dao De Jing Wang Bi" });
    expect(link).toHaveAttribute("href", expect.stringMatching(/^https:\/\/ctext\.org\/dao-de-zhen-jing-zhu#:~:text=/));
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(quotation).not.toHaveTextContent("yi1");
  });

  it("fails loudly for a tag no file carries", () => {
    expect(() => render(<Quote tag="wieger-001-no-quotation" />)).toThrow('Unknown quotation tag "wieger-001-no-quotation"');
  });
});

describe("the source of a quotation", () => {
  const withProvenance = (provenance: Omit<Provenance, "source">, author: string[] = [], link?: string): Quotation => ({
    ...oneOrigin,
    attestation: {
      ...oneOrigin.attestation,
      provenance: { source: { type: "classic", title: "Book of Songs", author }, ...provenance },
      link,
    },
  });
  const footer = (quotation: Quotation) =>
    render(<QuoteView quotation={quotation} />).container.querySelector(".quote-source") as HTMLElement;

  it.each<[string, Omit<Provenance, "source">, string[]]>([
    ["Xu Kai · vol. 35", { label: "volume", locator: "35" }, ["Xu Kai"]],
    ["Vol. 412, Biography of Wang Deng", { label: "volume", locator: "412, Biography of Wang Deng" }, []],
    ["“Quli I”, §2", { locator: "“Quli I”, §2" }, []],
    ["Xu Kai, Li Shigu", {}, ["Xu Kai", "Li Shigu"]],
  ])("reads “%s” below the title", (line, place, author) => {
    expect(footer(withProvenance(place, author)).querySelector(".quote-source-details")).toHaveTextContent(line);
  });

  it("adds no details markup when there is no author and no place", () => {
    expect(footer(withProvenance({})).innerHTML).toBe("Book of Songs");
  });

  it("links to the exact sentence, or else to the place in the source", () => {
    const place = "https://example.com/place";
    const sentence = "https://example.com/sentence";
    expect(within(footer(withProvenance({ link: place }))).getByRole("link")).toHaveAttribute("href", place);
    expect(within(footer(withProvenance({ link: place }, [], sentence))).getByRole("link")).toHaveAttribute("href", sentence);
  });
});

describe("the text of a quotation", () => {
  it("breaks its lines where the file says", () => {
    const [chinese, english] = paragraphs(render(<QuoteView quotation={daoOne} />).container);

    expect(textWithAuthoredBreaks(chinese)).toBe("惟初太始，道立於一，\n造分天地，化成萬物。");
    expect(textWithAuthoredBreaks(english)).toBe(
      "At the very beginning, at the great origin,\nthe Dao was established in One.\nIt created and separated Heaven and Earth,\ntransforming into all things.",
    );
  });

  it("keeps the space at a line break, for the screens that do not break there", () => {
    const [, english] = paragraphs(render(<QuoteView quotation={blockedAir} />).container);
    expect(english.textContent).toBe(blockedAir.translation.text);
  });

  it("marks each line break with the screen sizes it belongs to", () => {
    const quotation: Quotation = { ...daoOne, breaks: { sm: { zh: [5, 10], en: [] }, md: { zh: [10] }, xl: { zh: [] } } };
    const [chinese] = paragraphs(render(<QuoteView quotation={quotation} />).container);
    expect(Array.from(chinese.querySelectorAll("br"), (br) => br.dataset.sizes)).toEqual(["sm", "sm md lg"]);

    const [same] = paragraphs(render(<QuoteView quotation={daoOne} />).container);
    expect(Array.from(same.querySelectorAll("br"), (br) => br.dataset.sizes)).toEqual([undefined]);
  });

  it("never parts a character from the punctuation after it", () => {
    const [chinese] = paragraphs(render(<QuoteView quotation={oneOrigin} />).container);
    const groups = Array.from(chinese.querySelectorAll(".quote-source-group"), (group) => group.textContent);
    expect(groups).toEqual(["一", "者，", "數", "之", "始", "也，", "物", "之", "極", "也。"]);
  });

  it("marks the Chinese inside a translation as Chinese, and nothing else (#56)", () => {
    const [, english] = paragraphs(render(<QuoteView quotation={heavenHighest} />).container);
    const marked = Array.from(english.querySelectorAll('[lang="zh-Hant"]'), (each) => each.textContent);

    expect(marked).toEqual(["天", "一", "大"]);
    expect(piece(english, "天")).toHaveClass("quote-target-hanzi");
    expect(piece(english, "is")).not.toHaveClass("quote-target-hanzi");
  });
});

describe("highlighting", () => {
  it("lights “the” and “foundation” when the pointer rests on 本", () => {
    vi.useFakeTimers();
    const [chinese, english] = paragraphs(render(<Quote tag="wieger-001-one-foundation" />).container);

    fireEvent.pointerEnter(piece(chinese, "本"));
    act(() => vi.advanceTimersByTime(500));

    const lit = Array.from(english.querySelectorAll(".quote-token-active"), (each) => each.textContent);
    expect(lit).toEqual(["the", "foundation"]);
  });

  it("lights the punctuation of a word with it", () => {
    vi.useFakeTimers();
    const [chinese, english] = paragraphs(render(<QuoteView quotation={oneOrigin} />).container);

    fireEvent.pointerEnter(piece(chinese, "物"));
    act(() => vi.advanceTimersByTime(500));

    expect(piece(english, "things.").style.color).toBe("var(--red)");
  });

  it("keeps a word lit while the pointer crosses punctuation that no mapping covers", () => {
    vi.useFakeTimers();
    const [chinese] = paragraphs(render(<QuoteView quotation={daoOne} />).container);
    const word = piece(chinese, "始");
    const comma = piece(chinese, "，");

    fireEvent.pointerEnter(word);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerEnter(comma);

    expect(word.style.color).toBe("var(--red)");
    expect(comma.style.color).toBe("");
  });

  it("activates every member of a many-to-many mapping after the cold delay", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const quotation = container.querySelector("blockquote.lesson-quote");
    const source = quotation?.children[0] as Element;
    const target = quotation?.children[1] as Element;
    const firstMember = piece(source, "化");
    const secondMember = piece(source, "成");
    const targetMember = piece(target, "transforming");

    fireEvent.pointerEnter(firstMember);
    act(() => vi.advanceTimersByTime(499));

    expect(firstMember.style.color).toBe("");
    expect(secondMember.style.color).toBe("");
    expect(targetMember.style.color).toBe("");

    act(() => vi.advanceTimersByTime(1));

    expect(firstMember.style.color).toBe("var(--red)");
    expect(secondMember.style.color).toBe("var(--red)");
    expect(targetMember.style.color).toBe("var(--red)");
  });

  it("activates a mapping from the translation without changing rendered order", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const quotation = container.querySelector("blockquote.lesson-quote");
    const source = quotation?.children[0] as Element;
    const target = quotation?.children[1] as Element;

    fireEvent.pointerEnter(piece(target, "very"));
    act(() => vi.advanceTimersByTime(500));

    expect(piece(source, "初").style.color).toBe("var(--red)");
    expect(piece(target, "very").style.color).toBe("var(--red)");
    expect(piece(target, "beginning,").style.color).toBe("var(--red)");
    expect(textWithAuthoredBreaks(target)).toBe(
      "At the very beginning, at the great origin,\nthe Dao was established in One.\nIt created and separated Heaven and Earth,\ntransforming into all things.",
    );
  });

  it("does not restart pending activation or flicker active color within one mapping", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const source = container.querySelector("blockquote.lesson-quote")?.children[0] as Element;
    const firstMember = piece(source, "化");
    const secondMember = piece(source, "成");

    fireEvent.pointerEnter(firstMember);
    act(() => vi.advanceTimersByTime(400));
    fireEvent.pointerEnter(secondMember);
    act(() => vi.advanceTimersByTime(100));

    expect(firstMember.style.color).toBe("var(--red)");
    expect(secondMember.style.color).toBe("var(--red)");

    fireEvent.pointerEnter(firstMember);
    expect(firstMember.style.color).toBe("var(--red)");
    expect(secondMember.style.color).toBe("var(--red)");
  });

  it("clears immediately when the pointer enters an unmapped source or target token", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const quotation = container.querySelector("blockquote") as Element;
    const source = quotation.children[0] as Element;
    const target = quotation.children[1] as Element;
    const mappedOne = piece(source, "初");

    fireEvent.pointerEnter(mappedOne);
    act(() => vi.advanceTimersByTime(500));
    expect(mappedOne.style.color).toBe("var(--red)");

    fireEvent.pointerEnter(piece(source, "惟"));

    expect(mappedOne.style.color).toBe("");

    const targetOne = piece(target, "very");
    fireEvent.pointerEnter(targetOne);
    act(() => vi.advanceTimersByTime(300));
    expect(targetOne.style.color).toBe("var(--red)");

    fireEvent.pointerEnter(piece(target, "At"));
    expect(targetOne.style.color).toBe("");
  });

  it("cancels pending work and clears active color when either paragraph is left", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const quotation = container.querySelector("blockquote") as Element;
    const source = quotation.children[0] as Element;
    const target = quotation.children[1] as Element;
    const sourceOne = piece(source, "初");
    const targetOne = piece(target, "very");

    fireEvent.pointerEnter(sourceOne);
    act(() => vi.advanceTimersByTime(400));
    fireEvent.pointerLeave(source);
    act(() => vi.advanceTimersByTime(100));
    expect(sourceOne.style.color).toBe("");

    fireEvent.pointerEnter(targetOne);
    act(() => vi.advanceTimersByTime(500));
    expect(targetOne.style.color).toBe("var(--red)");

    fireEvent.pointerLeave(target);
    expect(targetOne.style.color).toBe("");
  });

  it("retains active mapping A until mapping B activates after the warm delay", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const quotation = container.querySelector("blockquote") as Element;
    const source = quotation.children[0] as Element;
    const target = quotation.children[1] as Element;
    const mappingA = piece(source, "初");
    const mappingB = piece(source, "太");

    fireEvent.pointerEnter(mappingA);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerEnter(mappingB);
    act(() => vi.advanceTimersByTime(299));

    expect(mappingA.style.color).toBe("var(--red)");
    expect(mappingB.style.color).toBe("");

    act(() => vi.advanceTimersByTime(1));

    expect(mappingA.style.color).toBe("");
    expect(mappingB.style.color).toBe("var(--red)");
    expect(piece(target, "great").style.color).toBe("var(--red)");
  });

  it("uses the warm delay only during the 500 ms grace period", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const source = container.querySelector("blockquote")?.children[0] as Element;
    const mappingA = piece(source, "初");
    const mappingB = piece(source, "太");

    fireEvent.pointerEnter(mappingA);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerEnter(piece(source, "惟"));
    fireEvent.pointerEnter(mappingB);
    act(() => vi.advanceTimersByTime(299));
    expect(mappingB.style.color).toBe("");

    act(() => vi.advanceTimersByTime(1));
    expect(mappingB.style.color).toBe("var(--red)");

    fireEvent.pointerEnter(piece(source, "惟"));
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerEnter(mappingA);
    act(() => vi.advanceTimersByTime(300));
    expect(mappingA.style.color).toBe("");

    act(() => vi.advanceTimersByTime(200));
    expect(mappingA.style.color).toBe("var(--red)");
  });

  it("retains the active mapping across target whitespace and an internal gap", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const target = container.querySelector("blockquote")?.children[1] as Element;
    const targetOne = piece(target, "very");

    fireEvent.pointerEnter(targetOne);
    act(() => vi.advanceTimersByTime(500));
    expect(targetOne.style.color).toBe("var(--red)");

    fireEvent.pointerEnter(gap(target));
    expect(targetOne.style.color).toBe("var(--red)");

    fireEvent.pointerEnter(target);
    expect(targetOne.style.color).toBe("var(--red)");
  });

  it("cancels pending timers when the quotation changes or the quotation unmounts", () => {
    vi.useFakeTimers();

    // 太 takes the place of 初 as the first mapping.
    const replacement: Quotation = { ...daoOne, mappings: [{ zh: [[2, 3]], en: [[0, 2]] }] };
    const quoteRender = render(<QuoteView quotation={daoOne} />);
    const originalSource = quoteRender.container.querySelector("blockquote")?.children[0] as Element;

    fireEvent.pointerEnter(piece(originalSource, "初"));
    act(() => vi.advanceTimersByTime(400));
    quoteRender.rerender(<QuoteView quotation={replacement} />);
    act(() => vi.advanceTimersByTime(100));

    const replacementSource = quoteRender.container.querySelector("blockquote")?.children[0] as Element;
    const replacementMember = piece(replacementSource, "太");
    expect(replacementMember.style.color).toBe("");

    fireEvent.pointerEnter(replacementMember);
    act(() => vi.advanceTimersByTime(499));
    expect(replacementMember.style.color).toBe("");
    act(() => vi.advanceTimersByTime(1));
    expect(replacementMember.style.color).toBe("var(--red)");

    quoteRender.unmount();

    const pendingRender = render(<QuoteView quotation={daoOne} />);
    const pendingSource = pendingRender.container.querySelector("blockquote")?.children[0] as Element;
    fireEvent.pointerEnter(piece(pendingSource, "初"));
    expect(vi.getTimerCount()).toBe(1);

    pendingRender.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("activates, toggles, switches, and clears mappings immediately on touch", () => {
    vi.useFakeTimers();

    const { container } = render(
      <div>
        <QuoteView quotation={daoOne} />
        <button type="button">Outside the quotation</button>
      </div>,
    );
    const quotation = container.querySelector("blockquote") as Element;
    const source = quotation.children[0] as Element;
    const target = quotation.children[1] as Element;
    const sourceOne = piece(source, "初");
    const targetOne = piece(target, "very");
    const otherMapping = piece(source, "太");

    fireEvent.touchStart(sourceOne);
    expect(sourceOne.style.color).toBe("var(--red)");
    expect(targetOne.style.color).toBe("var(--red)");
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.touchStart(sourceOne);
    expect(sourceOne.style.color).toBe("");

    fireEvent.touchStart(otherMapping);
    expect(otherMapping.style.color).toBe("var(--red)");
    fireEvent.touchStart(targetOne);
    expect(otherMapping.style.color).toBe("");
    expect(sourceOne.style.color).toBe("var(--red)");

    fireEvent.touchStart(piece(source, "惟"));
    expect(sourceOne.style.color).toBe("");

    fireEvent.touchStart(targetOne);
    fireEvent.touchStart(within(container).getByRole("button", { name: "Outside the quotation" }));
    expect(targetOne.style.color).toBe("");
  });

  it("keeps touch selection exclusive across quotations", () => {
    const { container } = render(
      <>
        <QuoteView quotation={oneOrigin} />
        <QuoteView quotation={daoOne} />
      </>,
    );
    const quotations = container.querySelectorAll("blockquote");
    const firstSource = quotations[0].children[0] as Element;
    const secondSource = quotations[1].children[0] as Element;
    const firstMapping = piece(firstSource, "一");
    const secondMapping = piece(secondSource, "初");

    fireEvent.touchStart(firstMapping);
    expect(firstMapping.style.color).toBe("var(--red)");

    fireEvent.touchStart(secondMapping);
    expect(firstMapping.style.color).toBe("");
    expect(secondMapping.style.color).toBe("var(--red)");
  });

  it("cancels hover work, resets warmth, and guards synthetic pointer events after touch", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const source = container.querySelector("blockquote")?.children[0] as Element;
    const mappingA = piece(source, "初");
    const mappingB = piece(source, "太");

    fireEvent.pointerEnter(mappingA);
    act(() => vi.advanceTimersByTime(500));
    fireEvent.pointerEnter(piece(source, "惟"));
    expect(vi.getTimerCount()).toBe(1);

    fireEvent.touchStart(mappingB);
    expect(mappingB.style.color).toBe("var(--red)");
    expect(vi.getTimerCount()).toBe(0);

    fireEvent.touchStart(mappingB);
    fireEvent.pointerEnter(mappingB);
    act(() => vi.advanceTimersByTime(500));
    expect(mappingB.style.color).toBe("");
    expect(vi.getTimerCount()).toBe(0);

    act(() => vi.advanceTimersByTime(1));
    fireEvent.pointerEnter(mappingA);
    act(() => vi.advanceTimersByTime(300));
    expect(mappingA.style.color).toBe("");
    act(() => vi.advanceTimersByTime(200));
    expect(mappingA.style.color).toBe("var(--red)");
  });

  it("replaces and removes document touch coordination with the quotation lifecycle", () => {
    const addEventListener = vi.spyOn(document, "addEventListener");
    const removeEventListener = vi.spyOn(document, "removeEventListener");
    const quoteRender = render(<QuoteView quotation={daoOne} />);
    const firstTouchListener = addEventListener.mock.calls.find(([type]) => type === "touchstart")?.[1];

    expect(firstTouchListener).toBeDefined();

    quoteRender.rerender(<QuoteView quotation={{ ...daoOne }} />);
    const touchListeners = addEventListener.mock.calls.filter(([type]) => type === "touchstart");
    const replacementTouchListener = touchListeners.at(-1)?.[1];

    expect(removeEventListener).toHaveBeenCalledWith("touchstart", firstTouchListener);
    expect(replacementTouchListener).not.toBe(firstTouchListener);

    quoteRender.unmount();
    expect(removeEventListener).toHaveBeenCalledWith("touchstart", replacementTouchListener);
  });

  it("changes only active text color and removes its presentation immediately on clear", () => {
    vi.useFakeTimers();

    const { container } = render(<QuoteView quotation={daoOne} />);
    const source = container.querySelector("blockquote")?.children[0] as Element;
    const activeToken = piece(source, "初");
    const restingToken = piece(source, "惟");

    fireEvent.pointerEnter(activeToken);
    act(() => vi.advanceTimersByTime(500));

    expect(activeToken).toHaveClass("quote-token-active");
    expect(activeToken.style.color).toBe("var(--red)");
    expect(activeToken.style.background).toBe("");
    expect(activeToken.style.fontWeight).toBe("");
    expect(activeToken.style.opacity).toBe("");
    expect(activeToken.style.padding).toBe("");
    expect(restingToken).not.toHaveClass("quote-token-active");
    expect(restingToken.getAttribute("style")).toBeNull();

    fireEvent.pointerEnter(restingToken);

    expect(activeToken).not.toHaveClass("quote-token-active");
    expect(activeToken.style.color).toBe("");
  });
});
