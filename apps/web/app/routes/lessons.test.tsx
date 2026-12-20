import { render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import { lessonPath, listedLessons } from "../content/lessons";
import LessonIndex, { meta } from "./lessons";

describe("the lesson index", () => {
  it("lists the lessons up to Lesson 5, each linking to its address", () => {
    const Stub = createRoutesStub([
      { path: "/lessons", Component: LessonIndex },
      { path: "/lessons/:number", Component: () => <p>A lesson</p> },
    ]);
    render(<Stub initialEntries={["/lessons"]} />);

    expect(screen.getByRole("heading", { level: 1, name: "Lessons" })).toBeInTheDocument();
    expect(screen.queryByText("Etymological lessons")).toBeNull();
    expect(screen.getByText(/lessons? so far\./)).toBeInTheDocument();

    const links = screen.getAllByRole("link", { name: /^Lesson \d+/ });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(listedLessons.map((lesson) => lessonPath(lesson.number)));
    expect(links.length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /^Lesson 6\b/ })).toBeNull();
    expect(links[0]).toHaveTextContent("About the primitive 一, a single stroke.");
    expect(links[0].querySelector('[lang="zh-Hant"]')).toHaveTextContent("一");
  });

  it("is titled as the lesson index", () => {
    expect(meta({} as never)[0]).toEqual({ title: "Lessons · Verbarium" });
  });
});
