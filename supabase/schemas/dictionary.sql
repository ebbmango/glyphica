-- The dictionary's master copy: headwords, their readings and senses, and which
-- readings each sense is read with. Edited in the Supabase dashboard; the
-- export script writes it into the repository for the build.

create table public.headword (
  headword text primary key,
  -- A typo guard, not a linguistic limit: the model may hold other languages.
  check (char_length(headword) between 1 and 32),
  check (headword !~ '\s'),
  -- The Kangxi radical, by number; null when not recorded.
  radical smallint check (radical between 1 and 214)
);

-- One pronunciation of a headword, in pinyin with tone numbers: xue4, ma5 for
-- the neutral tone, v for ü (lv4), syllables separated by one space (jun1 zi3).
-- The build turns it into tone marks for display.
create table public.reading (
  id uuid primary key default gen_random_uuid(),
  headword text not null references public.headword on delete restrict,
  pinyin text not null check (pinyin ~ '^[a-z]+[1-5]( [a-z]+[1-5])*$'),
  unique (headword, pinyin)
);

-- One meaning of a headword. Its id is what flashcard history points at; its
-- tag is how a dictionary page names it (<Sense tag="at-once">), so a tag can
-- be changed without losing history.
create table public.sense (
  id uuid primary key default gen_random_uuid(),
  headword text not null references public.headword on delete restrict,
  tag text not null check (tag ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  gloss text not null check (char_length(gloss) >= 1 and gloss = btrim(gloss)),
  -- The lesson that teaches this sense; null when no lesson does yet.
  lesson smallint check (lesson between 1 and 177),
  unique (headword, tag)
);

-- Which readings each sense is read with. Rows name their sense and reading by
-- headword, tag and pinyin, so they are readable in the dashboard and a sense
-- can only meet a reading of its own headword; changing a tag or a pinyin carries
-- through. Deleting a sense deletes its links; a reading cannot be deleted while
-- a sense uses it. Context says where the reading is used, as in "alone" or "in
-- compounds" for a literary and a colloquial reading.
create table public.sense_reading (
  headword text not null,
  sense_tag text not null,
  pinyin text not null,
  context text check (char_length(context) >= 1 and context = btrim(context)),
  primary key (headword, sense_tag, pinyin),
  foreign key (headword, sense_tag) references public.sense (headword, tag)
    on update cascade on delete cascade,
  foreign key (headword, pinyin) references public.reading (headword, pinyin)
    on update cascade on delete restrict
);

-- Anyone may read the dictionary, signed in or not; no API role may change it.
-- It is edited in the Supabase dashboard, which works as the database owner.
alter table public.headword enable row level security;
alter table public.reading enable row level security;
alter table public.sense enable row level security;
alter table public.sense_reading enable row level security;

-- Some Supabase projects let both roles change every new table, so that is taken
-- away before reading is granted.
revoke all on public.headword, public.reading, public.sense, public.sense_reading
  from anon, authenticated;
grant select on public.headword, public.reading, public.sense, public.sense_reading
  to anon, authenticated;

create policy "Anyone reads headwords" on public.headword
  for select to anon, authenticated using (true);
create policy "Anyone reads readings" on public.reading
  for select to anon, authenticated using (true);
create policy "Anyone reads senses" on public.sense
  for select to anon, authenticated using (true);
create policy "Anyone reads which readings a sense has" on public.sense_reading
  for select to anon, authenticated using (true);
