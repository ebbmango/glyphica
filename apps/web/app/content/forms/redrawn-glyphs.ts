/**
 * Current forms shown as a picture in `public/forms/` instead of a font glyph,
 * for a character every usable font draws badly. The form-study slot draws the
 * picture over the real character, kept as transparent text for copying.
 *
 * 眞: AR PL ZenKai Uni's 眞 (Arphic Public License, text in
 * `public/forms/ARPHIC-PUBLIC-LICENSE.txt`; the SVG carries the change notice), its 匕 scaled to 65%
 * about its bottom centre, the rest unchanged; its viewBox hugs the ink
 * (shaped like the form card's glyph box) so it stands as tall as the old forms.
 */
export const redrawnGlyphs: Record<string, string> = {
  "眞": "771E-zenkai",
};
