/**
 * Links a character drawn in parts (`<CharacterFocus character="蒜" parts />`)
 * to the words that name those parts (`<PartWords part="艸">vegetable</PartWords>`):
 * all rest grey, and pointing at a part or its words brings both back to ink,
 * with the class `part-lit`. The words are those in the blocks beside the drawn
 * character, before or after, up to the next character drawn in parts either way.
 */
const litEvent = "part-light";
const darkEvent = "part-dark";

export function linkParts(block: HTMLElement): () => void {
  // A block can hold several drawings in parts (a row of historical forms); a name lights all its parts.
  const groups = new Map<string, Element[]>();
  for (const group of block.querySelectorAll("[data-part]")) {
    const name = group.getAttribute("data-part") ?? "";
    groups.set(name, [...(groups.get(name) ?? []), group]);
  }

  const blocks: Element[] = [];
  for (const step of ["previousElementSibling", "nextElementSibling"] as const) {
    for (let sibling = block[step]; sibling && !sibling.matches("[data-parts]"); sibling = sibling[step]) blocks.push(sibling);
  }
  const words = new Map<string, Element[]>();
  for (const each of blocks.flatMap((sibling) => [...sibling.querySelectorAll("[data-part-link]")])) {
    const name = each.getAttribute("data-part-link") ?? "";
    if (groups.has(name)) words.set(name, [...(words.get(name) ?? []), each]);
  }

  const cleanups: (() => void)[] = [];
  for (const [name, linked] of words) {
    const parts = groups.get(name)!;
    const pair = [...parts, ...linked];
    // The part's tone and quietness (see form-parts) pass to its words.
    const marks = ["data-part-tone", "data-part-quiet"].flatMap((mark) => {
      const value = parts[0].getAttribute(mark);
      return value === null ? [] : [[mark, value] as const];
    });
    for (const [mark, value] of marks) linked.forEach((element) => element.setAttribute(mark, value));
    const on = () => pair.forEach((element) => element.classList.add("part-lit"));
    const off = () => pair.forEach((element) => element.classList.remove("part-lit"));
    // Words can be shared by drawings on both sides of them: pointing at a
    // part tells its words, so every drawing linked to them lights too.
    const tell = (type: string) => () => linked.forEach((element) => element.dispatchEvent(new Event(type)));
    const partOn = () => (on(), tell(litEvent)());
    const partOff = () => (off(), tell(darkEvent)());
    for (const element of pair) {
      const isPart = parts.includes(element);
      element.setAttribute("data-part-linked", "");
      element.addEventListener("pointerenter", isPart ? partOn : on);
      element.addEventListener("pointerleave", isPart ? partOff : off);
      if (!isPart) {
        element.addEventListener(litEvent, on);
        element.addEventListener(darkEvent, off);
      }
      cleanups.push(() => {
        element.removeEventListener("pointerenter", isPart ? partOn : on);
        element.removeEventListener("pointerleave", isPart ? partOff : off);
        element.removeEventListener(litEvent, on);
        element.removeEventListener(darkEvent, off);
        element.removeAttribute("data-part-linked");
        if (!parts.includes(element)) marks.forEach(([mark]) => element.removeAttribute(mark));
        element.classList.remove("part-lit");
      });
    }
  }
  return () => cleanups.forEach((cleanup) => cleanup());
}

/**
 * Lights a headword's stroke groups in its components view, with the words
 * naming them (`<PartWords part="drops">`): pointing at a group's ink, its
 * margins or its words gives them all the class `stroke-lit`. The words are those between the headword's block and the
 * next one, so each character's groups reach only its own section.
 */
export function linkStrokeGroups(block: HTMLElement): () => void {
  const groups = [...block.querySelectorAll("[data-group]")];
  const words: Element[] = [];
  for (let sibling = block.nextElementSibling; sibling && !sibling.matches(".char-display"); sibling = sibling.nextElementSibling) {
    words.push(...sibling.querySelectorAll("[data-part-link]"));
  }

  const cleanups: (() => void)[] = [];
  for (const name of new Set(groups.map((group) => group.getAttribute("data-group")))) {
    const linked = words.filter((each) => each.getAttribute("data-part-link") === name);
    const pair = [...groups.filter((group) => group.getAttribute("data-group") === name), ...linked];
    const on = () => pair.forEach((element) => element.classList.add("stroke-lit"));
    const off = () => pair.forEach((element) => element.classList.remove("stroke-lit"));
    linked.forEach((element) => element.setAttribute("data-stroke-linked", ""));
    for (const element of pair) {
      element.addEventListener("pointerenter", on);
      element.addEventListener("pointerleave", off);
    }
    cleanups.push(() => {
      off();
      linked.forEach((element) => element.removeAttribute("data-stroke-linked"));
      for (const element of pair) {
        element.removeEventListener("pointerenter", on);
        element.removeEventListener("pointerleave", off);
      }
    });
  }
  return () => cleanups.forEach((cleanup) => cleanup());
}
