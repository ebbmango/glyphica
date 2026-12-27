/**
 * Historical-form pictures a lesson breaks into parts: one JSON file per
 * picture in `public/forms/`, named after it, with the picture's shapes grouped
 * under each part's name. The shapes are the picture's own SVG paths, drawn
 * with `transform` inside `viewBox`, so the parts line up with the picture.
 */
export type FormPartData = {
  form: string;
  viewBox: string;
  transform?: string;
  notes?: string;
  /** No cues: parts and their words rest in ink and keep their usual cursor, so lighting is a hidden extra. */
  quiet?: boolean;
  /** Parts shown in red while lit, with the words naming them, as cinnabar in 丹. */
  red?: string[];
  /** SVG path data for each part's shapes, keyed by the part's name. */
  parts: Record<string, string[]>;
};

const files = import.meta.glob<FormPartData>("./*.json", { eager: true, import: "default" });

export const formPartData = new Map(Object.values(files).map((data) => [data.form, data]));
