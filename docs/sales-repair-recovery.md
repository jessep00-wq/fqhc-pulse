# Scoped Sales repair preflight and recovery

Review date: 2026-11-30 UTC. **Not applied.** This is an operating plan, not verified recovery evidence. Founder reported newest backup **2026-11-29 05:34:43 UTC** and current full export downloaded at 2026-11-30 01:59 UTC. Restoration testing or explicit acceptance of untested recovery risk remains outstanding; the open recovery question is the current gate.

## Read-only live observations

Ten Sales tables have founder-only authenticated RLS. Actual privilege checks show anon/authenticated/service_role table privileges; anonymous rows remain denied by policies. Existing outreach trigger only runs INSERT/UPDATE, misses prospect reassignment invalidation, suppression-after-approval, and deletion immutability. Existing lead links have a unique (source_table, source_id) constraint. Sales rows by outreach status: none observed. Subscription aggregate: three trialing and one canceled; this is not verified revenue or trial eligibility. The proposal's new functions/audit table were not present in the function lookup. No customer identifiers or messages were collected.

## Proposed change, bounded scope

`sales-repair.pending.sql` replaces the outreach trigger, adds small serialized Sales/suppression guard triggers, minimal audit events, source matching/projection and founder-checked promotion, and direct-write validation. It preserves source records and existing prices, billing and clinical tables. Global `suppressed_emails` gets serialization/invalidation triggers only, without changing its policies or email behavior. Suppression mutations invalidate approved Sales drafts, never send messages. Sent draft deletion and parent cascade are refused, deliberately requiring a later reviewed retention process rather than erasing history.

Promotion requires a live non-test/non-demo, non-archived organization with an active live trialing subscription and future trial_end. Reads project only one selected source or normalized-email matches, capped at 101 per source; over 100 refuses. This bounds results/aggregation, not underlying scan time. Larger sources may need separately reviewed normalized indexes. A single advisory transaction lock prevents link/recipient/suppression races before row locks; the existing source unique constraint remains. Direct authenticated/anon link INSERT/UPDATE/DELETE is revoked. SECURITY DEFINER helpers have fixed search_path and private execution; the exposed promotion checks founder again. Source-link conflicts roll back rather than merging.

Audit events retain only identifiers and workflow/date metadata, not names, emails, bodies, notes, settings values or source text. Founder SELECT only; no app UPDATE/DELETE. No retention deadline or automatic purge is invented: counsel must approve retention, legal holds and access before a separately reviewed purge is added. Do not backfill old personal row snapshots.

## Required application gate

1. Confirm newest daily backup timestamp in the Backups page and a freshly downloaded database export. Record Storage preservation separately if relevant. Neither daily snapshots nor exports cover Storage.
2. Confirm isolated recovery exercise or explicitly accept/document the untested recovery risk. Restore is in-place, permanent, reverts schema/data, and loses later writes. It is not a safe inverse of a migration.
3. Re-read columns, constraints, RLS/grants and trigger/function definitions immediately before submission. Confirm audit/helper names absent and Sales outreach approved/sent counts compatible. If existing legacy invalid data exists, stop; no silent repair/backfill.
4. Review global suppression trigger impact with actual workload and pending writes. Use a short maintenance window; transaction serialization can reduce throughput. No availability/SLA promise is made.
5. Use only the platform migration tool, exact reviewed SQL, managed single transaction (no embedded BEGIN/COMMIT). Obtain any platform confirmation. Stop on refusal; never bypass.
6. Read back installed definitions, privileges, RLS, constraints and migration ID. Only then update HQ from blocked to applied. No live mutation tests.

## Failure / rollback

Application tool owns transaction rollback on failure. Existing source data is not rewritten by the migration; all test promotion changes roll back in fixtures. Do not use a live rollback transaction as a customer mutation test. If application commits but behavior is wrong, first suspend use of Sales promotion/outreach, retain logs, and author a scoped forward corrective migration. Restore old trigger/function definitions only through a reviewed compensating migration; retaining new audit data is preferable to dropping it. A backup restore is a last-resort founder decision with data loss disclosure, not an automatic rollback plan. Snapshot/export confirmation is now supplied, but recovery test/risk acceptance and fresh final drift check are outstanding; migration remains unapplied.