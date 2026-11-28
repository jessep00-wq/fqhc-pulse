# Sales Command Center operational audit and repair

## Safety boundary
- No publication or deployment, live migrations, customer-row modifications, billing changes, outbound sends, new integrations, schedules, or production test users.
- Shared live database inspected read-only. Every mutation test used a disposable PGlite database or the isolated localhost:8091/8092 harness. Fixtures close and disappear on shutdown.
- Initial git inventory was clean. A platform-created `Changes` commit saved part of this request during the audit; final scoped changes are committed separately.

## Repairs in app code
- All five Sales RPCs enforce authentication and a server-verified founder role. Sales UI writes now pass a closed table/operation whitelist and validated IDs, bounded text, URLs, dates, numeric values, sourced decision makers and settings. RLS still runs as the caller.
- Approved copying/export rechecks current status, recipient/prospect match and opt-out/suppression; draft writes use stored revisions, invalidate approval on content/recipient/prospect/channel edit, and disallow edits or resets of sent messages.
- CSV exports protect headers and whitespace-prefixed formulas. Imports reject malformed/duplicate headers, unclosed quotes, invalid field counts and oversized batches. Repeated sourced imports are refused without merging original records.
- Inbound and CRM reads paginate beyond the default 1,000-row cap and explicitly fail at safety bounds rather than silently showing partial totals. Source errors, suppression errors and failed activity reads no longer look like empty or zero results.
- Today prioritizes overdue actions/tasks, review queue, inbound, onboarding/renewals, missing next action/date and stale leads. Opt-outs and suppression remove outreach follow-ups. Due dates use the founder browser's local calendar date; onboarding days remain elapsed 24-hour days from workspace creation.
- Revenue excludes sandbox/test/trial/canceled/archived/unknown-test records, deduplicates organizations and Stripe subscriptions, normalizes verified annual/monthly amounts and discounts, and flags missing amount/currency/discount/interval details unavailable. Planning prices never replace actual charges. Cancellation-at-period-end and past renewals are not reminder candidates.
- Weekly conversation/demo progress uses recorded stage transitions, not unrelated updates. Onboarding ignores test/archived/demo workspaces and deleted PDSAs, and check-ins are idempotent upserts.
- Test setup now uses actual TanStack routing, per-test query providers, DOM environments, cleanup and complete isolated auth mocks. No assertions were disabled, skipped or weakened. Mobile forms fit 390px; dialog focus and Escape were exercised.

## Read-only live findings and integration boundaries
- Ten existing sales_* tables have RLS enabled; policies are founder-only for authenticated callers. Stage history is SELECT-only by policy. Live anon SELECT grants exist, but no anon Sales policy grants any rows. Grants alone are not proof of a data leak.
- Existing outreach trigger matches migration 0009. Disposable reproduction confirmed that prospect reassignment can retain approval in the old trigger, suppression added after approval is not rechecked when recording sent, and sent status/metadata are not fully immutable.
- `src/start.ts` retains bearer attachment and CSRF middleware. Generated auth middleware checks claims. UI gate supports admin roles, while Sales adds founder-only access and all RPCs independently verify founder status.
- Existing lead sources remain contact_submissions, readiness_submissions, playbook_leads, store_waitlist_signups and trial workspaces. Source records are never destructively merged.
- Billing/trial nurture/marketing routes and integrations were preserved. The billing webhook stores lookup keys in stripe_price_id, not necessarily actual price IDs. Code recognizes solo/multi/network monthly/annual lookup keys. The live read found no non-null subscription price values, and subscription rows store no actual amount/currency/discount/interval metadata. No external live Stripe amount/discount configuration was accessible or tested.
- Database advisor reported 30 advisory issues (8 anonymous definer-execution, 22 authenticated definer-execution); these are not 30 verified exploits. No unrelated policies/functions were changed.

## Proposed database repair: NOT APPLIED
`docs/sales-repair.pending.sql` is outside Drizzle's journal and was executed only in disposable PGlite tests. It proposes:
- hardened outreach guard, including recipient/prospect matching, immutable sent records, edit invalidation, server-stamped approval metadata and suppression recheck;
- founder-readable, append-only audit events for Sales writes;
- atomic, advisory-lock protected, idempotent source-linked promotion, retaining original sources and refusing conflicting existing links;
- direct-write text/evidence validation and duplicate sourced-record guards.
No migration file/journal entry was created and nothing was applied to preview or production. Safe Add to pipeline currently reports the pending database approval requirement on the actual shared backend instead of performing the old partial multi-write promotion. Separate approval is required to complete live database enforcement and enable promotion.

## Verification evidence
- Baseline reproduction: 18 files, 97 tests; 7 files failed, 12 tests failed, 85 passed (the previous reported 11 failures plus a disposable DB startup timeout). Missing DOM, obsolete react-router-dom imports, split React/test environment and incomplete auth mocks were repaired. Disposable databases are now closed.
- Final full suite: **20 files, 142 tests passed; 0 failures**, about 17 seconds. Includes 58 Sales rule/database/endpoint tests plus existing deletion, clinical-rule, store, auth, SEO and nurture regression tests.
- Automatic harness typecheck/build: latest checked **build OK**. No manual app build/typecheck was run because the platform owns these checks; this is preview compilation evidence, not published Worker/external-service verification.
- Scoped lint: **0 errors, 0 warnings** across all 36 audit TS/TSX files. Full configured lint still fails with **10,250 errors and 37 warnings** across unchanged project code; 10,143 are formatting-fixable. No broad customer-code reformat or rule weakening was performed.
- Browser workflow: all eight Sales tabs exercised against disposable founder fixtures. Promotion reads back in Pipeline; details/stage history/notes/tasks read back; draft review/approve/copy/export/edit/reject/manual sent flows passed; partner, onboarding toggles, unknown revenue, settings, sourced CSV import, suppression and Today task completion passed. **8 workflow groups, 0 runtime errors.**
- Mobile/public: **27 checks**, including eight tabs at 390x844, dialog open/Escape, import error, seven public HTTP-200 pages, five protected signed-out redirects, and signed-out RPC denial on all five actual preview endpoints. **0 runtime errors.**
- Accessibility/error/safety: **7 further checks**, including full-width settled mobile dialog, focus inside dialog, Escape, manual sourced creation, literal XSS payload, dated verified decision maker, opted-out draft control, partner empty state, failed-read/retry recovery and saved checklist. **0 runtime errors.** This is practical keyboard/layout validation, not a complete WCAG certification.
- Public routes read: /, /pricing, /readiness, /contact, /demo, /resources/hrsa-qi-qa-requirements-fqhc, /auth. Protected signed-out routes read: /admin/sales, /admin/marketing, /admin/billing, /dashboard/pdsa-lab, /dashboard/settings.
- Route metadata inspected across 64 TSX routes; 26 have local head definitions. Sales has its own title/description/OG/type/card/noindex. Existing customer-route metadata gaps are inventoried separately, not silently changed during this Sales repair.

## Explicit blockers and unverified scope
1. Genuine founder session unavailable: --self found no matching app account. No production test user or impersonation was attempted. Founder/tenant live signed-in workflows, account-specific data and auth provider settings remain unverified; isolated role fixtures are not production-auth proof.
2. Shared DB repair requires separate approval. Existing direct Data API bypasses remain until the proposal is reviewed/applied; new app-server checks do not substitute for database enforcement. Concurrent direct writes and export/approval suppression races are not claimed fully solved on live.
3. Actual Stripe amount/discount/interval metadata unavailable. Revenue shows unavailable where details cannot be verified; billing itself was not changed.
4. Whole-project lint remains failing outside Sales. No exact failure is hidden: final full lint totals above, with unchanged source formatting/type lint debt. Automated suite passes.
5. Public page loading and signed-out guards were verified, not live email sends, calendar booking, payments, clinical/customer mutations, or authenticated marketing/trial nurture. No messages or billing operations were triggered.
6. Large-scale UI server-side search pagination, full screen-reader audit and deployed Worker behavior were not exhaustively verified; reads are safely paged and bounded, and browser tests cover typical operational fixtures.
7. Not every individual control was exhaustively driven: all tabs and central workflows were checked, but every stage/region/status option, individual CSV exports beyond approved outreach, clear-opt-out, and account-link navigation were not all tested. Manual-import race prevention at database level is proposed, not live-applied. No broad claim of full operational verification is made.

## Changed files
- `AGENTS.md`
- `docs/sales-repair.pending.sql`
- `roadmap.md`
- `src/components/ProtectedRoute.test.tsx`
- `src/components/admin/sales/Accounts.tsx`
- `src/components/admin/sales/Inbound.tsx`
- `src/components/admin/sales/Outreach.tsx`
- `src/components/admin/sales/Pipeline.tsx`
- `src/components/admin/sales/ProspectSheet.tsx`
- `src/components/admin/sales/SalesCommandCenter.tsx`
- `src/components/admin/sales/Setup.tsx`
- `src/components/admin/sales/Today.tsx`
- `src/components/admin/sales/data.ts`
- `src/contexts/AuthContext.test.tsx`
- `src/lib/sales/sales.functions.ts`
- `src/lib/sales/sales.server.ts`
- `src/lib/sales/salesClient.ts`
- `src/lib/sales/salesDb.test.ts`
- `src/lib/sales/salesEndpoints.test.ts`
- `src/lib/sales/salesModel.test.ts`
- `src/lib/sales/salesModel.ts`
- `src/lib/sales/salesOperations.server.ts`
- `src/lib/sales/salesSecurity.test.ts`
- `src/lib/sales/salesValidation.ts`
- `src/pages/Auth.test.tsx`
- `src/routes/admin/sales.tsx`
- `tests/router.tsx`
- `tests/sales-harness/client.ts`
- `tests/sales-harness/functions.ts`
- `tests/sales-harness/index.html`
- `tests/sales-harness/main.tsx`
- `tests/sales-harness/role.ts`
- `tests/sales-harness/server.ts`
- `tests/sales-harness/sonner.tsx`
- `tests/sales-harness/sqlClient.ts`
- `tests/sales-harness/start.ts`
- `tests/sales-harness/vite.config.ts`
- `tests/salesDbFixture.ts`
- `tests/setup.ts`
- `vitest.config.ts`
- `docs/sales-operational-audit.md`
- `docs/sales-route-metadata-inventory.json`
- `tests/browser/sales_flow.py`
- `tests/browser/sales_mobile_public.py`
- `tests/browser/sales_errors_accessibility.py`
- `tests/sales-harness/README.md`
