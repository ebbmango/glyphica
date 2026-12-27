-- Brings the dictionary tables to the design of 2026-12-25 and 2026-12-26. They
-- were empty on the hosted project when this was written.

-- A headword may name its Kangxi radical, by number.
alter table public.headword add column radical smallint;
alter table public.headword add constraint headword_radical_check check (radical between 1 and 214);

-- Pinyin writes ü as ü, as the quotations do, not as v.
alter table public.reading drop constraint reading_pinyin_check;
alter table public.reading add constraint reading_pinyin_check
  check (pinyin ~ '^[a-uw-zü]+[1-5]( [a-uw-zü]+[1-5])*$');

-- A sense is named by a tag, like a quotation.
alter table public.sense rename column key to tag;
alter table public.sense rename constraint sense_key_check to sense_tag_check;
alter table public.sense rename constraint sense_headword_key_key to sense_headword_tag_key;
alter table public.sense_reading rename column sense_key to sense_tag;

-- Senses are deleted, not retired, and take their links to readings with them.
alter table public.sense drop column retired_at;
alter table public.sense_reading drop constraint sense_reading_headword_sense_key_fkey;
alter table public.sense_reading add constraint sense_reading_headword_sense_tag_fkey
  foreign key (headword, sense_tag) references public.sense (headword, tag)
  on update cascade on delete cascade;
