import { Link, useLocation } from "react-router";

import { dictionaryIndexPath } from "../content/dictionary/dictionary-files";
import { lessonIndexPath } from "../content/lessons";
import { ProIcon, type ProIconName } from "./pro-icon";
import { LogoSeal } from "./seal";

function SideNavItem({ icon, label, to }: { icon: ProIconName; label: string; to: string }) {
  // Current only on the page itself: inside a lesson or a dictionary entry, nothing is.
  const current = useLocation().pathname === to;
  return (
    <Link aria-current={current ? "page" : undefined} aria-label={label} className="side-nav-item" title={label} to={to}>
      <ProIcon className="side-nav-icon" name={icon} />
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
      <Link aria-label="Glyphica home" className="brand" to="/">
        <LogoSeal />
      </Link>
      <SideNavItem icon="person-chalkboard" label="Lessons" to={lessonIndexPath} />
      <SideNavItem icon="book" label="Dictionary" to={dictionaryIndexPath} />
      <a aria-label="Flashcards" className="side-nav-item" href="#flashcards" title="Flashcards">
        <ProIcon className="side-nav-icon" name="cards-blank" />
      </a>
    </nav>
  );
}
