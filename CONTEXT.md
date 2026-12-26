# Verbarium

Verbarium is a reading environment for Literary and Classical Chinese. Its lessons combine authored narrative with quotations whose source text and translation can be explored through many-to-many alignment.

## Data model authority

The executable relational schema is the declarative SQL under `supabase/schemas/`; `schema/verbarium.dbml` is a reference diagram kept in step with it. Hylia preserves the durable design reasoning behind both.

## Language

### Quotations

**Quotation**:
A passage of Chinese, its translation, and the mappings between them.
_Avoid_: Quote, sentence

**Quotation file**:
The committed JSON document that holds one quotation, named by its tag. `docs/quotation-contract.md` defines it.
_Avoid_: Quote JSON, export file

**Tag**:
The readable name pages use for a quotation: the course, the lesson and two words from what the quotation says about its character, such as `wieger-001-one-foundation`. Used once; may change.
_Avoid_: Quote ID, slug, key

**Quotation ID**:
The random, permanent identifier of a quotation. Made by the computer and never typed.
_Avoid_: Quote ID (the old names, such as `L001A-Q01`, which research notes still use)

**Attestation**:
The Chinese of a quotation, as its source has it.
_Avoid_: Original, source text

**Mapping**:
The characters and the words of a quotation that say the same thing, any number on each side. Pointing at one lights them all.
_Avoid_: Match, link (ambiguous with hyperlinks)

**Range**:
A run of characters in a text, given by the gap where it starts and the gap where it stops.
_Avoid_: Token

**Source**:
A work that quotations come from, with its type, title, authors and date.
_Avoid_: Provenance (the source and the place in it)

**Provenance**:
Where a text comes from: its source, and the place in it, such as volume 35.
_Avoid_: Source link

**Source link**:
The address where a quotation's Chinese can be read: the exact sentence, or else the place in the source.
_Avoid_: Provenance link

### Dictionary

**Dictionary page**:
The MDX document for one headword: its entries, readings and senses, with the writing around them, written as `docs/dictionary-authoring.md` describes.
_Avoid_: Dictionary entry (an entry is one lexical treatment within a page)

**Dictionary address**:
The URL of a dictionary page, `/dictionary/<headword>`, such as `/dictionary/血` for `血.mdx`.
_Avoid_: Dictionary route, dictionary URL

**Dictionary index**:
The page at `/dictionary` listing every dictionary page in the order of its first reading, with a search by headword, reading or gloss.
_Avoid_: Glossary

**Headword**:
The written Traditional Chinese string a dictionary entry is filed under: one character such as `一`, or several such as `君子`. The written string itself is its identity.
_Avoid_: Glyph

**Entry**:
One lexical treatment of a headword, grouping the readings and senses that belong together. A headword standing for genuinely different words has several entries.
_Avoid_: Article

**Reading**:
One modern Mandarin pronunciation of an entry, written in Hanyu Pinyin with tone marks, such as `xuè`.
_Avoid_: Pinyin

**Sense**:
One meaning of an entry, which passages can illustrate as examples.
_Avoid_: Meaning

**Gloss**:
The short English rendering of a sense, such as "blood": the sense's line in its dictionary page's numbered list, and what the page description, the dictionary index, search and flashcards show of it. The sense's own writing explains it.
_Avoid_: Definition, translation

**Etymology**:
The part of a dictionary page after its entries: the writing outside them, with each quotation under its source's name, such as a *Shuowen Jiezi* definition. Its tag reads "Etymology:", as the entries' reads "Meaning:".

**Usage note**:
A free-text qualification of where, when or in what context a sense is used, such as a period, region, genre or register.

### Readers

**Reader**:
A person reading Verbarium. Anyone can read lessons; a signed-in reader's lesson completions are saved.
_Avoid_: User, learner

**Lesson address**:
The URL of a lesson, `/lessons/N`, where N is the lesson's number: the number in its file name, `001.mdx` for Lesson 1.
_Avoid_: Lesson route, lesson URL

**Lesson subtitle**:
The one line a lesson writes on its header to say what it is about, such as "About the primitive 一, a single stroke." The lesson index and the page description show the same line.
_Avoid_: Lesson description, tagline

**Lesson index**:
The page at `/lessons` listing every committed lesson in course order, each linking to its lesson address.
_Avoid_: Lesson list, table of contents

**Course position**:
The indicator showing where a lesson stands in the course: its number along a line that ends at the course's last lesson, 177 in Wieger's course. Not on the page for now: it left the lesson's header in 2026-11 until it has a better place.
_Avoid_: Progress bar, tracker

**Displayed character**:
A character a lesson shows on its own, with `<CharDisplay>` or `<CharacterFocus>`. It links to its dictionary page, and that page names the lessons that display it.
_Avoid_: Taught character, lesson character

**Lesson completion**:
The record that a reader finished a lesson.
_Avoid_: Progress (ambiguous with the course position)
