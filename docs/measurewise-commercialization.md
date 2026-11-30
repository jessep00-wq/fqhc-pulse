# MeasureWise commercialization: ordered delivery

Started 2026-11-30 UTC. Founder reports production verification complete; that is founder-provided evidence, not a new independently observed live test. Baseline: **0 paid customers, $0 revenue, sole founder as of 2026-11-29 America/Chicago**. This is dated manual evidence, not current Stripe reconciliation.

## Authorization and invariants

Existing project only. No publication, posts, outbound sales emails, paid services, customer test records, payment/refund actions, or customer-facing pricing/clinical changes. Preview and published app share the database. All mutation tests use disposable databases. Scoped Sales repair is authorized subject to backup/recovery evidence, schema compatibility and platform confirmations. No advisor-wide repair is authorized.

## Phase status

| Item | Current status | Remaining blocker |
| --- | --- | --- |
| 2 Sales repair | Revised proposal; 19 disposable permission/enforcement tests passed | Latest daily backup UTC timestamp, current downloaded export and recovery evidence not provided; no migration submitted |
| 3 Business governance | 14 substantive private drafts and functional founder-only register built and browser-tested | Counsel/founder acceptance and factual corporate records; not executed/adopted |
| 4 LinkedIn safeguards | Existing code inspected: early posted claim, text truncation and ambiguous repost risk confirmed | Durable attempt/revision schema requires safe migration preflight |
| 5 Sales research | Not started | Ordered after items 2 through 4; no retrieval or AI capability promised |
| 6 Chief of Staff persistence | Not started | Essential persistence schema and safe budget/scheduler review |
| 7 Finance | Not started | Authorized read-only Stripe capability and essential ledger schema unverified |

## Backup and recovery gate

There is no tool that reads the daily snapshot inventory. Founder must open **More → Database → Manage → Backups** and provide the newest UTC timestamp. Before migration obtain a current database export through **More → Database → Manage → Settings → Export project data** and confirm it downloaded. Daily snapshots and exports exclude Storage files. Neither arbitrary point-in-time recovery nor per-table restore is available.

A snapshot restore permanently loses later data and reverts schema as well as data; it is not a low-risk undo. Export preserves the current database state, not Storage. A separately owned destination is needed for an isolated restore exercise. No live restore or export script is run here. Backup evidence and a recovery exercise are currently **unverified**. Continue independent source/test/document work; do not clear HQ's applied-safeguard blocker.

## Verification and files

Phase 2 targeted: **2 files, 19 tests passed**, zero failures after correcting the expected suppression refusal. Added tests cover live trial eligibility, private-helper denial, bounded source matches, sent DELETE and cascade refusal, minimized audits, queued repeats and rollback. Existing Sales tests retain concrete assertions; suppression/recipient changes now also assert approval reset. PGlite queued repeats are not multi-session concurrency proof.

Real PostgreSQL concurrency: complete temporary PostgreSQL installation resolved the initial sandbox `dict_snowball` issue. **Three independent concurrent promotion transactions produced one prospect and one link. A held suppression transaction blocked a concurrent approval, which then refused after suppression committed.** Fixed localhost:55439 fixture only; stopped afterward. No shared database access.

Phase 2 files: `AGENTS.md`, `roadmap.md`, `docs/measurewise-commercialization.md`, `docs/sales-repair.pending.sql`, `docs/sales-repair-recovery.md`, `src/lib/sales/salesSecurity.test.ts`, `src/lib/sales/salesRepairPreflight.test.ts`, `tests/sales-concurrency.ts`. **No new migration ID, shared schema/grant/RLS change, customer mutation, model call or publication.** Proposal execution is only in disposable tests. HQ remains blocked; recovery plan is in `docs/sales-repair-recovery.md`.

### Phase 3 delivery

Private `/admin/governance`, linked from HQ and founder navigation. Server gate and both artifact RPCs independently verify founder; document IDs are allowlisted. Fourteen draft files under `docs/business-governance/` cover MSA/Order, founding center, PCA/HCCN, subscription/cancellation/refund, AUP, Terms redline, Privacy, non-PHI DPA, security, incident/accidental PHI, backup/continuity, vendors, AI risks and corporate/IP/employer/insurance/banking. Owners, evidence, draft status and review date are displayed. No entity, refund rule, SLA, signature, backup verification or certification is fabricated. Public legal/pricing pages unchanged.

Raw document URLs were initially accessible through Vite dev file serving; verified and corrected with a narrow private-file boundary in `vite.config.ts`. Raw, encoded and server-source URLs now return 404. Private content imports stay server-only; authenticated RPC is the only intended app access. No static public copy added. This is preview verification, not a newly deployed security change.

**26 targeted tests in 4 files passed** (governance and existing Workforce). **11 browser checks passed, no runtime errors**, including actual private draft readback in isolated founder harness, 390px/keyboard, actual signed-out route/RPC denial and raw-file denial. Genuine live founder session was not used; founder's production confirmation is separate evidence. New source formatting lint was initially 99 errors, all formatting-only; scoped cleanup/results recorded after rerun. Preview automatic compilation reports build OK.

Phase 3 files: fourteen `docs/business-governance/*.md`; `src/lib/governance/{governanceModel.ts,governance.server.ts,governance.functions.ts,governanceEndpoints.test.ts,privateDocumentPath.ts,privateDocumentPath.test.ts}`; `src/components/admin/GovernanceRegister.tsx`; `src/routes/admin/governance.tsx`; `src/components/admin/WorkforceHQ.tsx`; `src/components/AdminSidebar.tsx`; `src/lib/workforce/{workforceModel.ts,workforce.test.ts}`; `tests/sales-harness/{governanceFunctions.ts,vite.config.ts,main.tsx,server.ts}`; `tests/browser/{governance_flow.py,workforce_flow.py}`; `vite.config.ts`; `AGENTS.md`; `roadmap.md`; this status document. Generated route tree registers the new route automatically.