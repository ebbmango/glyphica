import { describe, expect, it } from "vitest";

import { lessonByNumber, lessonFromModule, lessons } from "./index";
import { isLessonPath, lessonNumberFromFileName, lessonPath } from "./lesson-files";

describe("lessons", () => {
  it("lists every committed lesson by the number in its file name, in order, with what it displays", () => {
    expect(lessons.map((lesson) => lesson.number)).toEqual([1, 2, 3, 4, 5]);
    expect(lessons[0].subtitle).toBe("About the primitive 一, a single stroke.");
    expect(lessons[0].displayedCharacters).toEqual(["一", "雨", "天", "末", "旦", "立", "本", "閂", "丂", "血"]);
    expect(typeof lessons[0].Content).toBe("function");
    expect(lessons[1].subtitle).toBe("About the primitive 二, two strokes.");
    expect(lessons[1].displayedCharacters).toEqual(["二", "仁", "佞", "亟", "極", "亙", "恆", "亘", "上", "𠄟", "下"]);
    expect(lessons[2].subtitle).toBe("About 三 and its derivatives.");
    expect(lessons[2].displayedCharacters).toEqual(["三",  "王",  "畺",  "示",  "祘",  "蒜",  "礻",  "衤"]);
    expect(lessons[3].subtitle).toBe("About the dot.");
    expect(lessons[3].displayedCharacters).toEqual(["丶",  "主",  "丹",  "炷",  "亠",  "衣",  "言",  "辛",  "丸",  "小",  "心"]);
    expect(lessons[4].subtitle).toBe("About 上 and 下.");
    expect(lessons[4].displayedCharacters).toEqual(["上",  "下",  "二",  "丄",  "辛",  "帝",  "旁",  "𠄟"]);
  });

  it("finds a lesson by number and nothing for one that does not exist", () => {
    expect(lessonByNumber(1)?.number).toBe(1);
    expect(lessonByNumber(2)?.number).toBe(2);
    expect(lessonByNumber(3)?.number).toBe(3);
    expect(lessonByNumber(4)?.number).toBe(4);
    expect(lessonByNumber(5)?.number).toBe(5);
    expect(lessonByNumber(6)).toBeUndefined();
    expect(lessonByNumber(Number.NaN)).toBeUndefined();
  });
});

describe("lesson files", () => {
  it("read the lesson number out of the file name and nothing else", () => {
    expect(lessonNumberFromFileName("001.mdx")).toBe(1);
    expect(lessonNumberFromFileName("020.mdx")).toBe(20);
    expect(lessonNumberFromFileName("lesson-2.mdx")).toBeNull();
    expect(lessonNumberFromFileName("001.mdx.bak")).toBeNull();
    expect(lessonNumberFromFileName("index.ts")).toBeNull();
  });

  it("give each lesson its address and tell the lessons' addresses apart", () => {
    expect(lessonPath(1)).toBe("/lessons/1");
    expect(isLessonPath("/lessons/1")).toBe(true);
    expect(isLessonPath("/lessons")).toBe(true);
    expect(isLessonPath("/lessonsx")).toBe(false);
    expect(isLessonPath("/account")).toBe(false);
  });
});

describe("lessonFromModule", () => {
  const Content = () => null;

  it("takes the number from the file name, the subtitle from the header and the displayed characters from the lesson", () => {
    expect(lessonFromModule("002.mdx", { default: Content, lessonHeader: { number: 2, subtitle: "About 二." } })).toEqual({
      number: 2,
      subtitle: "About 二.",
      displayedCharacters: [],
      Content,
    });
    expect(
      lessonFromModule("002.mdx", {
        default: Content,
        lessonHeader: { number: 2, subtitle: "About 二." },
        displayedCharacters: ["二"],
      }).displayedCharacters,
    ).toEqual(["二"]);
  });

  it("refuses a lesson whose header is missing or numbered differently from its file", () => {
    expect(() => lessonFromModule("002.mdx", { default: Content })).toThrow("002.mdx has no <LessonHeader>");
    expect(() =>
      lessonFromModule("002.mdx", { default: Content, lessonHeader: { number: 3, subtitle: "x" } }),
    ).toThrow("002.mdx is Lesson 2, but its <LessonHeader> says number={3}");
    expect(() => lessonFromModule("lesson-2.mdx", { default: Content })).toThrow(
      "lesson-2.mdx is not named by its lesson number (NNN.mdx)",
    );
  });
});
