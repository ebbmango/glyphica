-- What the quotation tables accept, what each deletion does, and who may read
-- and change them. dictionary.test.sql explains how these tests work.
--   23514 a check failed          23502 something required is missing
--   23505 already exists          23503 something else depends on it
--   42501 not allowed

begin;
create extension if not exists pgtap with schema extensions;
select plan(87);

-- One quotation: 親也。 in the Shuowen, with Glyphica's translation. Its author
-- is added only here, to try the rules for authors.
insert into public.source (id, type, title) values
  ('00000000-0000-0000-0000-0000000000a1', 'classic', 'Shuowen Jiezi'),
  ('00000000-0000-0000-0000-0000000000a2', 'webpage', 'Glyphica');
insert into public.author (id, name) values ('00000000-0000-0000-0000-0000000000b1', 'Xu Shen');
insert into public.source_author (source_id, author_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1');
insert into public.provenance (id, source_id, label, locator) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 'volume', '8'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', null, null);
insert into public.attestation (id, text, pinyin, provenance_id) values
  ('00000000-0000-0000-0000-0000000000d1', '親也。', '{qin1,ye3,null}', '00000000-0000-0000-0000-0000000000c1');
insert into public.translation (id, text, provenance_id) values
  ('00000000-0000-0000-0000-0000000000e1', 'Kinship.', '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-0000000000e2', 'It is kinship.', '00000000-0000-0000-0000-0000000000c2');
insert into public.alignment (id, tag, attestation_id, translation_id, mappings) values
  ('00000000-0000-0000-0000-0000000000f1', 'wieger-002-human-kinship',
   '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1', '[{"zh": [[0, 1]], "en": [[0, 8]]}]');

-- Sources and places

select throws_ok($$ insert into public.source (type, title) values ('scroll', 'X') $$, '23514', null, 'refuses an unknown type of source');
select throws_ok($$ insert into public.source (type, title) values ('book', '') $$, '23514', null, 'refuses a source with an empty title');
select throws_ok($$ insert into public.source (type, title, link) values ('book', 'X', 'ctext.org') $$, '23514', null, 'refuses a link that is not a web address');
select lives_ok($$ insert into public.provenance (source_id, locator) values ('00000000-0000-0000-0000-0000000000a1', 'preface') $$, 'accepts a place without a label');
select throws_ok($$ insert into public.provenance (source_id, label) values ('00000000-0000-0000-0000-0000000000a1', 'volume') $$, '23514', null, 'refuses a label without its number');
select throws_ok($$ insert into public.provenance (source_id, label, locator) values ('00000000-0000-0000-0000-0000000000a1', 'scroll', '1') $$, '23514', null, 'refuses an unknown label');
select throws_ok($$ insert into public.provenance (locator) values ('1') $$, '23502', null, 'refuses a provenance without a source');

-- Texts

select throws_ok($$ insert into public.attestation (text, pinyin) values ('親', '{qin1}') $$, '23502', null, 'refuses a Chinese text without a provenance');
select throws_ok($$ insert into public.translation (text) values ('Kinship.') $$, '23502', null, 'refuses a translation without a provenance');
select lives_ok($$ insert into public.attestation (text, pinyin, provenance_id) values ('𠃑上', '{null,shang4}', '00000000-0000-0000-0000-0000000000c1') $$, 'counts 𠃑 as one character');
select throws_ok(format('insert into public.attestation (text, pinyin, provenance_id) values (''親也'', %L, ''00000000-0000-0000-0000-0000000000c1'')', pinyin), '23514', null, 'refuses the pinyin ' || pinyin || ' for 親也')
  from unnest(array['{qin1}', '{qin1,ye3,null}', '{qīn,ye3}', '{qin,ye3}', '{nü3,ye3}', '{"",ye3}']) as pinyin;

-- Quotations

select throws_ok($$ insert into public.alignment (tag, attestation_id, translation_id, mappings) values ('wieger-002-other-tag', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1', '[]') $$,
  '23505', null, 'refuses to pair the same text and translation twice');
select throws_ok($$ insert into public.alignment (tag, attestation_id, translation_id, mappings) values ('wieger-002-human-kinship', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e2', '[]') $$,
  '23505', null, 'refuses a tag that another quotation has');
select throws_ok($$ insert into public.alignment (tag, attestation_id, translation_id, mappings) values ('wieger-002-kinship', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e2', '[]') $$,
  '23514', null, 'refuses a tag that does not end in two words');
select throws_ok($$ insert into public.alignment (tag, attestation_id, translation_id, mappings) values ('wieger-002-other-tag', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e2', '{}') $$,
  '23514', null, 'refuses mappings that are not a list');
select lives_ok($$ insert into public.alignment (tag, attestation_id, translation_id, mappings) values ('wieger-002-other-tag', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e2', '[]') $$,
  'accepts a second translation of the same text');
select lives_ok($$ update public.alignment set tag = 'wieger-002-near-kinship' where tag = 'wieger-002-human-kinship' $$, 'lets a tag change');

-- Deleting

select throws_ok($$ delete from public.source where title = 'Shuowen Jiezi' $$, '23503', null, 'refuses to delete a source while a provenance uses it');
select throws_ok($$ delete from public.author $$, '23503', null, 'refuses to delete an author while a source names them');
select throws_ok($$ delete from public.provenance where id = '00000000-0000-0000-0000-0000000000c1' $$, '23503', null, 'refuses to delete a provenance while a Chinese text uses it');
select throws_ok($$ delete from public.provenance where id = '00000000-0000-0000-0000-0000000000c2' $$, '23503', null, 'refuses to delete a provenance while a translation uses it');
select throws_ok($$ delete from public.attestation where text = '親也。' $$, '23503', null, 'refuses to delete a Chinese text while a quotation uses it');
select throws_ok($$ delete from public.translation where text = 'Kinship.' $$, '23503', null, 'refuses to delete a translation while a quotation uses it');

-- Who may read and change them: a visitor (anon) and a signed-in user (authenticated).

create function pg_temp.may_only_read(who text) returns setof text language plpgsql as $$
declare
  quotation_table text;
  a_column text;
begin
  foreach quotation_table in array array['source', 'author', 'source_author', 'provenance', 'attestation', 'translation', 'alignment'] loop
    a_column := case quotation_table when 'source_author' then 'position' else 'id' end;
    execute format('set local role %I', who);
    return next isnt_empty(format('select * from public.%I', quotation_table), who || ' can read ' || quotation_table);
    return next throws_ok(format('insert into public.%I default values', quotation_table), '42501', null, who || ' cannot add to ' || quotation_table);
    return next throws_ok(format('update public.%I set %I = %I', quotation_table, a_column, a_column), '42501', null, who || ' cannot change ' || quotation_table);
    return next throws_ok(format('delete from public.%I', quotation_table), '42501', null, who || ' cannot delete from ' || quotation_table);
    reset role;
  end loop;
end $$;

select pg_temp.may_only_read('anon');
select pg_temp.may_only_read('authenticated');

-- Last, because it takes the quotation apart.

delete from public.alignment;
delete from public.attestation;
delete from public.provenance where source_id = '00000000-0000-0000-0000-0000000000a1';
select lives_ok($$ delete from public.source where title = 'Shuowen Jiezi' $$, 'deletes a source that nothing uses');
select is((select count(*)::int from public.source_author), 0, 'deletes the author links of a deleted source');
select is((select count(*)::int from public.author), 1, 'keeps the author of a deleted source');

select * from finish();
rollback;
