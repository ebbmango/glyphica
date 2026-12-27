import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRoutesStub, Link } from "react-router";
import { describe, expect, it } from "vitest";

import type { StrokeOrder } from "../content/stroke-order";
import { Headword, strokeTimeline } from "./headword-views";
import { PartWords } from "./lesson";

const strokeData = (character: string): StrokeOrder =>
  JSON.parse(readFileSync(join(import.meta.dirname, "../content/stroke-order", `${character}.json`), "utf8"));

/** A lesson's headword: linked to its dictionary page in the character view. */
function renderLinked(character: string) {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => <Headword character={character} className="study-character" heading="h2" wrap={(content) => <Link to="/page">{content}</Link>} />,
    },
  ]);
  return render(<Stub />);
}

const drawn = (container: HTMLElement) => waitFor(() => expect(container.querySelector(".headword-drawing svg")).not.toBeNull());

const click = (element: Element, x = 50) => {
  fireEvent.pointerDown(element, { clientX: x, pointerId: 1 });
  fireEvent.pointerUp(element, { clientX: x, pointerId: 1 });
};

const drag = (element: Element, from: number, to: number) => {
  fireEvent.pointerDown(element, { clientX: from, pointerId: 1 });
  fireEvent.pointerMove(element, { clientX: to, pointerId: 1 });
  fireEvent.pointerUp(element, { clientX: to, pointerId: 1 });
};

describe("Headword", () => {
  it("draws a character with stroke data from that data, keeping its text for screen readers", async () => {
    const { container } = render(<Headword character="三" className="dictionary-headword" heading="h1" />);

    await drawn(container);
    expect(screen.getByRole("heading", { level: 1, name: "三" })).toBeInTheDocument();
    expect(screen.getByText("三")).toHaveClass("visually-hidden");
    expect(container.querySelector(".headword-drawing")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll(".headword-drawing path")).toHaveLength(3);
  });

  it("links the character view only: the animation and components views are not links", async () => {
    const { container } = renderLinked("天");
    await drawn(container);
    expect(container.querySelector("a .headword-drawing")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Stroke animation" }));
    expect(container.querySelector(".headword-animation")).not.toBeNull();
    expect(container.querySelector("h2 a")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Components" }));
    expect(container.querySelector(".headword-parts")).not.toBeNull();
    expect(container.querySelector("h2 a")).toBeNull();
  });

  it("plays the animation when picked; a click pauses it, another resumes it", async () => {
    const { container } = render(<Headword character="天" className="dictionary-headword" heading="h1" />);
    await drawn(container);

    fireEvent.click(screen.getByRole("button", { name: "Stroke animation" }));
    const animation = container.querySelector(".headword-animation")!;
    expect(animation).toHaveAttribute("data-state", "playing");

    click(animation);
    expect(animation).toHaveAttribute("data-state", "paused");
    click(animation);
    expect(animation).toHaveAttribute("data-state", "playing");
  });

  it("scrubs on a sideways drag, and a click on the finished animation restarts it", async () => {
    const { container } = render(<Headword character="天" className="dictionary-headword" heading="h1" />);
    await drawn(container);
    fireEvent.click(screen.getByRole("button", { name: "Stroke animation" }));
    const animation = container.querySelector(".headword-animation")!;
    const total = strokeTimeline(strokeData("天")).total;

    // jsdom lays nothing out, so the drawing counts as 100px wide: its width spans the whole animation.
    drag(animation, 0, 200);
    expect(animation).toHaveAttribute("data-state", "finished");
    expect(animation).toHaveAttribute("data-time", String(Math.round(total)));
    expect(animation.querySelectorAll(".stroke-pen")).toHaveLength(0);
    expect(animation.querySelectorAll("path")).toHaveLength(4);

    fireEvent.pointerDown(animation, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(animation, { clientX: 50, pointerId: 1 });
    expect(animation).toHaveAttribute("data-state", "paused");
    expect(Math.abs(Number(animation.getAttribute("data-time")) - total / 2)).toBeLessThanOrEqual(1);
    fireEvent.pointerMove(animation, { clientX: -100, pointerId: 1 });
    fireEvent.pointerUp(animation, { clientX: -100, pointerId: 1 });
    expect(animation).toHaveAttribute("data-time", "0");
    expect(animation.querySelectorAll("path")).toHaveLength(0);

    drag(animation, 0, 200);
    click(animation);
    expect(animation).toHaveAttribute("data-state", "playing");
    expect(Number(animation.getAttribute("data-time"))).toBeLessThan(total);
  });

  it("draws the components as Wieger groups the strokes, each group in its own group element", async () => {
    const { container } = render(<Headword character="天" className="dictionary-headword" heading="h1" />);
    await drawn(container);

    fireEvent.click(screen.getByRole("button", { name: "Components" }));

    const groups = Array.from(container.querySelectorAll(".headword-parts .stroke-group"));
    expect(groups.map((group) => group.getAttribute("data-strokes"))).toEqual(["1", "2 3 4"]);
    expect(groups.map((group) => group.querySelectorAll("path").length)).toEqual([1, 3]);
    expect(screen.getByRole("heading", { level: 1, name: "天" })).toBeInTheDocument();
  });

  it("lays every stroke's margins under all the ink, and lights a group from its margins too", async () => {
    const { container } = render(<Headword character="雨" className="dictionary-headword" heading="h1" />);
    await drawn(container);
    fireEvent.click(screen.getByRole("button", { name: "Components" }));

    const layers = Array.from(container.querySelectorAll(".headword-parts svg > g > g"), (group) => group.getAttribute("class"));
    expect(layers.lastIndexOf("stroke-halo")).toBeLessThan(layers.indexOf("stroke-group"));

    fireEvent.pointerEnter(container.querySelector('.stroke-halo[data-group="falling"]')!);
    expect(container.querySelector(".stroke-group.stroke-lit")).toHaveAttribute("data-strokes", "4");
  });

  it("lights a stroke group and its section's words together, in the components view only", async () => {
    const { container } = render(
      <div>
        <div className="char-display"><Headword character="雨" className="study-character" heading="h2" /></div>
        <p><PartWords part="drops">Drops of water</PartWords> from <PartWords part="cloud">a cloud</PartWords></p>
        <div className="char-display" />
        <p><PartWords part="cloud">another section</PartWords></p>
      </div>,
    );
    await drawn(container);
    const lit = () => Array.from(container.querySelectorAll(".stroke-lit:not(.stroke-halo)"));
    const words = screen.getByText("a cloud");

    fireEvent.pointerEnter(words);
    expect(lit()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Components" }));
    const cloud = container.querySelector('[data-strokes="2 3"]')!;
    fireEvent.pointerEnter(cloud);
    expect(lit()).toEqual([cloud, words]);
    fireEvent.pointerLeave(cloud);
    expect(lit()).toEqual([]);
    fireEvent.pointerEnter(words);
    expect(lit()).toEqual([cloud, words]);

    fireEvent.click(screen.getByRole("button", { name: "Character" }));
    expect(lit()).toEqual([]);
    expect(words).not.toHaveAttribute("data-stroke-linked");
  });

  it("shows a character without stroke data in the headword font", () => {
    const { container } = render(<Headword character="鼑" className="dictionary-headword" heading="h1" />);

    expect(screen.getByText("鼑")).not.toHaveClass("visually-hidden");
    expect(container.querySelector(".headword-drawing")).toBeNull();
  });
});

describe("strokeTimeline", () => {
  it("draws the strokes one after another with a pause between, each pen line starting before its centre line", () => {
    const data = strokeData("天");
    const { strokes, total } = strokeTimeline(data);

    expect(strokes).toHaveLength(4);
    expect(strokes[0].start).toBe(0);
    for (let i = 1; i < strokes.length; i++) expect(strokes[i].start).toBeGreaterThan(strokes[i - 1].end);
    expect(total).toBe(strokes[3].end);
    expect(strokes[0].pen.split("L")).toHaveLength(data.medians[0].length + 1);
  });
});
