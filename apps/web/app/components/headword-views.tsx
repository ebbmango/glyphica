import { type PointerEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

import { strokeGroups } from "../content/stroke-groups";
import { type StrokeOrder, useStrokeOrderIfAny } from "../content/stroke-order";
import { linkStrokeGroups } from "../lib/part-lighting";

// Font Awesome 7.3.1 (solid): `a` and `list-ol` from Font Awesome Free (CC BY 4.0),
// `scribble` from Font Awesome Pro under the site owner's licence; recorded in Hylia Licences.md.
const headwordViews = [
  { view: "character", label: "Character", path: "M349.5 115.7C344.6 103.8 332.9 96 320 96C307.1 96 295.4 103.8 290.5 115.7C197.2 339.7 143.8 467.7 130.5 499.7C123.7 516 131.4 534.7 147.7 541.5C164 548.3 182.7 540.6 189.5 524.3L221.3 448L418.6 448L450.4 524.3C457.2 540.6 475.9 548.3 492.2 541.5C508.5 534.7 516.2 516 509.4 499.7C496.1 467.7 442.7 339.7 349.4 115.7zM392 384L248 384L320 211.2L392 384z" },
  { view: "animation", label: "Stroke animation", path: "M234 87.3C250.5 72.3 272 64 294.3 64L295.4 64C344.3 64 384 103.7 384 152.6C384 176.1 374.7 198.6 358.1 215.2L167.2 406.1C162.6 410.7 160 417 160 423.5C160 437.1 171 448.1 184.6 448.1C191.1 448.1 197.4 445.5 202 440.9L424.8 217.9C441.4 201.3 463.9 192 487.4 192C536.3 192 576 231.7 576 280.6C576 304.1 566.7 326.6 550.1 343.2L461.9 431.4C453.1 440.2 448.1 452.3 448.1 464.8C448.1 490.8 469.2 511.9 495.1 511.9C501.3 511.9 507.5 510.4 513.1 507.7L529.8 499.3C545.6 491.4 564.8 497.8 572.7 513.6C580.6 529.4 574.2 548.6 558.4 556.5L541.6 565C527.1 572.2 511.2 576 495 576C433.6 576 384 526.1 384 464.9C384 435.4 395.7 407.1 416.6 386.2L504.8 298C509.4 293.4 512 287.1 512 280.6C512 267 501 256 487.4 256C480.9 256 474.6 258.6 470 263.2L247.2 486.1C230.6 502.7 208.1 512 184.6 512C135.7 512 96 472.3 96 423.4C96 399.9 105.3 377.4 121.9 360.8L312.8 169.9C317.4 165.3 320 159 320 152.5C320 138.9 309 127.9 295.4 127.9L294.3 127.9C287.9 127.9 281.7 130.3 277 134.6L117.5 279.7C104.4 291.6 84.2 290.6 72.3 277.5C60.4 264.4 61.4 244.2 74.5 232.3L234 87.3z" },
  { view: "components", label: "Components", path: "M64 136C64 122.8 74.7 112 88 112L136 112C149.3 112 160 122.7 160 136L160 240L184 240C197.3 240 208 250.7 208 264C208 277.3 197.3 288 184 288L88 288C74.7 288 64 277.3 64 264C64 250.7 74.7 240 88 240L112 240L112 160L88 160C74.7 160 64 149.3 64 136zM94.4 365.2C105.8 356.6 119.7 352 134 352L138.9 352C172.6 352 200 379.4 200 413.1C200 432.7 190.6 451 174.8 462.5L150.8 480L184 480C197.3 480 208 490.7 208 504C208 517.3 197.3 528 184 528L93.3 528C77.1 528 64 514.9 64 498.7C64 489.3 68.5 480.5 76.1 475L146.6 423.7C150 421.2 152 417.3 152 413.1C152 405.9 146.1 400 138.9 400L134 400C130.1 400 126.3 401.3 123.2 403.6L102.4 419.2C91.8 427.2 76.8 425 68.8 414.4C60.8 403.8 63 388.8 73.6 380.8L94.4 365.2zM288 128L544 128C561.7 128 576 142.3 576 160C576 177.7 561.7 192 544 192L288 192C270.3 192 256 177.7 256 160C256 142.3 270.3 128 288 128zM288 288L544 288C561.7 288 576 302.3 576 320C576 337.7 561.7 352 544 352L288 352C270.3 352 256 337.7 256 320C256 302.3 270.3 288 288 288zM288 448L544 448C561.7 448 576 462.3 576 480C576 497.7 561.7 512 544 512L288 512C270.3 512 256 497.7 256 480C256 462.3 270.3 448 288 448z" },
] as const;

export type HeadwordView = (typeof headwordViews)[number]["view"];

/**
 * The three ways to see the headword, as small icons above it: the character
 * itself, its strokes animated (#78), and its components, the strokes grouped
 * by Wieger's reading. Picking the animation again replays it.
 */
export function HeadwordViews({ current, onPick }: { current: HeadwordView; onPick: (view: HeadwordView) => void }) {
  return (
    <div aria-label="Headword view" className="headword-views" role="group">
      {headwordViews.map(({ view, label, path }) => (
        <button
          aria-label={label}
          aria-pressed={view === current}
          className="headword-view"
          key={view}
          onClick={() => onPick(view)}
          title={label}
          type="button"
        >
          <svg aria-hidden="true" fill="currentColor" focusable="false" viewBox="0 0 640 640">
            <path d={path} />
          </svg>
        </button>
      ))}
    </div>
  );
}

/** The stroke data's own square; CSS scales a drawing of it to 1em. */
const drawingSize = 1024;
/** Places the data's y-up coordinates in the square (the data's baseline sits 124 above its bottom). */
const dataTransform = "scale(1, -1) translate(0, -900)";
/** How fast the pen moves along a stroke's centre line, in data units per millisecond. */
const penSpeed = 1.2;
/** The pause between strokes, in milliseconds. */
const strokeGap = 250;
/** The pen's width, wide enough to cover the broadest stroke; the stroke's outline clips it. */
const penWidth = 128;

type TimedStroke = { outline: string; pen: string; length: number; start: number; end: number };

/**
 * When each stroke is drawn, in milliseconds from the start: one after another,
 * each taking as long as the pen needs to run its centre line. The pen's path
 * starts half a pen width before the centre line, so its round tip covers the
 * stroke's start.
 */
export function strokeTimeline(data: StrokeOrder): { strokes: TimedStroke[]; total: number } {
  let time = 0;
  const strokes = data.strokes.map((outline, index) => {
    const [first, second = first, ...rest] = data.medians[index];
    const dx = second[0] - first[0];
    const dy = second[1] - first[1];
    const step = Math.hypot(dx, dy) || 1;
    const start: [number, number] = [first[0] - (dx / step) * (penWidth / 2), first[1] - (dy / step) * (penWidth / 2)];
    const points = [start, first, second, ...rest];
    let length = 0;
    for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const timed = { outline, pen: `M${points.map((point) => point.join(" ")).join("L")}`, length, start: time, end: time + length / penSpeed };
    time = timed.end + strokeGap;
    return timed;
  });
  return { strokes, total: Math.max(0, time - strokeGap) };
}

/**
 * The character as it stands `time` milliseconds into its animation: strokes
 * already drawn in full, the current one as far as the pen has run (a wide
 * line along its centre, clipped to its outline), later ones not yet.
 */
function StrokeDrawing({ timeline, time }: { timeline: ReturnType<typeof strokeTimeline>; time: number }) {
  const id = useId();
  return (
    <svg viewBox={`0 0 ${drawingSize} ${drawingSize}`}>
      <g transform={dataTransform}>
        {timeline.strokes.map((stroke, index) => {
          if (time >= stroke.end) return <path d={stroke.outline} key={index} />;
          if (time <= stroke.start) return null;
          const drawn = (time - stroke.start) / (stroke.end - stroke.start);
          return (
            <g key={index}>
              <clipPath id={`${id}-${index}`}>
                <path d={stroke.outline} />
              </clipPath>
              <path
                className="stroke-pen"
                clipPath={`url(#${id}-${index})`}
                d={stroke.pen}
                strokeDasharray={`${stroke.length} ${stroke.length}`}
                strokeDashoffset={stroke.length * (1 - drawn)}
                strokeWidth={penWidth}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** The character standing still, every stroke drawn. */
function StillDrawing({ data }: { data: StrokeOrder }) {
  return (
    <span aria-hidden="true" className="headword-drawing">
      <svg viewBox={`0 0 ${drawingSize} ${drawingSize}`}>
        <g transform={dataTransform}>
          {data.strokes.map((outline, index) => <path d={outline} key={index} />)}
        </g>
      </svg>
    </span>
  );
}

type AnimationState = "playing" | "paused" | "finished";

/**
 * The strokes drawn one by one, from the start. A click pauses or resumes, or
 * restarts once finished; dragging left or right winds the animation back or
 * forward, the drawing's width spanning the whole of it.
 */
function StrokeAnimation({ data }: { data: StrokeOrder }) {
  const timeline = useMemo(() => strokeTimeline(data), [data]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const timeRef = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);

  const seek = (to: number) => {
    timeRef.current = Math.min(Math.max(to, 0), timeline.total);
    setTime(timeRef.current);
  };

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const elapsed = last === null ? 0 : now - last;
      last = now;
      seek(timeRef.current + elapsed);
      if (timeRef.current >= timeline.total) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, timeline]);

  const state: AnimationState = playing ? "playing" : time >= timeline.total ? "finished" : "paused";

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { x: event.clientX, from: timeRef.current, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    const current = drag.current;
    if (!current) return;
    const dx = event.clientX - current.x;
    if (!current.moved && Math.abs(dx) < 4) return;
    current.moved = true;
    setPlaying(false);
    const width = event.currentTarget.getBoundingClientRect().width || 100;
    seek(current.from + (dx / width) * timeline.total);
  };
  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current || current.moved) return;
    if (state === "finished") seek(0);
    setPlaying(state !== "playing");
  };

  return (
    <span
      aria-hidden="true"
      className="headword-drawing headword-animation"
      data-state={state}
      data-time={Math.round(time)}
      onPointerCancel={() => (drag.current = null)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <StrokeDrawing time={time} timeline={timeline} />
    </span>
  );
}

/**
 * The invisible margins that help the pointer find a thin stroke or a dot, as
 * outline widths in data units (half falls outside the stroke; the widest
 * reaches about 8px at headword size). Laid widest first under the ink, so a
 * stroke's ink always wins, and between strokes about the nearest one does.
 */
export const haloWidths = [160, 130, 100, 70, 40];

/**
 * The headword drawn in its components: each group of strokes (stroke-groups)
 * in its own <g>, so pointing at any stroke of a group lights that whole group.
 * In a lesson, a named group and the `<PartWords>` naming it light together
 * while this view shows (see `linkStrokeGroups`).
 */
function HeadwordParts({ character, data }: { character: string; data: StrokeOrder }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const drawing = ref.current;
    return drawing ? linkStrokeGroups(drawing.closest<HTMLElement>(".char-display") ?? drawing) : undefined;
  }, [character, data]);
  const groups = strokeGroups(character, data.strokes.length).map(({ strokes, name }) => ({ strokes, key: strokes.join(" "), name: name ?? strokes.join(" ") }));
  return (
    <span aria-hidden="true" className="headword-drawing headword-parts" ref={ref}>
      <svg viewBox={`0 0 ${drawingSize} ${drawingSize}`}>
        <g transform={dataTransform}>
          {haloWidths.flatMap((width) => groups.map(({ strokes, key, name }) => (
            <g className="stroke-halo" data-group={name} key={`${width}-${key}`} strokeWidth={width}>
              {strokes.map((stroke) => <path d={data.strokes[stroke - 1]} key={stroke} />)}
            </g>
          )))}
          {groups.map(({ strokes, key, name }) => (
            <g className="stroke-group" data-group={name} data-strokes={key} key={key}>
              {strokes.map((stroke) => <path d={data.strokes[stroke - 1]} key={stroke} />)}
            </g>
          ))}
        </g>
      </svg>
    </span>
  );
}

type HeadwordProps = {
  character: string;
  heading: "h1" | "h2";
  className: string;
  id?: string;
  /** Wraps what the heading shows in the character view, as a lesson wraps its character in a link to the dictionary page. */
  wrap?: (content: ReactNode) => ReactNode;
};

/**
 * A headword with its views above it. Where the character has stroke data it is
 * drawn from that data, so the animation plays on the very shape shown; the
 * font shows it until the data arrives, and for characters without data. The
 * text stays in the heading, hidden, for screen readers, search and copying.
 * Each view has its own clicks: the character view follows `wrap`'s link, the
 * animation plays, pauses and scrubs, the components view only lights groups.
 */
export function Headword({ character, heading: Heading, className, id, wrap = (content) => content }: HeadwordProps) {
  const [view, setView] = useState<HeadwordView>("character");
  const [replays, setReplays] = useState(0);
  const data = useStrokeOrderIfAny(character);

  const pick = (picked: HeadwordView) => {
    setView(picked);
    if (picked === "animation") setReplays((count) => count + 1);
  };

  const text = <span className={data ? "visually-hidden" : undefined}>{character}</span>;
  let content: ReactNode;
  if (!data || view === "character") {
    content = wrap(<>{text}{data ? <StillDrawing data={data} /> : null}</>);
  } else if (view === "animation") {
    content = <>{text}<StrokeAnimation data={data} key={replays} /></>;
  } else {
    content = <>{text}<HeadwordParts character={character} data={data} /></>;
  }

  return (
    <>
      <HeadwordViews current={view} onPick={pick} />
      <Heading className={className} data-character={character} id={id} lang="zh-Hant">
        {content}
      </Heading>
    </>
  );
}
