import { Link } from "react-router";

import { HanMarkedText, PageHeading } from "~/components/lesson";
import { lessonPath, listedLessons } from "~/content/lessons";

import type { Route } from "./+types/lessons";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Lessons · Verbarium" },
    { name: "description", content: "Every lesson of Verbarium's etymological course that is written so far." },
  ];
}

/** The lesson index: every listed lesson, each linking to its address. */
export default function LessonIndex() {
  return (
    <main className="lesson-shell">
      <section className="lesson landing">
        <PageHeading
          title="Lessons"
          subtitle={listedLessons.length === 1 ? "One lesson so far." : `${listedLessons.length} lessons so far.`}
        />
        <ol className="lesson-index">
          {listedLessons.map((lesson) => (
            <li key={lesson.number}>
              <Link to={lessonPath(lesson.number)}>
                <span className="eyebrow">Lesson {lesson.number}</span>
                <span className="lesson-subtitle">
                  <HanMarkedText text={lesson.subtitle} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
