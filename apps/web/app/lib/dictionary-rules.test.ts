// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Checks what the dictionary tables accept and what each deletion does, by
// running every migration in a throwaway Postgres in memory. The hosted project
// is never touched here; dictionary-access.test.ts checks who may read and write it.

const migrations = new URL("../../../../supabase/migrations/", import.meta.url);

// The parts of Supabase that the migrations refer to.
const supabase = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql as 'select null::uuid';
`;

const refusedByCheck = { code: "23514" };
const refusedAsRepeated = { code: "23505" };
const refusedAsUnknown = { code: "23503" };
const refusedWhileInUse = { code: "23001" };

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(supabase);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
}, 30_000);

afterAll(() => db.close());

// 血 has two readings that share both senses.
beforeEach(() =>
  db.exec(`
    truncate public.headword, public.reading, public.sense, public.sense_reading;
    insert into public.headword (headword, radical) values ('血', 143), ('大', 37);
    insert into public.reading (headword, pinyin) values ('血', 'xue4'), ('血', 'xie3'), ('大', 'da4');
    insert into public.sense (headword, tag, gloss, lesson) values ('血', 'blood', 'blood', 1), ('血', 'kin', 'kin', null);
    insert into public.sense_reading (headword, sense_tag, pinyin) values
      ('血', 'blood', 'xue4'), ('血', 'blood', 'xie3'), ('血', 'kin', 'xue4'), ('血', 'kin', 'xie3');
  `),
);

const count = async (table: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from public.${table}`)).rows[0].n;

describe("what the dictionary tables accept", () => {
  it.each([1, 214, null])("accepts the radical %s", async (radical) => {
    await db.query("insert into public.headword values ('一', $1)", [radical]);
    expect(await count("headword")).toBe(3);
  });

  it.each([0, 215])("refuses the radical %s", async (radical) => {
    await expect(db.query("insert into public.headword values ('一', $1)", [radical])).rejects.toMatchObject(refusedByCheck);
  });

  it.each(["nü3", "ma5", "jun1 zi3"])("accepts the pinyin %s", async (pinyin) => {
    await db.query("insert into public.reading (headword, pinyin) values ('大', $1)", [pinyin]);
    expect(await count("reading")).toBe(4);
  });

  it.each(["dà", "da", "da6", "Da4", "nv3", "da4 "])("refuses the pinyin %j", async (pinyin) => {
    await expect(
      db.query("insert into public.reading (headword, pinyin) values ('大', $1)", [pinyin]),
    ).rejects.toMatchObject(refusedByCheck);
  });

  it("refuses a tag that its headword already has, and accepts it for another headword", async () => {
    const add = (headword: string) =>
      db.query("insert into public.sense (headword, tag, gloss) values ($1, 'blood', 'blood')", [headword]);
    await expect(add("血")).rejects.toMatchObject(refusedAsRepeated);
    await add("大");
    expect(await count("sense")).toBe(3);
  });

  it("refuses to link a sense to another headword's reading", async () => {
    await expect(
      db.exec("insert into public.sense_reading (headword, sense_tag, pinyin) values ('血', 'blood', 'da4')"),
    ).rejects.toMatchObject(refusedAsUnknown);
  });
});

describe("changing and deleting in the dictionary", () => {
  it("carries a changed tag and a corrected pinyin through to the links", async () => {
    await db.exec(`
      update public.sense set tag = 'family' where tag = 'kin';
      update public.reading set pinyin = 'xie1' where pinyin = 'xie3';
    `);
    const { rows } = await db.query("select sense_tag, pinyin from public.sense_reading where sense_tag = 'family' order by pinyin");
    expect(rows).toEqual([
      { sense_tag: "family", pinyin: "xie1" },
      { sense_tag: "family", pinyin: "xue4" },
    ]);
  });

  it("deletes a sense together with its links, and nothing else", async () => {
    await db.exec("delete from public.sense where tag = 'kin'");
    expect([await count("sense"), await count("sense_reading"), await count("reading")]).toEqual([1, 2, 3]);
  });

  it("refuses to delete a reading while a sense uses it", async () => {
    await expect(db.exec("delete from public.reading where pinyin = 'xie3'")).rejects.toMatchObject(refusedWhileInUse);
    await db.exec("delete from public.sense; delete from public.reading where pinyin = 'xie3'");
    expect(await count("reading")).toBe(2);
  });

  it("refuses to delete a headword while it has readings", async () => {
    await expect(db.exec("delete from public.headword where headword = '大'")).rejects.toMatchObject(refusedWhileInUse);
  });

  it("refuses to delete a headword while it has senses", async () => {
    await db.exec(`
      delete from public.reading where headword = '大';
      insert into public.sense (headword, tag, gloss) values ('大', 'big', 'big');
    `);
    await expect(db.exec("delete from public.headword where headword = '大'")).rejects.toMatchObject(refusedWhileInUse);
    await db.exec("delete from public.sense where headword = '大'; delete from public.headword where headword = '大'");
    expect(await count("headword")).toBe(1);
  });
});
