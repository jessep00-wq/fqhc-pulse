# MeasureWise commercialization: ordered delivery

Started 2026-11-30 UTC. Founder reports production verification complete; that is founder-provided evidence, not a new independently observed live test. Baseline: **0 paid customers, $0 revenue, sole founder as of 2026-11-29 America/Chicago**. This is dated manual evidence, not current Stripe reconciliation.

## Authorization and invariants

Existing project only. No publication, posts, outbound sales emails, paid services, customer test records, payment/refund actions, or customer-facing pricing/clinical changes. Preview and published app share the database. All mutation tests use disposable databases. Scoped Sales repair is authorized subject to backup/recovery evidence, schema compatibility and platform confirmations. No advisor-wide repair is authorized.

## Phase status

| Item | Current status | Remaining blocker |
| --- | --- | --- |
| 2 Sales repair | Revised proposal; 19 disposable permission/enforcement tests passed | Latest daily backup UTC timestamp, current downloaded export and recovery evidence not provided; no migration submitted |
| 3 Business governance | Drafting private substantive documents | Counsel/founder acceptance and factual corporate records |
| 4 LinkedIn safeguards | Existing code inspected: early posted claim, text truncation and ambiguous repost risk confirmed | Durable attempt/revision schema requires safe migration preflight |
| 5 Sales research | Not started | Ordered after items 2 through 4; no retrieval or AI capability promised |
| 6 Chief of Staff persistence | Not started | Essential persistence schema and safe budget/scheduler review |
| 7 Finance | Not started | Authorized read-only Stripe capability and essential ledger schema unverified |

## Backup and recovery gate

There is no tool that reads the daily snapshot inventory. Founder must open **More → Database → Manage → Backups** and provide the newest UTC timestamp. Before migration obtain a current database export through **More → Database → Manage → Settings → Export project data** and confirm it downloaded. Daily snapshots and exports exclude Storage files. Neither arbitrary point-in-time recovery nor per-table restore is available.

A snapshot restore permanently loses later data and reverts schema as well as data; it is not a low-risk undo. Export preserves the current database state, not Storage. A separately owned destination is needed for an isolated restore exercise. No live restore or export script is run here. Backup evidence and a recovery exercise are currently **unverified**. Continue independent source/test/document work; do not clear HQ's applied-safeguard blocker.

## Verification and files

Phase 2 targeted: **2 files, 19 tests passed**, zero failures after correcting the expected suppression refusal. Added tests cover live trial eligibility, private-helper denial, bounded source matches, sent DELETE and cascade refusal, minimized audits, queued repeats and rollback. Existing Sales tests retain concrete assertions; suppression/recipient changes now also assert approval reset. PGlite queued repeats are not multi-session concurrency proof.

Real PostgreSQL concurrency attempt encountered an incomplete sandbox PostgreSQL installation (`dict_snowball` missing during initdb), before a database was started. A fixed-localhost test script is checked in; multi-session result remains unverified until run succeeds. Disposable startup had no contact with the shared backend.

Phase 2 files: `AGENTS.md`, `roadmap.md`, `docs/measurewise-commercialization.md`, `docs/sales-repair.pending.sql`, `docs/sales-repair-recovery.md`, `src/lib/sales/salesSecurity.test.ts`, `src/lib/sales/salesRepairPreflight.test.ts`, `tests/sales-concurrency.ts`. **No new migration ID, shared schema/grant/RLS change, customer mutation, model call or publication.** Proposal execution is only in disposable tests. HQ remains blocked; recovery plan is in `docs/sales-repair-recovery.md`.