import { Fragment, type PropsWithChildren, type Ref, useEffect, useRef, useState } from "react";

import { quotationByTag } from "../content/quotations";
import type { Provenance, Quotation } from "../quotation-file";
import { breakSizes, cutIntoPieces, type Piece, type ScreenSize, screenSizes } from "../quotation-pieces";

const coldHighlightDelay = 500;
const warmHighlightDelay = 300;
const highlightWarmthGrace = 500;
const syntheticMouseGuard = 500;

type Interaction = {
  activeMapping: number | null;
  onPointerEnter: (mapping: number | null) => void;
};

/** A run of text that lights up with the rest of its mapping. */
function PieceOfText({ className, interaction, lang, piece }: {
  className?: string;
  interaction: Interaction;
  lang?: string;
  piece: Piece;
}) {
  const { kind, mapping, text } = piece;
  const isActive = mapping !== undefined && mapping === interaction.activeMapping;

  return (
    <span
      className={[className, isActive ? "quote-token-active" : undefined].filter(Boolean).join(" ") || undefined}
      data-mapping-id={mapping}
      lang={lang}
      onPointerEnter={kind === "gap" ? undefined : () => interaction.onPointerEnter(mapping ?? null)}
      style={isActive ? { color: "var(--red)" } : undefined}
    >
      {text}
    </span>
  );
}

/** A line break on these screen sizes: always in the page, and hidden by styles.css on the other sizes. */
function LineBreak({ sizes }: { sizes: ScreenSize[] | undefined }) {
  if (!sizes) return null;
  return <br data-sizes={sizes.length === screenSizes.length ? undefined : sizes.join(" ")} />;
}

/** One character at a time, each with the punctuation around it, so that no line starts or ends with a stray mark. */
function groupWithPunctuation(pieces: Piece[], breaks: ReadonlyMap<number, unknown>): Piece[][] {
  const groups: Piece[][] = [];
  pieces.forEach((piece, index) => {
    const previous = pieces[index - 1]?.text ?? "";
    const staysWithPrevious = /^[\p{Pe}\p{Pf}\p{Po}\p{Pd}\p{Pc}]/u.test(piece.text) || /[\p{Ps}\p{Pi}]$/u.test(previous);
    if (index > 0 && staysWithPrevious && !breaks.has(piece.start)) groups[groups.length - 1].push(piece);
    else groups.push([piece]);
  });
  return groups;
}

function ChineseText({ interaction, quotation }: { interaction: Interaction; quotation: Quotation }) {
  const { attestation, breaks, mappings } = quotation;
  const sizesAt = breakSizes(breaks, "zh");
  // A line may wrap between any two characters, so each one is a piece of its own.
  const everyCharacter = [...attestation.text].keys();
  const pieces = cutIntoPieces(attestation.text, mappings.map((mapping) => mapping.zh), everyCharacter);

  return groupWithPunctuation(pieces, sizesAt).map((group) => (
    <Fragment key={group[0].start}>
      <LineBreak sizes={sizesAt.get(group[0].start)} />
      <span className="quote-source-group">
        {group.map((piece) => <PieceOfText interaction={interaction} key={piece.start} piece={piece} />)}
      </span>
    </Fragment>
  ));
}

function EnglishText({ interaction, quotation }: { interaction: Interaction; quotation: Quotation }) {
  const { breaks, mappings, translation } = quotation;
  const sizesAt = breakSizes(breaks, "en");

  return cutIntoPieces(translation.text, mappings.map((mapping) => mapping.en), sizesAt.keys()).map((piece) => (
    <Fragment key={piece.start}>
      <LineBreak sizes={sizesAt.get(piece.start)} />
      <PieceOfText
        className={piece.kind === "chinese" ? "quote-target-hanzi" : undefined}
        interaction={interaction}
        lang={piece.kind === "chinese" ? "zh-Hant" : undefined}
        piece={piece}
      />
    </Fragment>
  ));
}

const labelAbbreviations = {
  book: "book",
  chapter: "ch.",
  line: "line",
  page: "p.",
  part: "part",
  section: "§",
  volume: "vol.",
} satisfies Record<NonNullable<Provenance["label"]>, string>;

/** The line under a source's title: its authors and the place in it, as in "Xu Kai · vol. 35". */
export function sourceDetailsOf({ label, locator, source }: Provenance): string | undefined {
  const authors = source.author.join(", ");
  const place = [label && labelAbbreviations[label], locator].filter(Boolean).join(" ");
  if (!authors) return place ? place[0].toUpperCase() + place.slice(1) : undefined;
  return [authors, place].filter(Boolean).join(" · ");
}

/** Where a quotation's Chinese can be read: the exact sentence if it has a link of its own, or else the place it comes from. */
export function sourceLinkOf({ attestation }: Quotation): string | undefined {
  return attestation.link ?? attestation.provenance.link;
}

type QuoteFrameProps = PropsWithChildren<{
  provenance?: string;
  sourceDetails?: string;
  quotationRef?: Ref<HTMLQuoteElement>;
  sourceLink?: string;
  sourcePending?: boolean;
}>;

/** A quotation's provenance and optional details, linked together when a source link is available. */
export function ProvenanceName({ provenance, sourceDetails, sourceLink }: {
  provenance?: string;
  sourceDetails?: string;
  sourceLink?: string;
}) {
  const label = (
    <>
      {provenance}{provenance && sourceDetails?.trim() ? " " : null}
      <SourceDetails sourceDetails={sourceDetails} />
    </>
  );
  return sourceLink ? (
    <a href={sourceLink} rel="noopener noreferrer" target="_blank">
      {label}
    </a>
  ) : (
    label
  );
}

/** Optional locator text on its own, quieter line below the source title. */
export function SourceDetails({ sourceDetails }: { sourceDetails?: string }) {
  return sourceDetails?.trim() ? <span className="quote-source-details">{sourceDetails}</span> : null;
}

function QuoteFrame({ children, provenance, quotationRef, sourceDetails, sourceLink, sourcePending = false }: QuoteFrameProps) {
  return (
    <blockquote className="lesson-quote" ref={quotationRef}>
      {children}
      <footer className={sourcePending ? "quote-source quote-source-pending" : "quote-source"}>
        {sourcePending ? "Source pending" : (
          <ProvenanceName provenance={provenance} sourceDetails={sourceDetails} sourceLink={sourceLink} />
        )}
      </footer>
    </blockquote>
  );
}

export type QuoteProps = {
  /** The tag of a committed quotation. */
  tag: string;
};

/** A quotation in a lesson, by its tag: `<Quote tag="wieger-001-one-foundation" />`. */
export function Quote({ tag }: QuoteProps) {
  return <QuoteView quotation={quotationByTag(tag)} />;
}

/** The quotation itself: the Chinese and its translation, lighting up together, then where it comes from. */
export function QuoteView({ quotation }: { quotation: Quotation }) {
  const [activeMapping, setActiveMapping] = useState<number | null>(null);
  const frame = useRef<HTMLQuoteElement>(null);
  const pointerMapping = useRef<number | null>(null);
  const lastTouchTime = useRef(Number.NEGATIVE_INFINITY);
  const warm = useRef(false);
  const lightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const graceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLightTimer = () => {
    if (lightTimer.current !== null) {
      clearTimeout(lightTimer.current);
      lightTimer.current = null;
    }
  };

  const clearGraceTimer = () => {
    if (graceTimer.current !== null) {
      clearTimeout(graceTimer.current);
      graceTimer.current = null;
    }
  };

  const startGrace = () => {
    clearGraceTimer();
    graceTimer.current = setTimeout(() => {
      graceTimer.current = null;
      warm.current = false;
    }, highlightWarmthGrace);
  };

  const onPointerEnter = (mapping: number | null) => {
    if (Date.now() - lastTouchTime.current <= syntheticMouseGuard) return;
    if (mapping === pointerMapping.current) return;
    pointerMapping.current = mapping;
    clearLightTimer();

    if (mapping === null) {
      if (activeMapping !== null) startGrace();
      setActiveMapping(null);
      return;
    }

    lightTimer.current = setTimeout(() => {
      lightTimer.current = null;
      setActiveMapping(mapping);
      warm.current = true;
      clearGraceTimer();
    }, warm.current ? warmHighlightDelay : coldHighlightDelay);
  };

  useEffect(() => {
    pointerMapping.current = null;
    warm.current = false;
    lastTouchTime.current = Number.NEGATIVE_INFINITY;
    setActiveMapping(null);

    const onDocumentTouchStart = (event: TouchEvent) => {
      lastTouchTime.current = Date.now();
      clearLightTimer();
      clearGraceTimer();
      warm.current = false;

      const target = event.target instanceof Element ? event.target : null;
      const touched = target?.closest<HTMLElement>("[data-mapping-id]") ?? null;
      const mapping = touched && frame.current?.contains(touched) ? Number(touched.dataset.mappingId) : null;

      setActiveMapping((current) => {
        const next = mapping === current ? null : mapping;
        pointerMapping.current = next;
        return next;
      });
    };

    document.addEventListener("touchstart", onDocumentTouchStart, { passive: true });

    return () => {
      document.removeEventListener("touchstart", onDocumentTouchStart);
      clearLightTimer();
      clearGraceTimer();
    };
  }, [quotation]);

  const interaction = { activeMapping, onPointerEnter };
  const { provenance } = quotation.attestation;

  return (
    <QuoteFrame
      provenance={provenance.source.title}
      quotationRef={frame}
      sourceDetails={sourceDetailsOf(provenance)}
      sourceLink={sourceLinkOf(quotation)}
    >
      <p lang="zh-Hant" onPointerLeave={() => onPointerEnter(null)}>
        <ChineseText interaction={interaction} quotation={quotation} />
      </p>
      <p onPointerLeave={() => onPointerEnter(null)}>
        <EnglishText interaction={interaction} quotation={quotation} />
      </p>
    </QuoteFrame>
  );
}

type LegacyQuoteProps = PropsWithChildren<{
  source?: string;
  sourceDetails?: string;
  sourceHref?: string;
  sourcePending?: boolean;
}>;

export function LegacyQuote({ children, source, sourceDetails, sourceHref, sourcePending = false }: LegacyQuoteProps) {
  return (
    <QuoteFrame provenance={source} sourceDetails={sourceDetails} sourceLink={sourceHref} sourcePending={sourcePending}>
      {children}
    </QuoteFrame>
  );
}
