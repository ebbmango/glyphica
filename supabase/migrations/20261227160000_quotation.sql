-- Replaces the first quotation tables, which were empty and never used.
drop table public.alignment;
drop table public.translation;
drop table public.attestation;
drop table public.passage;
drop table public.provenance;

-- The quotations: a Chinese text, its translation, where each comes from, and
-- which words correspond. docs/quotation-contract.md describes the file format,
-- which has the same parts. The words for sources are those of the citation
-- standard CSL.

-- A work that texts come from. Glyphica is one, for its own translations.
create table public.source (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('classic', 'book', 'webpage')),
  title text not null check (char_length(title) >= 1 and title = btrim(title)),
  date text check (char_length(date) >= 1 and date = btrim(date)),
  link text check (link ~ '^https?://')
);

create table public.author (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) >= 1 and name = btrim(name))
);

-- Who wrote which source, in order: 1 for the first author. A source may have none.
create table public.source_author (
  source_id uuid not null references public.source on delete cascade,
  author_id uuid not null references public.author on delete restrict,
  position smallint not null default 1 check (position >= 1),
  primary key (source_id, author_id),
  unique (source_id, position)
);

-- Where a text comes from: the source and the place in it, such as volume 35.
create table public.provenance (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.source on delete restrict,
  label text check (label in ('book', 'chapter', 'line', 'page', 'part', 'section', 'volume')),
  locator text check (char_length(locator) >= 1 and locator = btrim(locator)),
  link text check (link ~ '^https?://'),
  -- "volume" says nothing without its number.
  constraint provenance_label_needs_locator check (label is null or locator is not null)
);

-- The Chinese. Pinyin has one entry for each character, as in the dictionary
-- (xue4, nv3), or null where there is none: punctuation, and strokes such as 𠃑.
create table public.attestation (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) >= 1 and text = btrim(text)),
  pinyin text[] not null,
  provenance_id uuid not null references public.provenance on delete restrict,
  link text check (link ~ '^https?://'),
  constraint attestation_pinyin_per_character check (cardinality(pinyin) = char_length(text)),
  constraint attestation_pinyin_form
    check (array_to_string(pinyin, ' ', '-') ~ '^([a-z]+[1-5]|-)( ([a-z]+[1-5]|-))*$')
);

create table public.translation (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) >= 1 and text = btrim(text)),
  provenance_id uuid not null references public.provenance on delete restrict,
  link text check (link ~ '^https?://')
);

-- A quotation: one Chinese text with one translation of it. The id never
-- changes; the tag is what pages write (<Quote tag="…" />) and may. The script
-- that writes the quotation files checks what is inside mappings and breaks.
create table public.alignment (
  id uuid primary key default gen_random_uuid(),
  tag text not null unique check (tag ~ '^[a-z]+-[0-9]{3}-[a-z]+-[a-z]+$'),
  attestation_id uuid not null references public.attestation on delete restrict,
  translation_id uuid not null references public.translation on delete restrict,
  mappings jsonb not null check (jsonb_typeof(mappings) = 'array'),
  breaks jsonb not null default '{"sm": {"zh": [], "en": []}}' check (jsonb_typeof(breaks) = 'object'),
  unique (attestation_id, translation_id)
);

-- Anyone may read the quotations, signed in or not; no API role may change them.
alter table public.source enable row level security;
alter table public.author enable row level security;
alter table public.source_author enable row level security;
alter table public.provenance enable row level security;
alter table public.attestation enable row level security;
alter table public.translation enable row level security;
alter table public.alignment enable row level security;

revoke all on public.source, public.author, public.source_author, public.provenance,
  public.attestation, public.translation, public.alignment
  from anon, authenticated;
grant select on public.source, public.author, public.source_author, public.provenance,
  public.attestation, public.translation, public.alignment
  to anon, authenticated;

create policy "Anyone reads sources" on public.source
  for select to anon, authenticated using (true);
create policy "Anyone reads authors" on public.author
  for select to anon, authenticated using (true);
create policy "Anyone reads who wrote a source" on public.source_author
  for select to anon, authenticated using (true);
create policy "Anyone reads provenances" on public.provenance
  for select to anon, authenticated using (true);
create policy "Anyone reads attestations" on public.attestation
  for select to anon, authenticated using (true);
create policy "Anyone reads translations" on public.translation
  for select to anon, authenticated using (true);
create policy "Anyone reads alignments" on public.alignment
  for select to anon, authenticated using (true);
