# Quotation contract

A quotation is a passage of Chinese, its translation, and what in one says the
same as what in the other. Each is a committed **quotation file**, which
lessons and dictionary pages show through `<Quote>`. This document says what a
file holds and what the build refuses. The types and the checks are in
`apps/web/app/quotation-file.ts`.

## Where it lives and what it is called

One file per quotation, under `apps/web/app/content/quotations/`, named by its
tag: `wieger-001-blocked-air.json`. Pages show it with
`<Quote tag="wieger-001-blocked-air" />`; a tag no file carries fails the build.

A new file is written from a short note by `apps/web/scripts/make-quotation.ts`,
whose first lines describe the note.

## Example

`wieger-001-blocked-air.json`, complete:

```json
{
  "id": "867b1be3-84d6-49be-b37c-c87ea681ce16",
  "tag": "wieger-001-blocked-air",
  "attestation": {
    "text": "气欲舒出。𠃑上礙於一也。",
    "pinyin": ["qi4", "yu4", "shu1", "chu1", null, null, "shang4", "ai4", "yu2", "yi1", "ye3", null],
    "provenance": {
      "source": { "type": "classic", "title": "Shuowen Jiezi", "author": [] }
    },
    "link": "https://ctext.org/shuo-wen-jie-zi/kao-bu#:~:text=%E6%B0%94%E6%AC%B2%E8%88%92%E5%87%BA%E3%80%82%F0%A0%83%91%E4%B8%8A%E7%A4%99%E6%96%BC%E4%B8%80%E4%B9%9F%E3%80%82"
  },
  "translation": {
    "text": "Air wishes to come out. The upward flow is blocked by the horizontal stroke.",
    "provenance": {
      "source": { "type": "webpage", "title": "Glyphica", "author": [] }
    }
  },
  "mappings": [
    { "zh": [[0, 1]], "en": [[0, 3]] },
    { "zh": [[1, 2]], "en": [[4, 10]] },
    { "zh": [[2, 3]], "en": [[14, 18]] },
    { "zh": [[3, 4]], "en": [[19, 22]] },
    { "zh": [[5, 6]], "en": [[35, 39]] },
    { "zh": [[6, 7]], "en": [[28, 34]] },
    { "zh": [[7, 8]], "en": [[43, 50]] },
    { "zh": [[8, 9]], "en": [[51, 53]] },
    { "zh": [[9, 10]], "en": [[58, 68], [69, 75]] },
    { "zh": [[10, 11]], "en": [[40, 42]] }
  ],
  "breaks": {
    "sm": { "zh": [], "en": [24] }
  }
}
```

## Fields

| Key | Meaning |
| --- | --- |
| `id` | A random UUID in lower case, made by the script. Never typed, never changed. |
| `tag` | The name pages use: the course, the lesson in three digits, and two words, from what the quotation says about its character. It may change, together with the pages that name it. |
| `attestation` | The Chinese: `text`, `pinyin`, `provenance` and an optional `link` to the exact sentence, which is shown instead of the provenance's link. |
| `translation` | The English: `text`, `provenance` and an optional `link`. Glyphica is the source of its own translations. |
| `mappings` | Which characters and which words say the same thing. They light up together. |
| `breaks` | Where new lines start, by screen size. |

No other keys are allowed, at any level: an unknown key is a mistake, not an
extension.

### Positions

Mappings and breaks point into the texts by position. A position is a gap
between characters, like a mark on a ruler:

```
  邊   事   甚   亟   。
0    1    2    3    4    5
```

A **range** is where a piece starts and where it stops: 邊事 is `[0, 2]`. Every
character counts as one, 𠃑 included, although JavaScript stores it as two: the
code splits a text with `[...text]` before counting.

### Mappings

A mapping has a list of ranges on each side, so it can join any number of
characters to any number of words: `{ "zh": [[7, 8]], "en": [[7, 10], [11, 21]] }`
joins 本 to "the" and "foundation". A word may be in no mapping.

Whether a word lights up together with the punctuation beside it is chosen for
each mapping: a range may cover "things." or only "things". The checks accept
both.

### Pinyin

One entry for each character of the text, in tone-number form (`"qi4"`), with v
for ü (`"nv3"`) because it is easier to type. Marks and ü are for display only.
The entry is `null` where there is no pronunciation: punctuation, and strokes
such as 𠃑.

### Provenance

`source` is the work, `label` and `locator` the place in it, and `link` an
address for that place. The words are those of the citation standard
[CSL](https://docs.citationstyles.org/en/stable/specification.html):

- a source has a `type` (`classic`, `book` or `webpage`), a `title`, a list of
  names under `author` (empty when there is none), and an optional `date` and `link`;
- a `label` is `book`, `chapter`, `line`, `page`, `part`, `section` or
  `volume`, and needs a `locator`. A place that is none of these has a
  `locator` alone, as written: `"“Quli I” (Rules of Propriety I), §2"`.

The page shows the title, and below it the authors and the place: "Xu Kai · vol. 35".

### Line breaks

| Size | From |
| --- | --- |
| `sm` | every screen |
| `md` | 768 px |
| `lg` | 1024 px |
| `xl` | 1280 px |

`sm` is required, with both languages. A larger size gives its own breaks for
one language or both, and replaces the smaller size's; a language it leaves out
keeps them. An empty list means no breaks. The space before a break stays in
the text, so that a screen without that break still shows it.

## What a valid file satisfies

The build checks every committed file and names the file and the problem. The
same checks run on any file with `pnpm validate-quotations path/to/file.json`
from `apps/web`.

1. `id` is a UUID, `tag` has the form above, and no other file has either.
2. Texts, titles and names are not empty and have no spaces around them.
3. `pinyin` has as many entries as the text has characters, and punctuation has `null`.
4. Both texts name their source. Links are absolute `http` or `https` addresses.
5. A mapping has at least one range on each side.
6. A range lies inside its text and is not empty.
7. No character is in two ranges.
8. Breaks fall inside the text, in order, and never inside an English word.

The checks say whether a file is well formed, not whether its content is right.
The snapshot tests in `apps/web/app/content/quotations/` guard the content:
they fail when a character or a word changes.

## Layout

Strict JSON in UTF-8, as `formatQuotation` writes it: two-space indentation,
with lists, mappings and each size's breaks on one line. The tests check the
committed files for it.
