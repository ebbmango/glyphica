/** The Font Awesome Pro icons the site shows, by their Font Awesome names. */
export const proIconNames = ["person-chalkboard", "book", "cards-blank", "scribble"] as const;

export type ProIconName = (typeof proIconNames)[number];

/**
 * A Font Awesome Pro icon in the text's colour. Its licence forbids keeping the
 * drawing in a public repo, so the file comes from the private one through
 * `pnpm fetch-forms`; without it the icon is blank. It is a mask, not an inline
 * drawing, so this code never holds the path.
 */
export function ProIcon({ className, name }: { className?: string; name: ProIconName }) {
  const image = `url("${import.meta.env.BASE_URL}icons/fa-pro-${name}.svg")`;
  return (
    <span
      aria-hidden="true"
      className={className ? `pro-icon ${className}` : "pro-icon"}
      style={{ WebkitMaskImage: image, maskImage: image }}
    />
  );
}
