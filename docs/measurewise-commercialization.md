# MeasureWise commercialization: ordered delivery

Started 2026-11-30 UTC. Founder reports production verification complete; that is founder-provided evidence, not a new independently observed live test. Baseline: **0 paid customers, $0 revenue, sole founder as of 2026-11-29 America/Chicago**. This is dated manual evidence, not current Stripe reconciliation.

## Authorization and invariants

Existing project only. No publication, posts, outbound sales emails, paid services, customer test records, payment/refund actions, or customer-facing pricing/clinical changes. Preview and published app share the database. All mutation tests use disposable databases. Scoped Sales repair is authorized subject to backup/recovery evidence, schema compatibility and platform confirmations. No advisor-wide repair is authorized.

## Phase status

| Item | Current status | Remaining blocker |
| --- | --- | --- |
| 2 Sales repair | Revised proposal; 19 disposable permission/enforcement tests and real multi-session checks passed | Founder supplied daily snapshot/export evidence; isolated recovery verification or explicit acceptance of untested recovery risk remains missing, fresh final preflight required; no migration submitted |
| 3 Business governance | 14 substantive private drafts and functional founder-only register built and browser-tested | Counsel/founder acceptance and factual corporate records; not executed/adopted |
| 4 LinkedIn safeguards | Built review/edit/reconciliation UI, authenticated RPCs, mocked publishing and tested proposal | Durable attempt/revision schema not applied; saved edits/approvals/publishing fail closed on current shared schema |
| 5 Sales research | Not started | Ordered after items 2 through 4; no retrieval or AI capability promised |
| 6 Chief of Staff persistence | Not started | Essential persistence schema and safe budget/scheduler review |
| 7 Finance | Not started | Authorized read-only Stripe capability and essential ledger schema unverified |

## Backup and recovery gate

There is no tool that reads the daily snapshot inventory. Founder must open **More → Database → Manage → Backups** and provide the newest UTC timestamp. Before migration obtain a current database export through **More → Database → Manage → Settings → Export project data** and confirm it downloaded. Daily snapshots and exports exclude Storage files. Neither arbitrary point-in-time recovery nor per-table restore is available.

**Evidence received 2026-11-30 01:59 UTC:** founder reports newest snapshot **2026-11-29 05:34:43 UTC** and confirms **current full export downloaded**. This is founder-provided inventory/export evidence, not a tool-observed recovery test. No export contents, credentials or customer PII requested. Isolated restoration/recovery remains unverified; do not equate a downloaded export to verified recoverability.

**Founder decision 2026-11-30 22:16 UTC:** current export downloaded again; founder chose to **wait for an isolated restore test** before any live Sales or Marketing repair migration. Untested-recovery risk is NOT accepted. Both pending SQL files stay unapplied until the founder reports a successful separate restore.

A snapshot restore permanently loses later data and reverts schema as well as data; it is not a low-risk undo. Export preserves the current database state, not Storage. A separately owned destination is needed for an isolated restore exercise. No live restore or export script is run here. Snapshot/export evidence is founder-confirmed; a recovery exercise or explicit acceptance of untested recovery risk is **outstanding**. Continue independent source/test/document work; do not clear HQ's applied-safeguard blocker.

## Verification and files

Phase 2 targeted: **2 files, 19 tests passed**, zero failures after correcting the expected suppression refusal. Added tests cover live trial eligibility, private-helper denial, bounded source matches, sent DELETE and cascade refusal, minimized audits, queued repeats and rollback. Existing Sales tests retain concrete assertions; suppression/recipient changes now also assert approval reset. PGlite queued repeats are not multi-session concurrency proof.

Real PostgreSQL concurrency: complete temporary PostgreSQL installation resolved the initial sandbox `dict_snowball` issue. **Three independent concurrent promotion transactions produced one prospect and one link. A held suppression transaction blocked a concurrent approval, which then refused after suppression committed.** Fixed localhost:55439 fixture only; stopped afterward. No shared database access.

Phase 2 files: `AGENTS.md`, `roadmap.md`, `docs/measurewise-commercialization.md`, `docs/sales-repair.pending.sql`, `docs/sales-repair-recovery.md`, `src/lib/sales/salesSecurity.test.ts`, `src/lib/sales/salesRepairPreflight.test.ts`, `tests/sales-concurrency.ts`. **No new migration ID, shared schema/grant/RLS change, customer mutation, model call or publication.** Proposal execution is only in disposable tests. HQ remains blocked; recovery plan is in `docs/sales-repair-recovery.md`.

### Phase 3 delivery

Private `/admin/governance`, linked from HQ and founder navigation. Server gate and both artifact RPCs independently verify founder; document IDs are allowlisted. Fourteen draft files under `docs/business-governance/` cover MSA/Order, founding center, PCA/HCCN, subscription/cancellation/refund, AUP, Terms redline, Privacy, non-PHI DPA, security, incident/accidental PHI, backup/continuity, vendors, AI risks and corporate/IP/employer/insurance/banking. Owners, evidence, draft status and review date are displayed. No entity, refund rule, SLA, signature, backup verification or certification is fabricated. Public legal/pricing pages unchanged.

Raw document URLs were initially accessible through Vite dev file serving; verified and corrected with a narrow private-file boundary in `vite.config.ts`. Raw, encoded and server-source URLs now return 404. Private content imports stay server-only; authenticated RPC is the only intended app access. No static public copy added. This is preview verification, not a newly deployed security change.

**26 targeted tests in 4 files passed** (governance and existing Workforce). **11 browser checks passed, no runtime errors**, including actual private draft readback in isolated founder harness, 390px/keyboard, actual signed-out route/RPC denial and raw-file denial. Genuine live founder session was not used; founder's production confirmation is separate evidence. New source formatting lint was initially 99 errors, all formatting-only; scoped cleanup/results recorded after rerun. Preview automatic compilation reports build OK.

Final Phase 3 scoped lint: **0 errors, 0 warnings** after formatting corrections.

Phase 3 files: fourteen `docs/business-governance/*.md`; `src/lib/governance/{governanceModel.ts,governance.server.ts,governance.functions.ts,governanceEndpoints.test.ts,privateDocumentPath.ts,privateDocumentPath.test.ts}`; `src/components/admin/GovernanceRegister.tsx`; `src/routes/admin/governance.tsx`; `src/components/admin/WorkforceHQ.tsx`; `src/components/AdminSidebar.tsx`; `src/lib/workforce/{workforceModel.ts,workforce.test.ts}`; `tests/sales-harness/{governanceFunctions.ts,vite.config.ts,main.tsx,server.ts}`; `tests/browser/{governance_flow.py,workforce_flow.py}`; `vite.config.ts`; `AGENTS.md`; `roadmap.md`; this status document. Generated route tree registers the new route automatically.

### Phase 4 delivery and activation limit

The existing `/admin/marketing` now uses independently authenticated founder-only read/review/publish/manual/reconcile RPCs, not privileged browser writes. Editing hook/body/link/hashtags resets approval to a new revision; text over 3000 characters is rejected without truncation. Confirmation binds to the selected revision. Publication claim creates a durable attempt before contacting LinkedIn, separate from posted. Only an actual provider receipt ID establishes verified publication; URL is retained only if actually returned. Manual/legacy records never become verified publications. Unknown POST results, missing receipt and failed completion remain locked for reconciliation; no automatic replay. Founder-confirmed absence produces a new draft revision needing approval, and an existing post is recorded as manual, not API-verified.

`docs/marketing-repair.pending.sql` is a **separate unapplied proposal**, not part of the scoped Sales migration. It needs compatible backup/recovery preflight and reviewed application. Existing rows are not silently backfilled as verified; default legacy_unverified preserves that distinction. Until applied, actual preview supports founder reads/Copy and existing drafting, while saved edits, approval and publishing are explicitly blocked before any provider request. Weekly drafting remains on its existing schedule and helper; no schedule change. Generation saves through admin only after founder authorization so revoking direct browser writes will not break the existing workflow. No model run was invoked here.

Performance metrics: explicitly unavailable with provenance because analytics permission/API has not been verified, not fake zero. **31 targeted tests in 3 files passed**, including 22 independent anonymous/tenant/support/error/confirmation boundaries, disposable SQL revision/attempt/manual/reconciliation/direct-write rules and mocked provider errors/receipts/no-retry. **13 browser checks passed, zero runtime errors, zero real posts**: editing, approval reset, canceled confirmation, ambiguous lock, absence review, manual provenance, length rejection, 390px and actual signed-out route/5 RPC denial. This does not establish a live founder/provider end-to-end post.

Phase 4 files: `docs/marketing-repair.pending.sql`; `src/lib/marketing/{linkedinAgent.functions.ts,linkedinPublish.server.ts,linkedinPostModel.ts,marketingOperations.server.ts,linkedinPublish.test.ts,marketingRepair.test.ts,marketingEndpoints.test.ts}`; `src/components/admin/LinkedInPostReview.tsx`; `src/pages/admin/AdminMarketing.tsx`; `src/routes/admin/marketing.tsx`; `tests/sales-harness/{MarketingFixture.tsx,main.tsx}`; `tests/browser/marketing_review.py`; `AGENTS.md`; this document and roadmap. No shared migration ID, new RLS/grant changes applied, or publication.

## Remaining ordered work

Items **5, 6 and 7 are not delivered in this bounded pass**, not falsely marked complete. Item 5 needs a verified public-source retrieval/intake path integrated with existing research/prospect review and safe promotion activation. Item 6 needs essential founder-only persistence for assignments/run/decision history and America/Chicago dates; routines stay disabled until idempotency and enforceable budget are reviewed. Item 7 needs actual authorized read-only Stripe reconciliation and an essential business-only audited expense ledger; provider capability, receipts and recognized-revenue accounting are unverified. No new integrations, schedules, ledgers, fake research, payments or customer records were created. Continue these after the prioritized Sales/governance/LinkedIn phases and recovery gate, rather than adding untested broad schema changes now.

## Final verification for this bounded pass

- **Full regression: 28 files, 204 tests passed, 0 failures**, 38.48 seconds. No assertions skipped/disabled. Expected mocked error logs are failure-path test evidence, not live emails/provider calls.
- **Browser: 48 checks passed total**: governance 11, LinkedIn mocked review 13, existing Workforce/public/protected regression 24. No browser runtime errors. Desktop/mobile screenshots inspected. Existing public Terms/Privacy/Pricing load unchanged; authenticated mutation checks use isolated fixtures only.
- **Real multi-session PostgreSQL:** concurrent source repeats and suppression/approval ordering passed on disposable fixed localhost port; database shut down afterward. PGlite schema/promotion/sent-delete tests are separately reported above.
- **Scoped lint: 0 errors, 0 warnings** for new governance and revised LinkedIn app files after correcting formatting. An earlier same-batch lint read stale pre-format files; rerun on final files passed. Whole-project lint backlog from the earlier Sales audit is not claimed fixed and was not swept.
- **Preview build/typecheck signal: build OK**, latest inspected entry 2026-11-30 02:00:05 UTC. No manual app build/typecheck, per platform compilation rules; no new release deployed/published.
- Subsequent recovery-blocker copy test: **3 Workforce tests passed**, and preview build OK at **2026-11-30 02:01:55 UTC**. Fresh read-only shared check confirms **no Sales audit table, promotion RPC or serialization helper installed and 0 approved/sent Sales drafts**; relevant source/trial columns match the reviewed proposal. These compatibility observations do not satisfy the outstanding recovery decision or become applied postchecks.
- **Live changes:** none. No migration submitted, no migration ID, no shared RLS/grant/advisor fix, source/customer write, test user, payment/refund, model run, email or LinkedIn post. Migration proposals are outside the journal. No final live postchecks can be claimed for unapplied SQL.
- **Unverified:** isolated recovery test, fresh application-time drift, actual new live founder flow, real LinkedIn publish/receipt and metrics access, Stripe reconciliation/receipts, items 5 through 7, counsel adoption and official corporate records. Founder-reported prior production verification is preserved without overstating this new preview's evidence.

### Commit record

`f70f230`: revised/tested Sales proposal and recovery gate. `667bf81`: substantive private governance drafts/register and fixed-localhost concurrency evidence. Platform `54f02a7` saved part of the in-progress LinkedIn phase; final scoped LinkedIn commit follows. No commits publish the app. Exact changed files by phase are enumerated above; no public legal, pricing or clinical source was edited.

Final scoped commit: "Harden LinkedIn review and reconcile unknown publication attempts". Shared Sales application remains held for the open recovery-test/risk decision. No platform migration confirmation was bypassed or even invoked. This is a partial ordered delivery: item 3 ready for private review, items 2/4 built and tested but not activated on shared schema, items 5/6/7 pending.