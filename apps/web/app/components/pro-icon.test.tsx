import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProIcon, proIconNames } from "./pro-icon";

const iconsFolder = join(process.cwd(), "public/icons");

describe("ProIcon", () => {
  it.each(proIconNames)("has the file of %s (run `pnpm fetch-forms` if missing)", (name) => {
    expect(existsSync(join(iconsFolder, `fa-pro-${name}.svg`))).toBe(true);
  });

  it("draws the icon as a mask, hidden from assistive technology", () => {
    const { container } = render(<ProIcon className="side-nav-icon" name="book" />);

    const icon = container.querySelector<HTMLElement>(".pro-icon.side-nav-icon");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon?.style.maskImage).toContain("/icons/fa-pro-book.svg");
  });

  it("keeps the licensed files out of this public repo", () => {
    expect(execFileSync("git", ["ls-files", "public/icons/fa-pro-*"], { encoding: "utf8" })).toBe("");
  });
});
