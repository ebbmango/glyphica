import { Children, isValidElement, type PropsWithChildren, type ReactElement, type ReactNode } from "react";

import { quotationByTag } from "../content/quotations";
import type { Quotation } from "../quotation-file";
import { HanMarkedText, lessonComponents } from "./lesson";
import { ProvenanceName, Quote, type QuoteProps, SourceDetails, sourceDetailsOf, sourceLinkOf } from "./quote";

/** The blocks MDX gives a component, without the line breaks it leaves between them. */
function blocksOf(children: ReactNode): ReactNode[] {
  return Children.toArray(children).filter((child) => typeof child !== "string" || child.trim() !== "");
}

function isElementOf(component: unknown) {
  return (child: ReactNode): child is ReactElement => isValidElement(child) && child.type === component;
}

/** The page's entries, under the Meaning tag: the build gathers them here (app/mdx/remark-dictionary-page.ts). */
export function Entries({ children }: PropsWithChildren) {
  return (
    <section className="dictionary-section">
      <h2 className="dictionary-label">Meaning:</h2>
      {children}
    </section>
  );
}

/** The page's writing outside its entries, under the Etymology tag, after a divider. */
export function Etymology({ children }: PropsWithChildren) {
  return (
    <>
      <hr className="dictionary-rule" />
      <section className="dictionary-section dictionary-etymology">
        <h2 className="dictionary-label">Etymology:</h2>
        {children}
      </section>
    </>
  );
}

/** One treatment of the headword: its readings when the build marks the page as having several entries, then its senses, numbered. */
export function Entry({ children, showReadings = false }: PropsWithChildren<{ showReadings?: boolean }>) {
  const blocks = blocksOf(children);
  const isReading = isElementOf(Reading);
  return (
    <section className="lexical-entry">
      {showReadings && <p className="dictionary-readings">{blocks.filter(isReading)}</p>}
      <ol className="dictionary-senses">{blocks.filter((block) => !isReading(block))}</ol>
    </section>
  );
}

/** One pronunciation, in pinyin; readings on one line are set apart by commas. */
export function Reading({ pinyin }: { pinyin: string }) {
  return <span className="dictionary-reading">{pinyin}</span>;
}

/** One sense of the entry: its gloss in the numbered list, folding its writing and its examples under a chevron. */
export function Sense({ children, gloss }: PropsWithChildren<{ gloss: string }>) {
  const blocks = blocksOf(children);
  const isExample = isElementOf(Quote);
  const examples = blocks.filter(isExample);

  return (
    <li className="dictionary-sense">
      {blocks.length === 0 ? (
        <span className="dictionary-gloss">
          <HanMarkedText text={gloss} />
        </span>
      ) : (
        <details open>
          <summary className="dictionary-gloss">
            <HanMarkedText text={gloss} />
          </summary>
          {blocks.filter((block) => !isExample(block))}
          {examples.length > 0 && (
            <ol className="dictionary-examples">
              {examples.map((example, index) => (
                <QuotedExample key={index} tag={(example.props as QuoteProps).tag} />
              ))}
            </ol>
          )}
        </details>
      )}
    </li>
  );
}

/** The Chinese of a quotation on one line: where a line would break without punctuation, an ideographic space. */
function attestationLine({ attestation, breaks }: Quotation): string {
  const characters = [...attestation.text];
  return characters
    .map((character, index) => {
      const needsSpace = breaks.sm.zh.includes(index) && !/\p{P}/u.test(characters[index - 1]);
      return (needsSpace ? "　" : "") + character;
    })
    .join("");
}

/** A quotation as one of a sense's examples, plainly: its Chinese, then a quieter line with its translation and its source. */
function QuotedExample({ tag }: { tag: string }) {
  const quotation = quotationByTag(tag);
  const { provenance } = quotation.attestation;
  return (
    <li className="dictionary-example">
      <span lang="zh-Hant">{attestationLine(quotation)}</span>
      <span className="dictionary-example-translation">
        <i>
          <HanMarkedText text={quotation.translation.text} />
        </i>{" "}
        <cite className="dictionary-example-source">
          <ProvenanceName provenance={provenance.source.title} sourceLink={sourceLinkOf(quotation)} />
          <SourceDetails sourceDetails={sourceDetailsOf(provenance)} />
        </cite>
      </span>
    </li>
  );
}

/**
 * What a dictionary page is written with: markdown and quotations as in lessons,
 * and its own components. A `<Sense>` shows its quotations as plain examples instead.
 */
export const dictionaryComponents = {
  LessonRule: lessonComponents.LessonRule,
  p: lessonComponents.p,
  Quote,
  Entries,
  Entry,
  Etymology,
  Reading,
  Sense,
};
