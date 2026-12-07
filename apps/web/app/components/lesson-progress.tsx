import { useEffect, useRef, useState } from "react";

/** Where a section counts as reached: once its start has risen above this share of the screen. */
const reachedAt = 0.25;

/**
 * Find the opening divider for a main character display. Commentary displays
 * and later displays without a divider start at their own position. A
 * `<ChapterStart />` placed before a display, with no other display or divider
 * between them, overrides both.
 */
function sectionStart(heading: HTMLElement, index: number): HTMLElement | null {
  if (heading.hasAttribute("data-progress-marker")) return heading;
  const display = heading.closest<HTMLElement>(".char-display") ?? heading;
  for (let node = display.previousElementSibling; node; node = node.previousElementSibling) {
    if (node.matches(".char-display, hr.lesson-divider")) break;
    if (node.matches("[data-chapter-start]")) return node as HTMLElement;
  }
  if (!heading.id || display.closest(".lesson-note")) return display;
  for (let node = display.previousElementSibling; node; node = node.previousElementSibling) {
    if (node.matches(".char-display")) break;
    if (node.matches("hr.lesson-divider")) return node as HTMLElement;
  }
  return index === 0 ? null : display;
}

/**
 * Where a section starts on screen. A chapter start begins where the element
 * before it ends, so the jump puts that edge at the top of the screen, under
 * the fade, and nothing of the section itself is cut.
 */
function topOf(start: HTMLElement): number {
  const before = start.matches("[data-chapter-start], .chapter-mark") ? start.previousElementSibling : null;
  return before ? before.getBoundingClientRect().bottom : start.getBoundingClientRect().top;
}

/**
 * Give the lesson enough space below its last stop's start for that stop's
 * jump to bring it to the top of the screen: the rest of a screen, less what
 * the lesson itself already has below that start. The shell's padding reads
 * the result, never going below its own floor.
 */
function fitEndSpace(last: HTMLElement) {
  const shell = last.closest<HTMLElement>(".lesson-shell");
  if (!shell) return;
  const box = shell.getBoundingClientRect();
  const style = getComputedStyle(shell);
  // The desktop layout zooms the lesson (styles.css): measurements come in
  // screen pixels, the padding in the shell's own. This is screen per own.
  const scale = box.height / parseFloat(style.height) || 1;
  // Where the lesson's content ends: the shell's bottom edge, less its padding.
  const contentEnd = box.bottom - (parseFloat(style.paddingBottom) || 0) * scale;
  const below = contentEnd - topOf(last);
  shell.style.setProperty("--lesson-end-space", `${Math.max(0, window.innerHeight - below) / scale}px`);
}

/**
 * The strip follows the lesson's character displays, marked section breaks
 * and ChapterMarks in reading order.
 */
export function LessonProgress() {
  const [characters, setCharacters] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  // Parallel to `characters`; null is the top of the page.
  const starts = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const markers = [...document.querySelectorAll<HTMLElement>(
      "h2.study-character[data-character], [data-progress-marker]",
    )];
    starts.current = markers.map(sectionStart);
    setCharacters(markers.map(({ dataset }) => dataset.progressMarker ?? dataset.character ?? ""));

    let frame = 0;
    const update = () => {
      frame = 0;
      let reached = 0;
      starts.current.forEach((start, index) => {
        const top = start ? topOf(start) : -1;
        if (top <= window.innerHeight * reachedAt) reached = index;
      });
      setCurrent(reached);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // The space depends on the screen's height and on the lesson's, which
    // grows as fonts and pictures load: measure again whenever either changes.
    const last = starts.current.at(-1);
    let fitFrame = 0;
    const fit = () => {
      fitFrame = 0;
      if (last) fitEndSpace(last);
    };
    const scheduleFit = () => {
      if (!fitFrame) fitFrame = requestAnimationFrame(fit);
    };
    const onResize = () => {
      schedule();
      scheduleFit();
    };
    const manuscript = last?.closest(".lesson-manuscript");
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleFit);
    if (manuscript) resized?.observe(manuscript);

    fit();
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      resized?.disconnect();
      last?.closest<HTMLElement>(".lesson-shell")?.style.removeProperty("--lesson-end-space");
      if (frame) cancelAnimationFrame(frame);
      if (fitFrame) cancelAnimationFrame(fitFrame);
    };
  }, []);

  if (characters.length === 0) return null;

  const jumpTo = (index: number) => {
    const start = starts.current[index];
    if (!start) window.scrollTo({ top: 0 });
    else if (start.matches("[data-chapter-start], .chapter-mark")) window.scrollTo({ top: window.scrollY + topOf(start) });
    else start.scrollIntoView({ block: "start" });
  };

  return (
    <nav aria-label="Characters in this lesson" className="lesson-progress">
      {characters.map((character, index) => (
        <button
          aria-current={index === current ? "location" : undefined}
          className={index === current ? "lesson-progress-stop lesson-progress-current" : "lesson-progress-stop"}
          key={index}
          lang="zh-Hant"
          onClick={() => jumpTo(index)}
          type="button"
        >
          {character}
        </button>
      ))}
    </nav>
  );
}
