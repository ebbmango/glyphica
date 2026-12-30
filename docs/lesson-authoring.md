# Lesson authoring rules

Lessons are MDX files under `apps/web/app/content/lessons/`, one per lesson,
named by the lesson's number: `001.mdx` is Lesson 1, served at `/lessons/1`.
Each lesson starts with one `<LessonHeader>` on a line of its own, and its
`number` must be the one in the file name. The build fails, naming the file,
for a file named any other way, a missing or second header, or another number. The web app compiles them with a component map, and the phone
app (Phase 7, [#29](https://github.com/ebbmango/verbarium/issues/29)) will
compile the same files with a native component map. Whatever the native
renderer cannot show has to be rewritten later, so these rules keep every
lesson portable. They are what Hylia's *Lesson Content Architecture*
decision requires, applied to what Lesson 1 needed.

## The three rules

1. **No raw HTML tags.** A tag written in JSX (`<p>`, `<hr>`, `<span>`,
   `<strong>`, `<br>`, `<blockquote>`, anything in lower case) bypasses the
   component map and reaches the phone as a web tag it cannot draw. Write
   markdown, or use a lesson component.
2. **No `className` and no `style`.** They mean nothing on the phone.
   Components carry their own presentation; a lesson never adjusts it. If a
   component looks wrong, change the component, not the lesson.
3. **Type Chinese as plain characters.** The build marks every run of
   Chinese characters in prose automatically, so the web gives it
   `lang="zh-Hant"` (screen readers switch voice) and the phone gives it
   the WenKai font (it has no font fallback). Never write
   `<span lang="zh-Hant">` by hand. Decided 2026-10-06 on
   [#20](https://github.com/ebbmango/verbarium/issues/20).

## What to write instead

| Instead of | Write |
| --- | --- |
| `<p>…</p>`, also inside `<Commentary>` | A paragraph: the text, with a blank line before and after it. |
| `<strong>…</strong>` | `**…**` |
| `<br/>` inside a paragraph | End the line with a backslash: `Blood.\` then the next line. |
| `<span lang="zh-Hant">一</span>` | `一` |
| `<hr className="lesson-divider lesson-divider-dashed" />` | `<hr/>` on a line of its own, with a blank line above and below it. |
| `<hr className="lesson-divider lesson-divider-solid" />` | `<hr solid/>`, the same way. |
| `---` | `<hr/>`: markdown's `---` stops the build, so every rule reads the same way. |
| `<blockquote className="lesson-closing-quote" lang="zh-Hant">…</blockquote>` | `<ClosingLine>千里之行　始於足下</ClosingLine>` inside `<LessonComplete>`. |

Markdown a lesson may use: paragraphs, `**bold**`, `*italic*` and a hard line
break (`\` at the end of a line). Everything else is a component, apart from
`<hr/>`, the one plain tag a lesson writes.

A lesson draws its rules itself:

| Write | What it draws |
| --- | --- |
| `<hr/>` | The dashed line, as between two characters of the same division. |
| `<hr solid/>` | The solid line that opens a new division. |
| `<hr chapter="上"/>`, `<hr solid chapter="上"/>` | Either line, plus a stop for 上 on the chapter strip at the rule. Use it when what follows opens with prose or a note instead of a character heading. |

A new division's opening words are an ordinary paragraph under the solid
rule, its ordinal in bold:

```mdx
<hr solid/>

**First,** it means *two*. For example:
```

A character's stop on the chapter strip jumps to its section's divider or, in
a Commentary, to the display itself. When that would cut off the prose that
introduces the character, put `<ChapterStart />` on its own line before that
prose. The jump then puts the end of the element just above the marker at the
top of the screen, so the fade swallows that element and the introduction
shows whole. Keep the marker before the introduction, never between the
introduction and the display, and with no other display or divider between it
and the display it belongs to.


## The components

| Component | What it is for |
| --- | --- |
| `<LessonHeader number={1} subtitle="About the primitive 一, a single stroke." />` | The lesson's title block: the title and your subtitle. Once per lesson, first. The subtitle is plain text in quotes; it is also the lesson's line in the lesson index and the page description. To put a double quote in it, write the subtitle between single quotes: `subtitle='About "one" stroke.'`. |
| `<CharDisplay character="雨" label="B" reading="yǔ" />` | Opens a character's section: the big character, its letter, and the reading the lesson teaches, which must be one of those on its dictionary page. The character links to its dictionary page once it has one, and that page names this lesson. |
| `<CharDisplay character="極" reading="jí" />` | The same display without `label`, for a character shown in passing, as inside a `<Commentary>`: no letter seal and no section anchor, same size, still a heading, and its dictionary page still names this lesson. |
| `<CharacterForms character="雨" description="Old and new forms of the character" historical="sinica-03-oracle-bone-雨 sinica-08-bronze-雨" />` | The historical-forms study. `historical` names the pictures in `apps/web/public/forms/`, oldest first, by file name, separated by spaces (a name without an extension means `.svg`; give other names in full, e.g. `….png`); `character` fills the last card. Pictures take the colour of the text around them. `forms` is a minimum card count; cards without a picture show a placeholder. |
| `<Quote tag="wieger-001-water-descends" />` | A quotation by its tag; the quotation file carries the text, provenance and source link. |
| `<Commentary>…</Commentary>` | An aside of paragraphs; may contain `<CharacterForms>`. |
| `<CharacterFocus character="丂" />` | One large character standing alone in the prose; not linked. |
| `<CharacterFocus character="示" highlight="1 2" />` | One large character with some strokes in ink and the rest grey, the ink ones named by their numbers in stroke order, separated by spaces. Needs the character's stroke-order data in `app/content/stroke-order/<character>.json` (see below); a number the character lacks fails the tests. |
| `<CharacterFocus character="丂" size="small" />` | Any `<CharacterFocus>` at two-thirds size, as the design sets a 96 px character beside its 144 px ones; captions keep their size. `size="small"` is the only size. |
| `<CharacterFocus characters="二 上" />` | Multiple large characters side by side, separated by spaces in the prop; not linked. The row is centered and wraps on narrow screens. Use either `character` or `characters`. Each character is recorded for the dictionary's lesson references. |
| `<LessonComplete>` with `<FinishLesson lesson={1} />` and `<ClosingLine>…</ClosingLine>` | The end of the lesson: the button that records the completion, then the vertical closing line. Lessons after Lesson 1 close with `盡人事　聽天命`: the full-width space (U+3000) is the gap between the words, as in Lesson 1's line ([#25](https://github.com/ebbmango/verbarium/issues/25)). |

Props may contain Chinese (`character="一"`); the component marks it.
Numbers go in braces (`lesson={1}`, `forms={3}`), text in quotes.

`LessonHeader` also accepts one paragraph of plain body text instead of the
`subtitle` prop. End a line with a backslash to force a line break in the
subtitle; an ordinary source newline remains a space. For example:

```mdx
<LessonHeader number={3}>
About 三,\
three strokes, and its derivatives.
</LessonHeader>
```

Use either body text or `subtitle`, not both. The lesson index and page
description use the same text with line breaks replaced by spaces.

## Displayed source names

On the first line, name the work where the reader can find the passage.
On the second, name the person who wrote the quoted words, when known, and the
place in the work if it helps to find the passage. If the linked work preserves
a quotation from an earlier work, record the earlier attribution in research
notes or an MDX comment. Use the link for the online textual witness.

A quotation file holds these as its provenance: the source with its title and
authors, and the place in it. "Shuowen Jiezi Xizhuan" with "Xu Kai · vol. 35"
below it is the title, the author `Xu Kai`, the label `volume` and the locator
`35`. [quotation-contract.md](quotation-contract.md) describes the file.

Inline quotations also accept details:
`<LegacyQuote source="Rhapsody on the Western Capital" sourceDetails="Zhang Heng">…</LegacyQuote>`.
Existing titles and quotations without details keep their current presentation.

## The seals

A lesson's 課 seal and its A–J markers are images baked once from a drawing
(`apps/web/app/lib/seal.ts`), so every browser shows the same print. After
adding a lesson or a `<CharDisplay>`, or changing the drawing, run
`pnpm bake-seals` in `apps/web` (needs Google Chrome and the network) and
commit `public/seals/`; a test fails until the images match the drawing.

## The historical-form pictures

### Historical forms in a focus display

Keep the single-character and space-separated shortcuts for ordinary text. For
illustrated comparisons, put one `FocusItem` per position inside the focus:

```mdx
<CharacterFocus>
  <FocusItem name="2011F.svg" character="𠄟" description="Historical form of down, with the longer stroke above." />
  <FocusItem character="下" />
</CharacterFocus>
```

Add `caption="…"` to any `<FocusItem>` to set a line of English under it,
as in `<FocusItem character="艸" caption="Vegetable" />`. `subcaption="…"`
adds a second, lighter line below it, past a thin rule. Both are set as the
Figma design's component breakdown (Extra Templates), in the lesson's prose
font: Medium for the caption and Light for the subcaption, upright, sized in proportion to
the characters' full size. For Markdown in them, such as italics, write them as children
instead of props (one or the other, not both), `<Caption>` first:

```mdx
<CharacterFocus>
  <FocusItem character="祘">
    <Caption>*suàn*</Caption>
    <Subcaption>Phonetic</Subcaption>
  </FocusItem>
  <FocusItem character="艸" caption="Vegetable" subcaption="Semantic" />
</CharacterFocus>
```

Add a bare `spine` to a text `<FocusItem>` that a font draws off centre, such
as a radical form: `<FocusItem character="礻" caption="Spirit" spine />`. It
centres the character's ink in its box and its captions under its spine, the
column with the longest unbroken vertical run of ink, such as the upright
stroke of 礻. A character with two uprights about as tall (艸, 祘) has no
single spine, so its captions stay centred under its ink. Without `spine`, the
character and its captions sit centred in the character's box.

Add `nudge="…"` to a text `<FocusItem>`, or to a single
`<CharacterFocus character="…">`, for a character that measures centred but
looks off centre (艸 can look a little left). It moves the character sideways
by that fraction of its size, positive to the right and negative to the left,
as in `nudge="0.03"` or `nudge="-0.02"`; its captions stay where they are. The
build accepts values between -0.5 and 0.5.

Add a bare `unlisted` to a `<CharacterFocus>` with children to show the row
without counting its characters as displayed by the lesson, so the dictionary
does not link them to it.

A single illustrated child works too. Give each picture its local forms filename
and a short English description. Register its source under that exact name in
`formSources`. The picture links to its source and uses the surrounding ink.
Keep the natural margins in the artwork's viewBox when preparing a form.

Supply `character` when the depicted form has a Unicode representation, even
when a font cannot display it. Readers copy that text. Omit it for an
unencoded form. Use `headword` when the dictionary reference should point to
a particular entry. Without it the compiler uses `character`, or skips the
item if neither is present. These fields take quoted literals.

### Inline forms

Use `<InlineForm name="又-bigseal.svg" character="又" />` within a prose
sentence to show an SVG in place of a character. `name` identifies an asset
in `public/forms/`, with the same filename rules as `CharacterForms`.
`character` is the real text equivalent for selection, copying and screen
readers. The SVG is a decorative overlay, sized to one em and coloured with
the surrounding text. Use this for a single character; use `CharacterForms`
for a standalone study. The `又-bigseal.svg` asset was supplied by the user.

### Standalone forms

For a custom layout, put each row inside a `FormRow`. Rows keep their order
and are centered independently. Within a row, spaces, tabs, and newlines
separate entries, so each filename can sit on its own line:

```mdx
<CharacterForms character="示" description="Historical and current forms of 示">
  <FormRow>
    sinica-05-oracle-bone-示
    sinica-07-oracle-bone-示
    sinica-06-oracle-bone-示
  </FormRow>
  <FormRow>
    sinica-12-chu-slip-示
    sinica-15-small-seal-示
  </FormRow>
  <FormRow>
    sinica-16-small-seal-示
    sinica-17-clerical-示
    current
  </FormRow>
</CharacterForms>
```

This makes rows of 3, 2, and 3. `current` places the `character` at that exact
position; it may appear once and is not added automatically. Within a
`FormRow`, blank lines and indentation are ignored. Filenames keep the usual extension rules, and
`glyph:X` still displays a text form. Use body rows instead of `historical`
and `forms`; the existing prop form keeps its automatic balanced layout.
A current form listed in `app/content/forms/redrawn-glyphs.ts` is drawn from
its picture in `public/forms/`, over the real character as transparent text,
wherever it is the current form. 眞 is ZenKai's 眞 with its 匕 at 65%, since
no free font draws it well.

Add `font="wenkai"` to draw the current form in LXGW WenKai instead of
TW-Kai, for a character TW-Kai draws out of style (its 眞 is lighter and
stiffer than its 主 or 丹).
`FormRow` takes no attributes and must be directly inside `CharacterForms`.
The original body shorthand (one row per source line, without `FormRow`)
also works, but cannot be mixed with explicit rows in the same component.

Candidate pictures for each character are collected, with their sources
(`sources.tsv`) and a `report.md`, in the sibling research repository at
`../wieger-research/by-lesson/<lesson>/<letter>/`, e.g.
`../wieger-research/by-lesson/001/B/` for Lesson 1's 雨. To show one, copy the
picture into `apps/web/public/forms/` as an SVG, keeping its file name (trace a PNG with potrace: flatten on white, scale 4×, threshold at half grey, `potrace -s --flat -t 8 -a 1.0 -O 0.4 -r 288`; the SVG goes into `hanzi-old-forms` and beside its PNG in the research folder), and add that name
to the `historical` prop.
Then add its line to `apps/web/app/content/forms/form-sources.ts`: the web page
it was taken from (its `web address` in `sources.tsv`) and a short label. Each
picture links to that page, and a test fails for a shown picture without one.
The current form links to its dictionary page when it has one.

### Adding a form from a research pack

1. Read `../wieger-research/forms/packs/<unit>/pack.json` (for example,
   `002C/pack.json`). Match the requested name's number and period to an entry
   in `sinica_forms`; use that entry's `image` path and source label. Inspect
   the image before tracing. Black strokes on transparency can look entirely
   black in a dark image viewer.
2. Trace the original PNG to the exact name referenced by the lesson. For the
   research pack's 8-bit RGBA PNGs, the dependency-free Python helper below
   decodes transparency, flattens onto white, scales 4× with nearest-neighbour
   sampling, thresholds at half grey, and runs the potrace settings above.
   It requires `potrace` on PATH and rejects unsupported PNG encodings.

   ```bash
   python3 apps/web/scripts/trace-form.py \
     ../wieger-research/forms/sinica/images/4f5e/00.png \
     apps/web/public/forms/sinica-01-small-seal-佞.svg
   ```

3. Add the exact asset name to `formSources` in
   `apps/web/app/content/forms/form-sources.ts`. Link to the character's own
   Sinica page, `https://xiaoxue.iis.sinica.edu.tw/yanbian/?char=…`, and use
   the pack's source label. A missing source entry loses the clickable
   attribution; a missing SVG makes the CSS mask blank even when the lesson
   markup is correct.
4. Add `<CharacterForms>` to the unit, normally after its opening gloss, with
   the asset name in `historical` and the modern character in `character`.
   Inspect the resulting stroke silhouette and check the historical and
   current forms on the lesson page.
5. Save master copies in the private `hanzi-old-forms` repository and beside
   the research PNG, following the persistence instructions below. If those
   directories are outside the session's writable roots, report that step
   as pending: the ignored file in `public/forms/` fixes localhost only.
   `fetch-forms` deletes local `sinica-*.svg` files before copying masters,
   so an unsaved master will disappear on the next fetch.
6. Check all referenced files and source links:

   ```bash
   pnpm --filter @verbarium/web test app/content/forms/form-sources.test.ts
   ```

The 小學堂 pictures (`public/forms/sinica-*`) are shown on the site but kept
out of this public repo (`.gitignore`). Their master copies live in the private
repo `ebbmango/hanzi-old-forms`, cloned beside this one
(`gh repo clone ebbmango/hanzi-old-forms` in the folder that holds `verbarium`):

- To add one, commit and push it in `hanzi-old-forms`, then run
  `pnpm fetch-forms` in `apps/web` to copy them into `public/forms/`. Run it on a
  fresh clone too, before the dev server or the tests; a test fails for any
  shown picture whose file is missing.
- The deploy workflow checks out `hanzi-old-forms` and copies them itself, with
  the repository secret `FORMS_REPO_TOKEN`: a fine-grained token with read-only
  Contents access to `ebbmango/hanzi-old-forms` only. If the token expires or
  is revoked, the deploy stops at "Check out historical-form pictures"; make a new one and
  replace the secret.

The Font Awesome Pro icons (`public/icons/fa-pro-*`) are kept out of this
public repo the same way, because their licence forbids sharing them in one:
their masters are in `hanzi-old-forms/icons/`, and the same command and deploy
step copy them. Never paste a Pro icon's path into the code; add its file there
and its name to `apps/web/app/components/pro-icon.tsx`.

## The form-study font

Historical-form studies set their current form in TW-Kai, shipped whole as
`apps/web/public/fonts/tw-kai.woff2` (15 MB, every glyph of `TW-Kai-98_1.ttf`
from `Fonts_Kai.zip` at <https://www.cns11643.gov.tw/opendata/>, converted to
woff2 with fontTools). While lessons are still being written, every character
is there. Before launch, cut it down to the displayed characters
(fontTools' `pyftsubset`, `--flavor=woff2`) so pages do not load 15 MB.
The font is OFL 1.1; its licence stays beside it.

## Prose

- A blank line separates paragraphs. Wrapping a paragraph over several lines
  is fine: the web collapses the wraps and the phone build will too.
- Put a component's text on its own lines, as Lesson 1 does for
  `<Commentary>`: markdown then makes it a paragraph,
  and the build marks its Chinese. Text written on the tag's own line is
  handed to the component as it is, which is what `<ClosingLine>` wants.
- Comments `{/* … */}` vanish from both builds; Lesson 1 keeps each
  quotation's text above its `<Quote>` that way. Apart from comments and
  numeric props, a lesson contains no braces: no variables, no imports.
  Everything a lesson needs comes from its components and the quotation
  files.

## Checking a lesson

```bash
grep -nE '<[a-z]|className=|style=|^import ' apps/web/app/content/lessons/001.mdx
```

No output means the lesson follows the rules: every tag starts with a
capital letter, so it is a component.

## Characters in parts

`<CharacterFocus character="蒜" parts />` draws its character from
`apps/web/app/content/parts/<character>.json`: the character's shapes, cut from
TW-Kai like the stroke outlines below, grouped under each part's name. A part's
name is a character, as a `<FocusItem>` shows it (蒜 has `艸` and `祘`).

Words of the prose wrapped in `<PartWords part="艸">` link to that part, in
the blocks before or after the drawn character, up to the next character drawn
in parts. They behave like a headword's components view: everything rests in
ink, and pointing at the words or at the part turns both red and the rest of
the character grey, in and out over 280 ms. A `<PartWords>`
naming no part of a character drawn in parts in the lesson stops the build.
`parts` is written bare, takes captions like any single character, and can't be
combined with `highlight`.

```mdx
<CharacterFocus character="蒜" parts />

The <PartWords part="艸">*vegetable*</PartWords> called <PartWords part="祘">*suàn*</PartWords>.
```

When the font draws two parts as separate shapes, as TW-Kai does for 蒜, the
file only groups whole shapes. Where a shape crosses between parts it has to be
cut by hand, as for the strokes of 示. Record how a file was made in its
`notes`.

### Historical forms in parts

A picture in `<CharacterForms>` can be drawn in parts too, with its own cues:
linked parts and words rest grey and come back to ink when pointed at. Add
`apps/web/app/content/form-parts/<picture name>.json`, named after the picture
in `public/forms/`, with its `viewBox`, the `transform` of the picture's `<g>`,
and its shapes grouped under each part's name. The shapes are the picture's own
SVG paths, copied unchanged (a test checks this), so the parts line up with it.
Here a part's name may be a word, and `"red": ["cinnabar"]` makes the named
parts, and the words linked to them, turn red while lit instead of ink.
`"quiet": true` drops the cues: parts and words rest in ink with their usual
cursor, and the source link shows no tooltip (it still opens the source), so
only a tone shows, as a hidden extra. Words between two drawings in parts link to both,
so pointing at a part on one side lights the same-named parts on the other. The picture is then drawn as an inline SVG
instead of a mask, and `<PartWords>` in the blocks before or after the
`<CharacterForms>` light its parts as above. Pick or cut the shapes so each part
is whole shapes; potrace joins strokes that touch.

```mdx
<CharacterForms description="…" layout="liushutong-丹-v2-n93-L2" />

They represent the <PartWords part="crucible">crucible</PartWords> of the Taoist alchemists, with <PartWords part="cinnabar">cinnabar</PartWords> in it.
```

### Headword strokes and their words

In a headword's components view, a group of strokes can light words of the
prose, and the words the strokes, both in red. Give the group a `name` in
`apps/web/app/content/stroke-groups/wieger.json`, beside its stroke numbers,
and wrap the words in `<PartWords>` with that name:

```mdx
<PartWords part="drops">Drops of water</PartWords> <PartWords part="falling">falling</PartWords> from <PartWords part="cloud">a cloud</PartWords>
```

The words must stand in that character's own section, between its
`<CharDisplay>` and the next one; any other name stops the build. Groups with
the same name light together, so give each its own name to tell them apart. In
the other views the words are plain prose.

## Stroke outlines

`<CharacterFocus highlight>` and the headwords draw characters from
`apps/web/app/content/stroke-order/<character>.json`: each stroke as an SVG
outline, in stroke order, with its median line for the animation. The files are
copied unchanged by `apps/web/scripts/extract-stroke-order.ts` from animCJK
(Taiwan stroke order) or, where animCJK lacks the character, Make Me a Hanzi
(mainland order); rerun it when a lesson adds a highlighted character. Both are
drawn from AR PL UKai and carry the Arphic Public License. The strokes are
counted in that data's stroke order, which `highlight` numbers follow.
