# MeasureWise Intelligence Phase 1 follow-up hardening

Date: 2026-12-04

Status: preview code only. Not deployed or published. The `ai_specialists_pilot` flag remains off. No live database writes, migrations, flag changes, external model calls or customer-data changes were made.

## Tenant-facing model entrypoint inventory

| Entrypoint | Existing feature gate | Billing behavior after hardening |
| --- | --- | --- |
| `runEvidenceAudit` | `ai_evidence_auditor` | `org_workspace_readable` for the server-derived workspace |
| `generateActionOptions` | `ai_action_copilot` | Same workspace contract |
| `createAiExecutiveSummary` | `ai_executive_summary` | Same workspace contract |
| `explainMeasureSignal` | `ai_measure_sentinel` | Same workspace contract |
| `runSpecialist` | `ai_specialists_pilot` | Same workspace contract; pilot remains off |
| Legacy `ai-root-cause` | No existing flag row; none invented | Same workspace contract, preserving only its existing founder-admin/internal-support billing bypass |
| Legacy `draft-qi-report` | No existing flag row; none invented | Same workspace contract; no new founder bypass |

`refreshMeasureSignals` is deterministic and calls no model, but retains the same access resolver. Founder-only Marketing model generation is not tenant-facing and was not changed. Public capabilities were not changed.

## Fail-closed authorization and usage rules

Both the TanStack resolver and the testable legacy Edge guard now distinguish errors from valid empty results:

- Profile/membership, role, entitlement, feature-flag, hourly-count, daily-count and daily-cap lookup failures return a retryable denial before a model request.
- Invalid null counts, caps, roles, flags or entitlement results are not treated as zero or defaults.
- A successful no-row `ai_org_limits` result alone keeps the documented default daily cap of 100.
- A successful empty role result is the explicit legacy quality-lead case. A role query error never receives that treatment. Read-only roles cannot run AI.
- Hourly and daily counts deny at the exact configured limit. Daily windows use UTC consistently in both runtimes.
- Feature lookup is restricted to the caller's server-derived organization and the global row. Another workspace's flag cannot enable the caller's workspace.
- Every tenant model path must insert a durable `ai_runs` row in `running` status and obtain its ID before provider invocation. Reservation failure denies generation.

## Paid-through workspace entitlement

Read-only inspection of the installed SQL confirmed that `org_access_status` lacked the canceled paid-through branch, while `org_workspace_readable` included it. Tenant AI now calls `org_workspace_readable`, the same authoritative server-side contract used by workspace RLS reads. This aligns AI with existing workspace behavior without a SQL change.

The disposable canonical-SQL tests cover future paid-through access, the exact `current_period_end = now()` cutoff, expired paid-through access, canceled rows without dates, unknown statuses, valid and expired trials, locked workspaces, active/trialing/past_due statuses, and cross-tenant denial.

No browser-supplied organization or payment environment is trusted. Existing canonical payment-environment behavior is unchanged, including intentional trial handling in either environment. The current canonical functions do not accept an environment argument; making paid entitlement environment-specific would require separate reviewed schema and RLS work and was not attempted in this small pass.

## Remaining quota concurrency limitation

Authorization currently counts recent runs and then inserts a running reservation in separate database operations. Two simultaneous requests can therefore both pass a count check before either reservation becomes visible. Durable logging is now mandatory, but the quota check and reservation are not atomic.

No migration was prepared or applied. An atomic reservation function or equivalent schema design remains blocked on separate review and the founder's restore-test hold.

## Citation truthfulness and identifier screening

Specialist source rows contain titles and metadata only. They do not include reviewed excerpts or section text. A matching source ID or title is therefore not evidence for a specific regulatory claim. All specialist items now remain `practice_recommendation` with no citation, including model-supplied real or fake source references. The UI explicitly says source text is unavailable and recommendations are unverified.

Specialist free text, the PDSA aim excerpt, and the legacy root-cause and QI-report inputs are screened with the existing identifier warning aid. This is not a complete PHI detector and no such guarantee is made. No source content was ingested or seeded.

## Deferred organization-deletion work

Suggestion 3 remains deferred until isolated restore work. The existing fail-closed organization-deletion guard, fixed SQL and coverage regression tests were not changed. The offline coverage tests still pass.

## Verification

- Focused offline run: 6 files, 51 tests passed, 2 live-only deletion checks skipped by forcing `SUPABASE_DB_URL` empty.
- Full offline run: 33 files, 249 tests passed, 2 live-only deletion checks skipped.
- Automatic preview build signal: build OK.
- No live founder session, deployed Edge function or external provider call was tested.
