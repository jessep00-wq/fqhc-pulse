# Phase 1 isolated pilot verification

Date: 2026-12-04 UTC. Baseline: 2f2dfcc. No application runtime code changed.

## Result

- Focused rerun: **7 test files, 91 passed, 0 failed, 0 skipped**.
- Of these, **32 new tests execute the actual runSpecialist validator/handler** with mocked transport/auth boundary, database and model provider. The real resolveAiContext and reserveAiRun implementations run against fixture queries.
- Browser: **68 assertions passed, 0 failed** using the real SpecialistPanel and real useFeatureFlags hook, synthetic PDSA-detail and audit-binder wrappers, mocked organization/auth context and mocked server responses. Desktop default 1280 x 1800 and mobile 390 x 844. Zero external requests attempted; zero browser runtime errors.
- Automatic preview build log: **build OK**, latest checked entry 02:54:18 UTC. No manual app build or deployment.
- Cost snapshot: **4.60 credits recorded so far for this request**, not final; excludes app running costs and other chats. Target was <=6 credits.

**This is isolated UI/mock verification, not genuine live end-to-end testing.** The complete production PDSA dialog/binder pages, managed auth middleware, live RLS, real provider response quality and deployed server transport were not exercised. Fixture auth denial proves the fixture boundary, not live authentication. Copy is captured through a clipboard stub, not the operating-system clipboard.

## Exact assertions

### Actual handler: 32 tests

20 parameterized before-provider denials:
profile query error 503; no membership 403; entitlement RPC error 503; locked entitlement 402; invalid entitlement null 503; role query error 503; flag query error 503; missing pilot flag 403; other-tenant flag 403; hourly count error 503; daily count error 503; null usage count 503; exact hourly limit 60 gives 429; exact daily limit 100 gives 429; limit query error 503; invalid cap null 503; failed reservation 503; missing reservation ID 503; source query error 503; other-tenant cycle 404. Every case asserts no provider invocation.

Additional denials: read-only standard_user 403; absent fixture session denied before handler; MRN refusal 400 for each specialist; each of four HRSA evidence query failures (roles, meetings, cycles, targets) returns 503 before reservation/provider.

Four synthetic success/failure tests assert:
1. PDSA: exact order reservation insert -> mocked provider -> run update -> audit insert; browser organizationId tamper stripped, entitlement queried for fixture profile organization; all three measure definitions equal fixture values; aim, hypothesis, small test, owner and decision criteria preserved; study date formatted; source-title match uncited; only AI-run/audit writes; no raw aim in logs.
2. HRSA: exact states oversight missing, meetings unverified, active cycles present, completed cycles missing, targets present; eight requested next actions normalized to five; owner/date retained; matched S1 and fake S99 have null citations and practice-recommendation kind; all evidence queries explicitly use fixture organization; no domain writes.
3. Stored identifier-bearing aim excluded from provider payload.
4. Mocked provider failure returns 503 and writes no PDSA/binder records.

### Browser: 68 assertions

Full assertion names are in the adjacent browser receipt JSON. Both contexts assert:
- Pilot off and another tenant hidden; pilot on shows correct panel; no output initially.
- Loading disables generation; successful draft appears; source text unavailable and unverified recommendation warning visible; no Source citation or fake S99 rendered.
- Only Draft suggestions and Copy draft buttons present, no record-write/approval/completion controls.
- Provider failure, transport exception and read-only role response display errors, no copied output, and retry available.
- Synthetic MRN is refused, no draft appears.
- Copy contains DRAFT and not saved; mobile has no horizontal overflow.

PDSA also asserts each of 11 rendered fields and 11 copied fields, with three numerator/denominator pairs. HRSA asserts exact badge counts (2 present, 2 missing, 1 unverified), exactly five actions, five proposed owner/date pairs, five existing evidence links, and copied states/five uncited actions.

Two initial browser runs failed due to test selectors (CSS title capitalization, then substring matching a detail rather than exact state badge). Selectors were corrected; final 68-assertion run passed. No production fix was needed for those failures.

### Existing regressions rerun

specialistsAccess: 15; specialists pure rules: 11; legacy Edge guard: 9; evidence rules: 12; reservation wiring: 8; workspace entitlement in disposable PGlite: 4. Includes canceled paid-through before/at/after cutoff, missing date/unknown status, valid/expired trial, locked and cross-tenant cases. Together with 32 handler tests: 91.

## Documented acceptance gaps, not fixed in a verification-only pass

1. **Incomplete PDSA provider drafts can pass.** Synthetic local probe of normalizePdsaDraft with only aim and small_test returns a non-null draft with empty owner and process numerator. Full fixture draft fields passed browser tests, but the normalizer does not enforce all requested fields. Separate narrow output-validation correction is needed before full pilot acceptance.
2. **Unverified label does not remove unsupported requirement wording.** Synthetic probe of normalizeHrsaSteps with `HRSA requires a specific form` retains that text while returning practice_recommendation and citation:null. Metadata cannot substantiate a regulatory claim; title-only/fake citation handling passes, but unsupported requirement wording should be removed or rewritten in a separately authorized correction. No claim of complete regulatory truthfulness is made.
3. **Identifier screening remains limited.** User problem and stored aim screening passed the tested synthetic MRN cases. Source metadata and cycle focus_area/uds_measure are not all screened by the identifier detector; no universal no-PHI guarantee. No customer text was used.

These are documented gaps, not failing test counts: successful full-draft/label scenarios pass, but broader acceptance is not claimed. Existing non-atomic quota count-plus-reservation remains unchanged.

## Restore and live blockers

Founder restore-test hold remains binding. Founder-supplied inventory says the connected Lovable database has 68 public tables, 195 RLS policies and zero enabled pilot flags; the separately connected database named MeasureWise has only 30 tables and is not verified as the same project. These facts were **not re-read from either database in this pass**. Neither database was restored, changed or contacted by the verification harness.

No sign-in, shared database reads/writes, customer data, migrations, flag activation, deployment/publication, model/provider calls, emails, Stripe/webhooks, billing/pricing or Sales/Marketing changes occurred. AI writes seen in tests are in-memory fixture events only. Live verification stays blocked by the explicit prohibition; restore verification remains a separate unresolved prerequisite, not an action taken here.

## Changed paths and reproduction

- src/lib/ai/specialistsHandler.test.ts
- tests/specialist-harness/{fixtures.ts,vite.config.ts,client.ts,org.ts,start.ts,functions.ts,index.html,main.tsx}
- tests/browser/specialist_pilot.py
- docs/ai-phase1-verification.md and docs/ai-phase1-browser-receipts.json
- AGENTS.md (test isolation rule), roadmap.md (verification and acceptance gaps)

Run focused tests with `bunx vitest run src/lib/ai/specialistsHandler.test.ts src/lib/ai/specialistsAccess.test.ts src/lib/ai/specialists.test.ts src/lib/ai/runReservationWiring.test.ts src/lib/ai/workspaceEntitlement.test.ts src/lib/ai/edgeAiGuard.test.ts src/lib/ai/evidenceRules.test.ts --maxWorkers=2`.

Start only the separate fixture server with `bunx vite --config tests/specialist-harness/vite.config.ts`; run `python3 tests/browser/specialist_pilot.py`. It only navigates to fixed localhost port 8092 and blocks external requests. Screenshots and runtime receipts are written under /tmp/browser/specialists.