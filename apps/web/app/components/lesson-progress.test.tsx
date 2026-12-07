import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChapterMark } from "./lesson";
import { LessonProgress } from "./lesson-progress";

function display(character: string, labeled: boolean) {
  return (
    <div className="char-display">
      <h2 className="study-character" data-character={character} id={labeled ? `character-${character}` : undefined}>
        {character}
      </h2>
    </div>
  );
}

describe("the lesson progress strip", () => {
  afterEach(() => vi.restoreAllMocks());

  it("has a stop for every displayed character, and an unlabeled one in a commentary jumps to itself, not to the top of the page", () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this);
    });
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

    render(
      <>
        {display("亟", true)}
        <aside className="lesson-note">{display("極", false)}</aside>
        <hr className="lesson-divider" />
        {display("亙", true)}
        <LessonProgress />
      </>,
    );

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["亟", "極", "亙"]);

    fireEvent.click(screen.getByRole("button", { name: "極" }));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrolled).toEqual([screen.getByRole("heading", { name: "極" }).closest(".char-display")]);

    fireEvent.click(screen.getByRole("button", { name: "亙" }));
    expect(scrolled.at(-1)).toBe(document.querySelector("hr.lesson-divider"));
  });

  it("jumps a display with a chapter start before it to the end of the element before the marker", () => {
    Element.prototype.scrollIntoView = vi.fn();
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(window, "scrollY", "get").mockReturnValue(1000);

    render(
      <>
        {display("亟", true)}
        <aside className="lesson-note">
          <figure className="character-forms" />
          <div data-chapter-start="" />
          <p>Although it later came to mean urgent</p>
          {display("極", false)}
        </aside>
        <LessonProgress />
      </>,
    );
    const forms = document.querySelector("figure.character-forms") as HTMLElement;
    vi.spyOn(forms, "getBoundingClientRect").mockReturnValue({ bottom: 340 } as DOMRect);

    fireEvent.click(screen.getByRole("button", { name: "極" }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 1340 });
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  it("adds a stop for a ChapterMark, in reading order, that jumps to the end of the element before it", () => {
    Element.prototype.scrollIntoView = vi.fn();
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(window, "scrollY", "get").mockReturnValue(1000);

    render(
      <>
        {display("丹", true)}
        <hr className="lesson-divider" />
        <ChapterMark marker="※" />
        <p>Note:</p>
        <LessonProgress />
      </>,
    );
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["丹", "※"]);

    const divider = document.querySelector("hr.lesson-divider") as HTMLElement;
    vi.spyOn(divider, "getBoundingClientRect").mockReturnValue({ bottom: 500 } as DOMRect);
    fireEvent.click(screen.getByRole("button", { name: "※" }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 1500 });
  });

  describe("leaves enough space below the last stop for its jump to bring it to the top of the screen", () => {
    // A lesson whose last stop starts at `lastTop` and whose content ends at
    // `contentEnd`, both measured from the top of a screen 800 tall.
    // `zoom` is how much smaller the page draws the lesson on screen, as the
    // desktop layout does; the space is set in the lesson's own pixels.
    function lesson(lastTop: number, contentEnd: number, zoom = 1) {
      vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
      const view = render(
        <main className="lesson-shell" style={{ paddingBottom: "180px", height: "4000px" }}>
          <article className="lesson-manuscript">
            {display("丹", true)}
            <hr className="lesson-divider" />
            {display("主", true)}
          </article>
          <LessonProgress />
        </main>,
      );
      const shell = view.container.querySelector(".lesson-shell") as HTMLElement;
      const divider = view.container.querySelector("hr.lesson-divider") as HTMLElement;
      vi.spyOn(divider, "getBoundingClientRect").mockReturnValue({ top: lastTop } as DOMRect);
      vi.spyOn(shell, "getBoundingClientRect").mockReturnValue({ bottom: contentEnd + 180 * zoom, height: 4000 * zoom } as DOMRect);
      fireEvent(window, new Event("resize"));
      return shell;
    }

    it("a short last section gets the rest of a screen below its start", async () => {
      const shell = lesson(1000, 1300);
      await vi.waitFor(() => expect(shell.style.getPropertyValue("--lesson-end-space")).toBe("500px"));
    });

    it("on a zoomed page, measures on screen and sets the space in the lesson's own pixels", async () => {
      // 300 screen pixels below the start, 500 more needed: 1000 of the lesson's at half size.
      const shell = lesson(1000, 1300, 0.5);
      await vi.waitFor(() => expect(shell.style.getPropertyValue("--lesson-end-space")).toBe("1000px"));
    });

    it("a last section taller than the screen needs none", async () => {
      const shell = lesson(1000, 2500);
      await vi.waitFor(() => expect(shell.style.getPropertyValue("--lesson-end-space")).toBe("0px"));
    });
  });
});
