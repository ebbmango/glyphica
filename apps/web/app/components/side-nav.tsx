import type { ReactNode } from "react";
import { Link } from "react-router";

import { dictionaryIndexPath } from "../content/dictionary/dictionary-files";
import { lessonIndexPath } from "../content/lessons";
import { LogoSeal } from "./seal";

// Font Awesome Pro 7.3.1 (sharp solid), https://fontawesome.com, under the
// commercial licence the site's owner holds; recorded in Hylia Licences.md.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" className="side-nav-icon" fill="currentColor" focusable="false" viewBox="0 0 640 640">
      {children}
    </svg>
  );
}

const personChalkboard = (
  <path d="M64 64L576 64L576 576L64 576z" />
);
const book = (
  <path d="M64 64L576 64L576 576L64 576z" />
);
const cardsBlank = (
  <path d="M64 64L576 64L576 576L64 576z" />
);

function SideNavItem({ children, label, to }: { children: ReactNode; label: string; to: string }) {
  return (
    <Link aria-label={label} className="side-nav-item" title={label} to={to}>
      <Icon>{children}</Icon>
    </Link>
  );
}

/**
 * The navigation rail down the left edge of a lesson: the logo, then Lessons,
 * Dictionary and Flashcards as pale icons, taking no room from the page. None is
 * marked as current: the reader is in a lesson, and the chapter strip says where.
 */
export function SideNav() {
  return (
    <nav aria-label="Primary navigation" className="side-nav">
      <Link aria-label="Verbarium home" className="brand" to="/">
        <LogoSeal />
      </Link>
      <SideNavItem label="Lessons" to={lessonIndexPath}>
        {personChalkboard}
      </SideNavItem>
      <SideNavItem label="Dictionary" to={dictionaryIndexPath}>
        {book}
      </SideNavItem>
      <a aria-label="Flashcards" className="side-nav-item" href="#flashcards" title="Flashcards">
        <Icon>{cardsBlank}</Icon>
      </a>
    </nav>
  );
}
