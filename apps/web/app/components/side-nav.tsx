import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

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
  // Current only on the page itself: inside a lesson or a dictionary entry, nothing is.
  const current = useLocation().pathname === to;
  return (
    <Link aria-current={current ? "page" : undefined} aria-label={label} className="side-nav-item" title={label} to={to}>
      <Icon>{children}</Icon>
    </Link>
  );
}

/**
 * The site's navigation, on every page: the logo, then Lessons, Dictionary and
 * Flashcards as pale icons. Beside the page on a wide screen, a row above it on a
 * phone. An icon is marked current only on its own index page.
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
