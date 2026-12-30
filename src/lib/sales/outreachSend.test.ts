import { afterEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { salesDb, asRole, FOUNDER } from "../../../tests/salesDbFixture";
import { sqlClient } from "../../../tests/sales-harness/sqlClient";
import { sendOutreach } from "./outreachSend.server";
import {
  DELIVERY_UNCONFIRMED,
  outreachBody,
  rawOutreachEmail,
} from "./outreachEmail";
import type { SendResult } from "./outreachMailer.server";

const ADDRESS = "PO Box 100, Testville, MS 38800";
const dbs: PGlite[] = [];
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((d) => d.close()));
});
function one<T>(rows: T[]): T {
  const r = rows[0];
  if (!r) throw new Error("Fixture missing");
  return r;
}
async function setup(repaired: boolean, address = ADDRESS) {
  const db = await salesDb(repaired);
  dbs.push(db);
  await asRole(db, "authenticated", FOUNDER);
  const client = sqlClient(db);
  await db.query("INSERT INTO sales_settings(key,value) VALUES('main',$1)", [
    JSON.stringify({ outreachAddress: address }),
  ]);
  const p = one(
    (
      await db.query<{ id: string }>(
        "INSERT INTO sales_prospects(name) VALUES('Fixture') RETURNING id",
      )
    ).rows,
  ).id;
  const c = one(
    (
      await db.query<{ id: string }>(
        "INSERT INTO sales_contacts(prospect_id,full_name,email) VALUES($1,'Director','fixture@example.org') RETURNING id",
        [p],
      )
    ).rows,
  ).id;
  const add = async () =>
    one(
      (
        await db.query<{ id: string }>(
          "INSERT INTO sales_outreach_drafts(prospect_id,contact_id,subject,body) VALUES($1,$2,'Hello','Message') RETURNING id",
          [p, c],
        )
      ).rows,
    ).id;
  const id = await add();
  const read = async (x = id) => {
    const { data } = await client
      .from("sales_outreach_drafts")
      .select("*")
      .eq("id", x)
      .single();
    if (!data) throw new Error("Fixture missing");
    return data;
  };
  const send = vi.fn(async (): Promise<SendResult> => "sent");
  const ready = vi.fn(async () => true);
  const go = async (x = id, revision?: string) =>
    sendOutreach(
      client,
      client,
      FOUNDER,
      {
        id: x,
        revision: revision ?? (await read(x)).updated_at,
        to: "fixture@example.org",
        address,
      },
      { ready, send },
    );
  return { db, p, c, id, add, read, send, ready, go };
}

describe.each([false, true])("outreach sending, pending rules %s", (rep) => {
  it("sends one approved email and never sends it twice", async () => {
    const t = await setup(rep);
    const revision = (await t.read()).updated_at;
    const both = await Promise.allSettled([
      t.go(t.id, revision),
      t.go(t.id, revision),
    ]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(t.go()).rejects.toThrow("cannot be sent");
    expect(t.send).toHaveBeenCalledTimes(1);
    const row = await t.read();
    expect(row.status).toBe("sent");
    expect(row.approved_at).toBeTruthy();
    expect(
      (await t.db.query("SELECT 1 FROM sales_notes")).rows,
    ).toHaveLength(1);
  });
  it("locks an unknown outcome and frees a definite refusal", async () => {
    const t = await setup(rep);
    t.send.mockResolvedValueOnce("refused");
    await expect(t.go()).rejects.toThrow("Nothing was sent");
    t.send.mockResolvedValueOnce("unknown");
    await expect(t.go()).rejects.toThrow(DELIVERY_UNCONFIRMED);
    await expect(t.go()).rejects.toThrow(DELIVERY_UNCONFIRMED);
    expect(t.send).toHaveBeenCalledTimes(2);
  });
  it("sends no more than 20 in 24 hours", async () => {
    const t = await setup(rep);
    for (let i = 0; i < 20; i++) await t.go(await t.add());
    await expect(t.go()).rejects.toThrow("Daily limit");
    expect(t.send).toHaveBeenCalledTimes(20);
    expect((await t.read()).rejected_reason).toBeNull();
  });
  it("blocks opt-outs, do-not-contact, stale edits and a missing mailbox", async () => {
    const t = await setup(rep);
    const old = (await t.read()).updated_at;
    t.ready.mockResolvedValueOnce(false);
    await expect(t.go()).rejects.toThrow("not connected");
    await t.db.query("UPDATE sales_outreach_drafts SET body='New' WHERE id=$1", [
      t.id,
    ]);
    await expect(t.go(t.id, old)).rejects.toThrow("Draft changed");
    await t.db.exec(
      "INSERT INTO sales_suppressions(domain) VALUES('example.org')",
    );
    await expect(t.go()).rejects.toThrow("suppressed");
    await t.db.exec("UPDATE sales_contacts SET opted_out_at=now()");
    await expect(t.go()).rejects.toThrow("opted out");
    expect(t.send).not.toHaveBeenCalled();
  });
});
it("needs a street address or PO box", async () => {
  const t = await setup(false, "Fulton, Mississippi");
  await expect(t.go()).rejects.toThrow("mailing address");
  expect(t.send).not.toHaveBeenCalled();
});
it("adds the opt-out line and address, and refuses header injection", () => {
  const text = outreachBody("Hi", ADDRESS);
  expect(text).toContain("no thanks");
  expect(text).toContain(ADDRESS);
  const raw = atob(
    rawOutreachEmail({ to: "a@example.org", subject: "Hi", text })
      .replace(/-/g, "+")
      .replace(/_/g, "/"),
  );
  expect(raw).toContain("From: Jessica Smith <jessica@measurewise.org>");
  expect(() =>
    rawOutreachEmail({ to: "a@example.org", subject: "x\nBcc: b@c.org", text }),
  ).toThrow();
});
