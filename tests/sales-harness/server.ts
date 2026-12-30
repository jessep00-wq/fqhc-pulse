import { salesDb, asRole, FOUNDER } from "../salesDbFixture";
import { sqlClient, execute, type QuerySpec } from "./sqlClient";
import { mutationSchema } from "../../src/lib/sales/salesValidation";
import {
  assertFounder,
  writeSales,
  exportOutreach,
} from "../../src/lib/sales/salesOperations.server";
import { loadAccounts, loadInbound } from "../../src/lib/sales/sales.server";
import {
  outreachStatus,
  sendOutreach,
} from "../../src/lib/sales/outreachSend.server";
import { z } from "zod";
import { loadWorkforce } from "../../src/lib/workforce/workforce.server";
import { readFileSync } from "node:fs";
import { GOVERNANCE_IDS } from "../../src/lib/governance/governanceModel";

const db = await salesDb();
const client = sqlClient(db);
await db.exec(
  "CREATE TABLE public.marketing_posts(id uuid primary key default gen_random_uuid(),channel text,status text); GRANT SELECT ON public.marketing_posts TO authenticated;",
);
await db.exec(`INSERT INTO contact_submissions(email,name,organization_name) VALUES('fixture@example.org','Fixture Director','Isolated Clinic');
INSERT INTO readiness_submissions(email,first_name,health_center,state,score,tier) VALUES('FIXTURE@example.org','Fixture','Isolated Clinic','GA',7,'Some gaps');
INSERT INTO sales_prospects(name,state,site_count,is_fqhc,next_action_due,next_action,source_url,stage,updated_at) VALUES('Stale Clinic','GA',3,true,CURRENT_DATE-2,'Review public source','https://data.hrsa.gov/','researched',now()-interval '20 days');
INSERT INTO organizations(id,name,created_at) VALUES('33333333-3333-3333-3333-333333333333','Isolated Onboarding Clinic',now()-interval '4 days');
INSERT INTO subscriptions(organization_id,plan,status,environment,stripe_subscription_id,stripe_price_id,current_period_end,updated_at) VALUES('33333333-3333-3333-3333-333333333333','solo','active','live','sub_fixture','unknown_fixture',now()+interval '10 days',now());`);
await asRole(db, "authenticated", FOUNDER);
let failRead = false;
// No provider exists here: the fixture mailbox only records what would be sent.
let mailbox = false;
let outcome: "sent" | "refused" | "unknown" = "sent";
let sends = 0;
const mailer = {
  ready: async () => mailbox,
  send: async () => {
    sends++;
    return outcome;
  },
};
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 8092,
  async fetch(req) {
    const headers = {
      "Access-Control-Allow-Origin": "http://localhost:8091",
      "Access-Control-Allow-Headers": "content-type,x-fixture-role",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
      "Content-Type": "application/json",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers });
    const role = req.headers.get("x-fixture-role");
    if (role !== "founder")
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers,
      });
    try {
      await assertFounder(client, FOUNDER);
      const path = new URL(req.url).pathname;
      const body = (await req.json()) as Record<string, unknown>;
      let result: unknown;
      if (path === "/read") {
        if (!String(body.table).startsWith("sales_"))
          throw new Error("Test read table forbidden");
        if (failRead) throw new Error("Isolated read failure");
        result = await execute(db, body as QuerySpec);
      } else if (path === "/workforce") {
        if (failRead) throw new Error("Isolated read failure");
        result = await loadWorkforce(client, client);
      } else if (path === "/governance-register") {
        result = GOVERNANCE_IDS.map((id) => ({ id, title: id, status: "Draft, review required", owner: "Jessica Smith; counsel review required", source: `docs/business-governance/${id}.md`, reviewedAt: "2026-11-30", evidence: "Isolated test uses the actual checked-in draft; adoption unverified" }));
      } else if (path === "/governance-document") {
        const id = z.enum(GOVERNANCE_IDS).parse(body["id"]);
        result = { id, title: id, text: readFileSync(`docs/business-governance/${id}.md`, "utf8"), reviewedAt: "2026-11-30" };
      } else if (path === "/workforce-access") result = { allowed: true };
      else if (path === "/inbound") result = await loadInbound(client);
      else if (path === "/accounts") result = await loadAccounts(client);
      else if (path === "/mutate")
        result = await writeSales(
          client,
          client,
          FOUNDER,
          mutationSchema.parse(body),
        );
      else if (path === "/approved")
        result = await exportOutreach(
          client,
          client,
          z.array(z.string().uuid()).parse(body["ids"]),
        );
      else if (path === "/outreach-status")
        result = await outreachStatus(client, mailer);
      else if (path === "/send")
        result = await sendOutreach(client, client, FOUNDER, body as never, mailer);
      else if (path === "/fixture-mailbox") {
        mailbox = body["on"] === true;
        outcome = (body["outcome"] as typeof outcome) ?? "sent";
        result = { sends };
      } else if (path === "/promote") {
        const { data, error } = await client.rpc(
          "sales_promote_inbound" as never,
          { p_source: body.source, p_source_id: body.sourceId } as never,
        );
        if (error) throw new Error(error.message);
        result = { id: data };
      } else if (path === "/fail-read") {
        failRead = body.on === true;
        result = { ok: true };
      } else throw new Error("Unknown isolated API operation");
      return new Response(JSON.stringify(result), { headers });
    } catch (e) {
      return new Response(
        JSON.stringify({ error: e instanceof Error ? e.message : String(e) }),
        { status: 400, headers },
      );
    }
  },
});
console.log("Isolated Sales fixture API ready on", server.port);
process.on("SIGTERM", async () => {
  server.stop();
  await db.close();
  process.exit(0);
});
