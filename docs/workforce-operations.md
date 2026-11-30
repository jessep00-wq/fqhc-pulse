# MeasureWise Workforce HQ: Phase 1 operations

Reviewed November 30, 2026. Private founder operations document, not a public policy, legal opinion, certification or claim of live health.

## Commercialization update, 2026-11-30

Founder reports production verification complete and authorizes scoped Sales repair subject to backup/recovery/platform safeguards. Historical Phase 1 results below are retained as dated evidence. Founder supplied 2026-11-29 05:34:43 UTC snapshot and downloaded current export; repair remains unapplied pending recovery-test/risk decision and fresh application-time preflight. HQ now links to the founder-only private governance register at `/admin/governance`; substantive counsel-review drafts are under `docs/business-governance/`. Current manual baseline is zero paid customers, $0 revenue, sole founder as of November 29 America/Chicago. Exact current phase status: `docs/measurewise-commercialization.md`. No new release was published.

## Actual behavior and boundaries

- New route: `/admin/workforce`, inside the existing Admin shell, with founder-only navigation, a server-verified founder gate and noindex/nofollow metadata. SSR is disabled for this session-dependent route. Each evidence RPC independently checks authenticated founder status before privileged reads. Tenant, support and signed-out callers cannot read the snapshot.
- Initial opening performs one read. **Run evidence refresh** repeats the read on demand. There is no scheduled run, background timer, focus/reconnect refresh, new integration, record mutation, draft generation, approval, promotion, publication, email or billing action.
- Refresh reuses `loadInbound` and `loadAccounts`, the existing server-only implementations behind authorized Sales read RPCs. It does not call another RPC from a server handler. New minimal Sales/Marketing reads use caller-scoped RLS; privileged cross-source readers are loaded only after founder verification.
- Only numeric aggregate business facts, evidence labels, timestamps and sanitized failure text reach Workforce HQ. Names, addresses, messages, research notes, organization names, patient data, credentials and raw provider errors are not included. Personal source fields used for existing inbound deduplication remain server-side.
- Existing Sales and Marketing pages remain the systems of record. Workforce links to their queues, onboarding and billing without copying a CRM or altering any existing workflow. Opening those pages does not authorize their actions. Sales promotion remains subject to pending database approval; Workforce never invokes it or records a send.
- Each dynamic source has a completed-read or failed-attempt UTC timestamp. Failed sources are **unavailable**, never zero. A failed whole refresh hides the previous snapshot rather than presenting it as a new result. The refresh does not revalidate static documents, run tests, scan security, contact Stripe, or certify current live health.
- Direct Phase 1 Sales and Marketing reads page in batches of 500 and fail at 10,000 records. Existing Sales readers retain their existing bounded pagination. Suppression failures disable Sales priorities. Global email and domain opt-outs are normalized server-side; blocked prospects and linked tasks/drafts are excluded. All date-only priority comparisons use explicitly labeled UTC dates, which can differ from the founder's local Sales Today date around midnight.
- **No model integration.** The existing `callModelJson` helper has no output-token limit or per-run cost budget. Phase 1 uses deterministic summaries with no AI prompts or model charges rather than changing shared AI behavior. Later AI activation requires an explicit opt-in, bounded output/cost, strict aggregate-only input/output validation, rate control compatible with the no-write requirement, and founder approval. No new API keys were requested.

## Six responsibilities

| Role | Evidence and responsibility | Next action |
| --- | --- | --- |
| Chief of Staff | Source failures, pending SQL, legal conflict, overdue tasks/actions, draft reviews, inbound groups and overdue onboarding | Resolve blockers and open existing workflows. It cannot execute actions. |
| Sales | Real pipeline/tasks/drafts, existing inbound groups and source links; global and Sales suppression | Review Today, original sources or outreach. No sending or promotion through HQ. |
| Marketing | Counts from the existing LinkedIn draft/ready queue | Open existing review queue; no generation, sending or posting in HQ. |
| Product/Security | Checked-in Sales audit dated November 28, 2026, pending SQL and reviewed Terms source | Treat 142 passing tests as historical audit evidence, not current live health; obtain legal and database review. |
| Customer Success | Existing real recent-workspace onboarding reader and elapsed-day milestone rules (days 1/2/3/5/7/10/14), excluding test/demo/archived workspaces | Review missing activity/check-ins on the existing onboarding page. No customer details in AI prompts; no prompts at all in Phase 1. |
| Finance | Existing subscription reader and revenue math; excludes test/trial/canceled and deduplicates subscriptions/organizations | Missing verified amount, currency, discounts or interval means unavailable. Planning prices never replace charges. Founder baseline: **zero paying customers, zero revenue, manually confirmed November 30, 2026**, not a current billing claim. |

## Permission and approval matrix

| Operation | Founder | Tenant/support/anonymous | Phase 1 effect / approval |
| --- | --- | --- | --- |
| Open HQ and refresh evidence | Server-verified only | Denied | Read-only; no DB writes |
| Follow links to existing admin tools | Existing permissions still apply | No HQ access | Separate existing workflow authorization |
| Approve/edit/reject drafts | Not exposed by HQ | Denied in HQ | Existing review tools only; Workforce does not grant approval |
| Promote inbound sources | Not exposed | Denied | Pending SQL needs separate shared DB approval |
| Send or publish | Not exposed | Denied | Always outside HQ; no outbound sends authorized |
| Model generation | Disabled | Disabled | Separate opt-in and cost/privacy controls required |
| Shared migration or SQL repair | Not performed | Not applicable | Separate explicit approval required |
| Public policy changes | Not performed | Not applicable | Founder approval and qualified legal review required |
| Billing changes, purchase/refund, integrations or schedules | Not performed | Not applicable | Separate approval required |
| Publish/deploy | Not performed | Not applicable | This authorization covers build/preview only |

## Draft procurement readiness register

All findings below are from checked-in source review on November 30, 2026 unless another date is given. “Unknown” means not verified, not absent. Suggested ownership is a responsibility assignment, not a claim that staff or counsel are retained.

| Area / source | Finding and current evidence | Required next step / proposed owner |
| --- | --- | --- |
| Terms `/terms`, `src/pages/TermsOfService.tsx`, policy dated March 31, 2026 | Section 3 says no PHI and no BAA. Section 5 allows individually identifiable health information “without a separate agreement”, implying an exception incompatible with the no-PHI boundary. Legal identity and governing-law/service-contract completeness are not established by this source. | Founder plus qualified counsel: reconcile section 5; review contracting entity, acceptable use, subscriptions/refunds, liability, governing law and procurement terms. Do not amend public copy without approval. |
| Privacy `/privacy`, `src/pages/PrivacyPolicy.tsx`, dated March 31, 2026 | Describes account, QI and usage data, no PHI, retention and deletion through organization administrators. No current operational evidence of retention enforcement or complete vendor/disclosure coverage was collected. | Counsel/privacy reviewer: reconcile actual processing, analytics, retention/deletion, notices, rights and contacts. |
| Security `/security`, `src/pages/Security.tsx`, `src/lib/siteContent.ts` | Public source claims encryption, tenant isolation, daily backups/7-day recovery and incident acknowledgement within one business day; MeasureWise itself is not SOC 2 certified and no BAA is offered. These are source claims, not fresh operational verification. | Founder/security owner: collect vendor attestations and configuration evidence, validate claims before procurement responses. |
| Incident response | Public reporting address/acknowledgement promise exists. A tested incident runbook, escalation roster, notification process and exercise evidence were not supplied or verified. | Draft and exercise a no-PHI incident plan; obtain legal breach-notice review and accountable contacts. |
| Backups and recovery | Public source claims daily backups and 7-day point-in-time recovery. Actual enabled plan, retention, restore results, recovery objectives and access controls are unverified. | Obtain read-only configuration evidence; perform a separately approved isolated restore exercise and record results. No customer restore here. |
| Stripe metadata | November 28 Sales audit found no verified recurring amount/currency/discount/interval data in subscription rows and no accessible external live configuration. This phase did not contact Stripe. | Founder/billing owner: verify actual live metadata read-only under separate access; never infer monthly or use planning prices for revenue. |
| Sales database safeguards | `docs/sales-repair.pending.sql` proposes hardened outreach guard, append-only audit, validation and atomic source-linked promotion. November 28 audit says NOT APPLIED; no fresh live-state verification in this phase. | Review and separately authorize shared DB repair; confirm post-application enforcement before promotion activation. |
| Access and tenant separation | Checked-in audit describes founder-authorized Sales RPCs and founder RLS. HQ adds its own founder checks. Disposable role tests are not proof of live sessions or deployed enforcement. | Obtain a genuine authorized founder/tenant session for read-only verification; no impersonation or production test users. |
| Corporate records / legal identity | Incorporation, entity name, jurisdiction, tax records, insurance, authorized signer and procurement registrations are unknown. | Founder supplies official records; counsel confirms contracting identity. Never invent entity names or registrations. |
| AI governance | Existing AI helper and Marketing agent sources inspected. HQ has no model integration; no personal data leaves its read boundary. Existing assistant/marketing prompts and vendor data terms were not comprehensively audited here. | Inventory existing AI uses and retention/training terms, validate no-PHI boundary, establish review and bounded-cost controls before Workforce AI activation. |
| Vendor inventory | Checked-in boundaries identify Lovable Cloud (database/auth/hosting), hosting Worker runtime, Stripe (payments), Resend (email), Lovable AI Gateway (existing AI), PostHog (analytics) and Google Ads tag. Google OAuth and LinkedIn manual content workflow exist; current accounts, contracts, regions, subprocessors and permissions are unverified. No new vendors added. | Founder/privacy/security owners maintain contractual inventory, data categories, locations, deletion/retention and security evidence. Do not imply every vendor receives every data category; LinkedIn is a manual publishing destination. |
| Operational continuity | Trial nurture, Marketing weekly drafts, auth emails and billing handlers already exist. This phase did not invoke them or verify delivery. | Keep existing owners/runbooks and separately authorized read-only monitoring; no new schedule or send in this phase. |

## Activation gaps and verification scope

- Shared Sales SQL still requires separate approval; direct Data API/database hardening is not completed by HQ authorization.
- Genuine founder/tenant sessions and published Worker behavior require later verification. Isolated fixtures are labeled tests, never production users.
- Stripe metadata, backups, incidents, corporate records and legal reviews are unverified. No current live health certification is presented.
- This feature is preview-only until separately published. No migration created or applied to the shared backend; no records, public policies, prices, billing, tenant workflows or emails changed.
- Verification results and exact changed files are recorded below after tests finish. Historical audit evidence in the UI remains explicitly dated rather than being replaced by an unverified live claim.

## Verification on November 30, 2026

- Full suite: **22 files, 155 tests passed, zero failures**, including 13 new Workforce tests. Existing Sales, clinical measure/AI rules, tenant context, authentication, store, SEO, trial nurture and deletion safeguards passed. Failure-path console messages are expected test evidence, not unreported test failures. The deletion coverage test uses read-only live inspection and disposable deletion fixtures; no customer deletion or shared writes occurred.
- Targeted Workforce tests cover server-confirmed founder acceptance, anonymous/tenant/support denial, role lookup error denial, empty versus failed reads, normalized suppression, personal-field removal, actual timestamp, no calls to write methods, unchanged draft/stage records and unknown revenue beside the dated zero baseline.
- Browser: **24 checks passed**, zero runtime errors. The separate local harness exercised all six roles, refresh timestamp readback, existing workflow destinations, unavailable Stripe amount/interval, historical baseline, pending SQL blocker, failed-refresh stale-count removal, retry recovery, 390px layout and keyboard refresh, and tenant denial. Screenshots were inspected. Fixtures are in-memory PGlite, never shared data.
- Existing preview reads: `/`, `/pricing`, `/contact`, `/terms`, `/privacy`, `/security`, `/readiness`, `/resources/hrsa-qi-qa-requirements-fqhc` returned content. Signed-out `/admin/workforce`, `/admin/sales`, `/admin/marketing`, `/admin/billing`, `/dashboard/pdsa-lab` redirected to `/auth`. Both actual new preview RPCs denied signed-out invocation.
- Scoped lint: **zero errors/warnings** on new Workforce TS/TSX and changed test-harness files. Full-project lint was not rerun or repaired; the existing audit's unrelated backlog remains outside scope. Existing sidebar receives only one navigation entry, not a reformat.
- Automatic preview build/typecheck: **build OK**. No separate manual app build was run because the platform owns compilation. This does not verify published runtime behavior.
- Genuine founder authentication was attempted but unavailable: no matching app account for the requesting session. No alternate account, impersonation or production test user was used. Live signed-in founder/tenant evidence reads, live Stripe configuration, auth-provider configuration, email sends, billing actions, legal review and backup restore remain **unverified**.
- No new migrations. The existing pending SQL remains untouched and unapproved. Existing full-suite Sales tests apply it only to disposable local fixtures; Workforce-specific fixtures use the existing schema without that proposal. No deployment/publication, scheduled jobs, model calls, emails, new integrations, shared migrations or shared record mutations occurred.

## Exact changed files

- `AGENTS.md`: Workforce structural permission/read-only rule.
- `roadmap.md`: Phase 1 task checklist only; unrelated entries left unchanged.
- `src/components/AdminSidebar.tsx`: founder-only Workforce link.
- `src/routes/admin/workforce.tsx`: new session-dependent founder-gated route and private metadata.
- `src/routeTree.gen.ts`: automatically regenerated route registration, never hand-edited.
- `src/components/admin/WorkforceHQ.tsx`: usable read-only role/evidence UI and existing-workflow links.
- `src/lib/workforce/workforceModel.ts`: pure priorities, aggregate contracts and explicitly dated baseline/evidence.
- `src/lib/workforce/workforce.server.ts`: bounded, aggregate-only evidence reads using existing Sales readers.
- `src/lib/workforce/workforce.functions.ts`: independently authorized gate and read RPC.
- `src/lib/workforce/workforce.test.ts`: disposable evidence/read-only tests.
- `src/lib/workforce/workforceEndpoints.test.ts`: endpoint authorization tests.
- `tests/sales-harness/main.tsx`, `tests/sales-harness/server.ts`, `tests/sales-harness/vite.config.ts`, `tests/sales-harness/workforceFunctions.ts`: isolated Workforce test surface, no production auth aliases.
- `tests/browser/workforce_flow.py`: reproducible browser checks, screenshots/results in `/tmp/browser/workforce` only.
- `docs/workforce-operations.md`: responsibilities, permission matrix, procurement register, test evidence and activation gaps.

The founder-confirmed November 30 baseline was also recorded in project memory. No dependencies, existing Sales/Marketing implementation, public policy, pricing or billing files were edited.