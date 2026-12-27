// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

// Asks the hosted project whether a visitor can read the dictionary and the
// quotations and is stopped from changing them. It would notice a rule changed by
// hand in the dashboard; supabase/tests checks the rules themselves, for signed-in
// users too, without touching the hosted project. The writes aim at a row that
// does not exist, so even a broken rule cannot touch real ones.

const url = "https://fxgwfhdpvppoyvpkxdbs.supabase.co";
const publishableKey = "sb_publishable_aII57dGZJYNqRjFJ24AWgw_UySBIeQ0";
const noHeadword = { headword: "測試不存在" };
const noId = { id: "00000000-0000-0000-0000-000000000000" };
/** Each table, and a row it does not have. */
const tables: Array<[table: string, missing: Record<string, string>]> = [
  ["headword", noHeadword],
  ["reading", noHeadword],
  ["sense", noHeadword],
  ["sense_reading", noHeadword],
  ["source", noId],
  ["author", noId],
  ["source_author", { source_id: noId.id }],
  ["provenance", noId],
  ["attestation", noId],
  ["translation", noId],
  ["alignment", noId],
];
const insufficientPrivilege = "42501";

const db = createClient(url, publishableKey, { auth: { persistSession: false } });

describe("the hosted database, for a visitor", () => {
  it.each(tables)("can be read: %s", async (table) => {
    const { error } = await db.from(table).select().limit(1);
    expect(error).toBeNull();
  });

  it.each(tables)("cannot be inserted into: %s", async (table, missing) => {
    const { error } = await db.from(table).insert(missing);
    expect(error?.code).toBe(insufficientPrivilege);
  });

  it.each(tables)("cannot be updated: %s", async (table, missing) => {
    const { error } = await db.from(table).update(missing).match(missing);
    expect(error?.code).toBe(insufficientPrivilege);
  });

  it.each(tables)("cannot be deleted from: %s", async (table, missing) => {
    const { error } = await db.from(table).delete().match(missing);
    expect(error?.code).toBe(insufficientPrivilege);
  });
});
