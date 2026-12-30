# Phase 2 Implementation Roadmap

## Founder-confirmed outreach sending
- [x] Approve and send with confirmation, 20 per 24 hours, opt-out checks and unknown-delivery lock; no database change.
- [ ] Waiting on founder: a real mailbox for jessica@measurewise.org (forwarding only today), then connect it to this project.
- [ ] Waiting on founder: street address or PO box for the email footer, saved in Sales Setup.

## Earlier public lead capture
- [x] Save readiness contacts before questions without schema changes; show incomplete contacts without scores.
- [x] Add email checklist callouts to the two HRSA guides; preserve ungated reading and PDSA downloads.
- [x] Verify isolated submission and unfinished-contact display tests, browser gating/completion/download checks and build; no live records or emails created.

## Broken shared links, code only
- [x] Recover malformed readiness tracking paths and legacy blog/newsletter paths with shared permanent redirect rules; add missing-page links.
- [x] Verify focused tests (24 redirect tests), HTTP 301 responses, preview destinations and automatic build; ready to commit without publishing or changing the restore hold.

## Seven staff titles, authorized restore-hold exception
- [x] Test signup profile creation and Settings saves for all seven titles in isolated PostgreSQL.
- [x] Apply only the staff-title constraint change and verify the installed rule read-only; no live signup or email test.

## Exact export isolated recovery verification, 2026-12-04
- [x] Download only the founder-identified private export; verify 909,349 bytes and SHA256 without exposing content.
- [x] Restore the explicitly selected public/auth subset into credential-free, network-isolated local PostgreSQL; all supplied application aggregates match and 83 foreign keys are validated.
- [x] Stop the server, delete sensitive temporary files/database, and record aggregate-only evidence in docs/isolated-export-verification-2026-12-04.md.
- [ ] Full recovery remains unverified: service schemas/extensions, original roles/grants, managed auth and storage recovery were excluded or untested. Existing restore/approval hold remains except the separately authorized staff-title fix; no other pending migrations or flags authorized.

## Intelligence Phase 1 isolated pilot verification
- [x] Exercise the actual specialist handler with mocked auth, database and provider boundaries (32 new tests).
- [x] Exercise real SpecialistPanel and feature-flag hook in a separate synthetic browser harness (68 assertions).
- [x] Record 91 focused passing tests, browser receipts, credit snapshot and separate restore/live blockers; no shared database access.
- [ ] Pilot acceptance: incomplete PDSA drafts can pass normalization and unsupported requirement wording is retained despite unverified labels; documented for a separate narrow correction, no runtime changes in this verification pass.

## Intelligence Phase 1 follow-up hardening
- [x] Inventory and reconcile tenant-facing AI entrypoints with fail-closed entitlement, role, flag and usage checks.
- [x] Require durable run reservation before every tenant model call; documented the remaining non-atomic count-plus-insert quota race without schema changes.
- [x] Align tenant AI with the existing canceled paid-through workspace contract; no SQL required or applied.
- [x] Treat metadata-only specialist sources as unverified practice recommendations until excerpts and sections are reviewed.
- [x] Run focused and full offline tests, inspect preview build, and record exact results and remaining blockers.
- [ ] Deferred: organization deletion improvement suggestion 3 until isolated restore; retain the existing fail-closed guard, fixed SQL and coverage regression tests unchanged.
- [ ] Deferred: atomic quota reservation and environment-specific paid entitlement would require separately reviewed schema/RLS work after the restore hold; existing payment-environment behavior is unchanged.

## Commercialization items 2 through 7 (no publication)
- [ ] 2. Scoped Sales review/tests done; founder supplied 2026-11-29 05:34:43 UTC backup and downloaded export. Shared application still needs recovery-risk decision and fresh compatible preflight.
- [x] 3. Substantive private governance drafts and founder-only register (adoption requires counsel/founder review).
- [ ] 4. Revision-bound LinkedIn UI/RPCs and disposable/mocked tests complete; shared safeguards migration blocked by recovery gate, no live posts.
- [ ] 5. Source-backed Sales research intake, review and no-send drafts.
- [ ] 6. Persistent Chief of Staff assignments/runs; schedules disabled until safe.
- [ ] 7. Verified finance reconciliation and business expense ledger.
- [x] Targeted/full regression for delivered portions: 204 tests, 48 browser checks, scoped lint and preview build OK; exact partial-phase status documented.

## Workforce HQ Phase 1 (preview only)
- [x] Read existing audits, legal sources, admin and Sales/Marketing boundaries.
- [x] Build founder-verified, aggregate-only evidence refresh and six-role priorities without mutations or model calls.
- [x] Verify targeted/full tests, isolated UI, signed-out denial and preview build.
- [x] Document permissions, procurement register and exact activation gaps.

## Health center deletion safeguard
- [x] Add founder-only coverage check before any deletion writes.
- [x] Verify live coverage and grants, missing-table refusal before writes, successful disposable-fixture deletion, and founder authorization (6 tests passed).
- [x] Record the same-change coverage rule for future health center tables.

## Homepage verification
- [x] Check homepage sections, role tabs, FAQs, links, and mobile layout.
- [x] Check all walkthrough presets, navigation, and export previews.
- [x] Check anonymous PDF download, print size, and page layout.
- [x] Fix defects found in this scope and repeat the affected checks.
- [x] Founder note: replaced with Jessica's approved two-paragraph wording and signature.
- [ ] Requested Day 2, 5, and 10 lead follow-up sequence: requires a dedicated marketing email service; not supported by Lovable app emails.

Verification scope: recent public homepage, walkthrough, and template only. Existing contact page reached, but message delivery and calendar booking were not tested. The walkthrough is a preset example with an on-screen export preview, not an editable PDSA builder or downloadable completed record.

- [x] 1. Schema migration: barriers table, structured measure fields, ai_executive_summaries, ai_prompt_versions, ai_audit_log.safety_event_type, flip Sentinel/Copilot flags, daily run cap.
- [x] 2. RLS/grants/triggers and backfill utility for barriers.
- [x] 3. Enable Sentinel/Copilot flags; add usage telemetry and run-cap checks.
- [x] 4. Barrier CRUD in PDSA detail + dashboard list; update Sentinel rules to use real barriers.
- [x] 5. Cross-cycle pattern detection + signal scope.
- [ ] 6. Executive Summary UI and route.
- [ ] 7. Source-document admin UI + AI Activity dashboard enhancements (prompt versions, safety events, charts).
- [ ] 8. Automated Sentinel refresh + notifications.
- [ ] 9. Tests: tenant isolation, output validation, cross-cycle rules, feature flags, rate limits.
- [ ] 10. Regression check: PDSA, SPC, reports, store, audit binder.

## Pricing page
- [x] Founding Health Center Program section on /pricing.

## Auth emails through the MeasureWise sender
- [x] Resend confirmation button with 60s cooldown and spam note on "Check your email".
- [x] Expired or used link message on /auth when the link lands there directly.
- [x] Lovable Emails re-enabled (required for the hook).
- [ ] Auth emails reach auth-email-hook: blocked until notify.measurewise.org NS records are restored at Cloudflare and the sender shows Active.
- [ ] Live verification (signup row, confirm link, recovery row, cleanup): rerun after the sender is Active.

## Barriers redesign
- [x] 1. New barrier fields, decisions, cycle links and change idea library (schema + seeded ideas).
- [x] 2. New barrier list: Start here, filters, why, also seen on, suggestions, linked cycles.
- [ ] Map the 2 existing barriers to the new fields: waiting on Jessica's OK of the mapping.
- [ ] 3-6. New record form, status modals, decision emails, owner auto-suggest in the form: waiting on Jessica's review of 1-2.

## Sales operational audit and repair (authorized, no live writes)
- [x] Audit live schema/RLS/config read-only and reproduce full test failures.
- [x] Repair Sales validation, suppression, revenue, pagination, daily priorities and error states.
- [x] Test proposed database changes only in disposable fixtures; no live migration applied.
- [x] Run full tests and configured lint; check automatic typecheck/build signals.
- [x] Exercise isolated Sales UI and public/protected preview routes, desktop/mobile.
- [x] Record evidence and scoped changes; no publication, outbound sends or billing changes.
- [ ] Apply reviewed database guards, audit trail and transactional promotion: requires separate approval for the shared database.
- [ ] Verify genuine founder and tenant signed-in customer flows: founder preview session unavailable; production test users prohibited.
- [ ] Verify actual Stripe amount/discount/interval metadata: no accessible verified live billing source, so revenue remains unavailable when metadata is missing.
- [ ] Resolve whole-project lint backlog outside Sales: broad unrelated edits deferred to preserve customer functionality.

## Funnel audit follow-up (2026-12-26)
- [x] Homepage top: product preview and trust points above the fold.
- [x] Publish so the early email capture, guide checklist forms and new homepage go live.
