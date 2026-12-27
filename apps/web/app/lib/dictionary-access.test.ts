// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

// Asks the hosted project whether a visitor can read the dictionary tables and
// is stopped from changing them. It would notice a rule changed by hand in the
// dashboard; supabase/tests/dictionary.test.sql checks the rules themselves, for
// signed-in users too, without touching the hosted project. The writes aim at a
// headword that does not exist, so even a broken rule cannot touch real rows.

const url = "https://fxgwfhdpvppoyvpkxdbs.supabase.co";
const publishableKey = "sb_publishable_aII57dGZJYNqRjFJ24AWgw_UySBIeQ0";
const tables = ["headword", "reading", "sense", "sense_reading"];
const nowhere = "測試不存在";
const insufficientPrivilege = "42501";

const db = createClient(url, publishableKey, { auth: { persistSession: false } });

describe("the hosted dictionary, for a visitor", () => {
  it.each(tables)("can be read: %s", async (table) => {
    const { error } = await db.from(table).select().limit(1);
    expect(error).toBeNull();
  });

  it.each(tables)("cannot be inserted into: %s", async (table) => {
    const { error } = await db.from(table).insert({ headword: nowhere });
    expect(error?.code).toBe(insufficientPrivilege);
  });

  it.each(tables)("cannot be updated: %s", async (table) => {
    const { error } = await db.from(table).update({ headword: nowhere }).eq("headword", nowhere);
    expect(error?.code).toBe(insufficientPrivilege);
  });

  it.each(tables)("cannot be deleted from: %s", async (table) => {
    const { error } = await db.from(table).delete().eq("headword", nowhere);
    expect(error?.code).toBe(insufficientPrivilege);
  });
});
