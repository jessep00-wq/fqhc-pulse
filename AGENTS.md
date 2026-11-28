# Project rules

- Serve the free PDSA template as a pre-rendered US-Letter PDF through a Lovable Assets pointer so visitors can download and print it without an account or contact request.
- Carry homepage measure selections through the walkthrough route's validated search parameter so each teaser opens the corresponding example.
- Keep public pages free of automatic lead-capture popups so visitors can read and download the template without interruption.
- Use complete CSS color tokens directly in the shared SVG logo because the theme tokens already include their color function.
- Send Cloud Auth emails from the app server route `src/routes/lovable/email/auth/webhook.ts` directly through the Resend connector gateway (templates in `src/lib/email-templates/`), never via the platform queue, because the managed email hook only calls that route on this stack; `supabase/functions/auth-email-hook` is no longer invoked.
- Judge every UDS measure through `getMeasureStatus` in `src/lib/measureStatus.ts` (org goal from `measure_goals`, else the benchmark in `src/data/udsMeasures.ts`) so the dashboard, board report and settings never disagree.
- Trial follow-up emails (Day 3/7/10/13) are sent by the daily cron-called route `src/routes/api/public/trial-nurture.ts` (cron-secret auth, Resend gateway, dedupe via `email_send_log` template `trial-nurture-dayN`), because new Supabase edge functions are not allowed on this stack.
- Keep Barriers tab rules (status groups, sort, "Start here", suggestions, suggested owner) in `src/lib/barriers/barrierModel.ts` as pure functions, so the page, decision flow and tests share one definition.
- Keep marketing-agent drafts in `marketing_posts` (founder_admin-only RLS) and generate them through `src/lib/marketing/*.functions.ts` using the shared `callModelJson` helper, so all AI posts are reviewed before anything is published.
- Weekly LinkedIn drafts come from the Monday cron route `src/routes/api/public/weekly-linkedin-drafts.ts` (cron-secret auth, skips if a "Weekly:" batch exists in 6 days) reusing `linkedinAgent.server.ts`, so the button and the job share one prompt.
- Add every new public base table with `organization_id` to both `admin_delete_organization` and `admin_org_delete_coverage` in the same migration; run `src/lib/adminDeleteCoverage.test.ts` with `SUPABASE_DB_URL` before delivery, because deletion must fail closed on incomplete coverage without reintroducing dynamic SQL.
- Test destructive organization deletion using the installed function bodies in disposable PGlite databases, with read-only live coverage/grant checks, because automated verification must never delete customer records or trigger signup webhooks.
- Keep the Sales Command Center (`/admin/sales`) founder-only in `sales_*` tables with no `organization_id` column (links use `linked_organization_id`), and its rules in `src/lib/sales/salesModel.ts` with database guards in migration 0009, because CRM data must stay apart from tenant clinical records and outreach must never auto-send.
- Revenue in the Sales Command Center counts only live, non-test subscriptions with a Stripe ID, one per organization; pipeline estimates are never mixed into MRR/ARR.
- Sales UI writes use validated founder-authorized server functions and caller-scoped RLS clients; approved exports recheck suppression and edits require a stored revision, preventing stale approval and client-side bypasses.
- Actual Sales revenue requires verified recurring amounts, currency, discounts and intervals; missing billing metadata is unavailable, never replaced by editable planning prices.
- Sales browser checks run in the separate `tests/sales-harness` workspace with disposable PGlite data and test-only aliases; fixture auth and APIs must never enter the application router or production bundle.
- Unapproved Sales SQL stays in `docs/sales-repair.pending.sql`, outside the migration journal, so isolated tests cannot apply it to the shared backend.
