-- What the dictionary tables accept, what each deletion does, and who may read
-- and change them. Runs in a throwaway copy of Supabase: supabase test db.
--
-- Everything happens in one transaction that is undone at the end. throws_ok
-- passes only if the database refuses the command for the reason named by its code:
--   23514 a check failed          23505 already exists
--   23503 or 23001 something else depends on it, or what it names does not exist
--   42501 not allowed

begin;
create extension if not exists pgtap with schema extensions;
select plan(57);

-- 血 has two readings that share both senses.
insert into public.headword (headword, radical) values ('血', 143), ('大', 37);
insert into public.reading (headword, pinyin) values ('血', 'xue4'), ('血', 'xie3'), ('大', 'da4');
insert into public.sense (headword, tag, gloss, lesson) values
  ('血', 'blood', 'blood', 1), ('血', 'kin', 'kin', null);
insert into public.sense_reading (headword, sense_tag, pinyin) values
  ('血', 'blood', 'xue4'), ('血', 'blood', 'xie3'), ('血', 'kin', 'xue4'), ('血', 'kin', 'xie3');

-- Radicals

select lives_ok($$ insert into public.headword values ('一', 1) $$, 'accepts the radical 1');
select lives_ok($$ insert into public.headword values ('龠', 214) $$, 'accepts the radical 214');
select lives_ok($$ insert into public.headword values ('君子', null) $$, 'accepts a headword without a radical');
select throws_ok($$ insert into public.headword values ('人', 0) $$, '23514', null, 'refuses the radical 0');
select throws_ok($$ insert into public.headword values ('人', 215) $$, '23514', null, 'refuses the radical 215');

-- Pinyin

select lives_ok(format('insert into public.reading (headword, pinyin) values (''大'', %L)', pinyin), 'accepts the pinyin ' || pinyin)
  from unnest(array['nv3', 'ma5', 'jun1 zi3']) as pinyin;
select throws_ok(format('insert into public.reading (headword, pinyin) values (''大'', %L)', pinyin), '23514', null, 'refuses the pinyin "' || pinyin || '"')
  from unnest(array['dà', 'da', 'da6', 'Da4', 'nü3', 'da4 ']) as pinyin;

-- Tags and links

select throws_ok($$ insert into public.sense (headword, tag, gloss) values ('血', 'blood', 'blood') $$, '23505', null,
  'refuses a tag that its headword already has');
select lives_ok($$ insert into public.sense (headword, tag, gloss) values ('大', 'blood', 'blood') $$,
  'accepts the same tag for another headword');
select throws_ok($$ insert into public.sense_reading (headword, sense_tag, pinyin) values ('血', 'blood', 'da4') $$, '23503', null,
  'refuses to link a sense to another headword''s reading');

-- Changing

update public.sense set tag = 'family' where headword = '血' and tag = 'kin';
update public.reading set pinyin = 'xie1' where headword = '血' and pinyin = 'xie3';
select results_eq(
  $$ select pinyin from public.sense_reading where sense_tag = 'family' order by pinyin $$,
  array['xie1', 'xue4'],
  'carries a changed tag and a corrected pinyin through to the links');

-- Deleting

select throws_ok($$ delete from public.reading where pinyin = 'xie1' $$, '23503', null, 'refuses to delete a reading while a sense uses it');
select throws_ok($$ delete from public.headword where headword = '血' $$, '23503', null, 'refuses to delete a headword while it has readings');

delete from public.sense where tag = 'family';
select is((select count(*)::int from public.sense_reading where headword = '血'), 2, 'deletes the links of a deleted sense, and no others');
select is((select count(*)::int from public.reading where headword = '血'), 2, 'keeps the readings of a deleted sense');

delete from public.sense where headword = '血';
select lives_ok($$ delete from public.reading where headword = '血' $$, 'deletes readings that no sense uses');
insert into public.sense (headword, tag, gloss) values ('血', 'blood', 'blood');
select throws_ok($$ delete from public.headword where headword = '血' $$, '23503', null, 'refuses to delete a headword while it has senses');
delete from public.sense where headword = '血';
select lives_ok($$ delete from public.headword where headword = '血' $$, 'deletes a headword that has neither');

-- Who may read and change them: a visitor (anon) and a signed-in user
-- (authenticated). Each command is tried as that person.

insert into public.sense_reading (headword, sense_tag, pinyin) values ('大', 'blood', 'da4');

create function pg_temp.may_only_read(who text) returns setof text language plpgsql as $$
declare
  dictionary_table text;
begin
  foreach dictionary_table in array array['headword', 'reading', 'sense', 'sense_reading'] loop
    execute format('set local role %I', who);
    return next isnt_empty(format('select * from public.%I', dictionary_table), who || ' can read ' || dictionary_table);
    return next throws_ok(format('insert into public.%I (headword) values (''人'')', dictionary_table), '42501', null, who || ' cannot add to ' || dictionary_table);
    return next throws_ok(format('update public.%I set headword = headword', dictionary_table), '42501', null, who || ' cannot change ' || dictionary_table);
    return next throws_ok(format('delete from public.%I', dictionary_table), '42501', null, who || ' cannot delete from ' || dictionary_table);
    reset role;
  end loop;
end $$;

select pg_temp.may_only_read('anon');
select pg_temp.may_only_read('authenticated');

select * from finish();
rollback;
