# Isolated export recovery verification

Verification date: 2026-12-04 UTC. **PASS for the explicitly selected application/auth subset only. Full database/service recovery is NOT verified. No pending migration is authorized or applied by this receipt.**

## Exact export

- Source: current Lovable-connected MeasureWise project's private bucket `database_export_04_12_26`, object `https-measurewise-org_261204.backup`.
- Object creation time supplied by the founder's read-only metadata check: **2026-12-04 03:59:43 UTC**. This is not asserted to be the database snapshot's exact logical cutoff.
- Downloaded bytes: **909,349**, exactly matching the supplied object size.
- SHA256: `b50064d769cd819d16bc97c655e18227ab3e281d67189d9fcef99e069b24993a`.
- Format: PostgreSQL custom archive (`PGDMP`), archive version 1.16. Source PostgreSQL 17.6; exporter pg_dump 18.7. Local PostgreSQL 17.12 successfully restored the selected subset.
- Archive TOC aggregate: 118 table entries, 120 table-data entries, 218 policies, 95 row-security entries, 90 functions, 89 foreign keys, 54 triggers, 7 extensions and 11 schemas. These are whole-archive counts, not public-schema counts.

## Isolation and execution

Private object downloaded directly with the existing authorized environment credential; no credential or signed URL printed, no public/signed URL created, no access setting changed. Sensitive staging used directory permissions 0700 and files 0600. No raw content was sent to a model, provider, chat, collection, repository or other service.

Execution used fresh Linux network, mount and PID namespaces. The server and restore client ran as an unprivileged local user with an explicitly cleared environment. Production/project credentials and connection strings were absent. Project, home, persistent, storage and runtime directories were hidden behind private temporary mounts; `/proc` was mounted for the isolated PID namespace.

Destination was verified before restore: fresh randomly named local database, data directory `/recovery/pgdata`, Unix socket only, empty `listen_addresses`, empty shared preloads, zero worker processes and no outbound IPv4 routes. The isolated namespace had only loopback and the default `sit0` tunnel interface, with no physical network interface. No cron, network, queue or vault extension was installed or activated.

The preinstalled trimmed PostgreSQL initially lacked `dict_snowball`; initialization failed before restore. A complete PostgreSQL 17.12 toolset from the package cache resolved this. Initial network checks also failed closed because host-mounted sysfs exposed host interfaces; the final check used namespace-local `/proc/net/dev` and route information. These setup failures were not ignored as successful tests.

## Restored scope and omissions

`pg_restore --exit-on-error --no-owner --no-acl` completed with **exit 0** using an explicit TOC selection:

- All **95 public/auth tables and their 95 table-data entries**.
- **46 public/auth functions**, 195 selected policies, 84 row-security entries, 40 triggers, 123 constraints, 83 foreign keys and 138 indexes.
- Safe `pgcrypto` and `uuid-ossp` extensions only, plus selected types, schemas, sequence/default entries.
- Five credential-free `NOLOGIN` placeholder roles supported policy definitions. Original role definitions, ownership and grants were **not** restored or verified. This is not an authorization-behavior test.

Excluded service schemas/objects, comments, original ownership/ACL/default ACLs and the remaining extensions: `pg_cron`, `pg_net`, `pg_stat_statements`, `pgmq`, `supabase_vault`. These omissions are deliberate safety boundaries, **not a successful full restore with errors silently skipped**. No full restore was attempted. Original external job/queue/vault functionality remains untested.

## Aggregate comparison

Baseline below was supplied by the founder for the current connected project, not re-queried live in this pass. Values match, but equality of aggregates does not prove row-by-row identity or resolve snapshot timing differences.

| Check | Supplied current baseline | Isolated restored value | Result |
| --- | ---: | ---: | --- |
| Public base tables | 68 | 68 | Match |
| Public RLS policies | 195 | 195 | Match |
| Public RLS tables | 68 | 68 | Match |
| Organizations | 2 | 2 | Match |
| Profiles | 5 | 5 | Match |
| PDSA cycles | 10 | 10 | Match |
| PDSA evidence | 4 | 4 | Match |
| QI meetings | 1 | 1 | Match |
| Subscriptions | 4 | 4 | Match |
| AI source documents | 0 | 0 | Match |
| AI runs | 0 | 0 | Match |
| Enabled specialist pilot flags | 0 | 0 | Match |

Additional local read-only checks: **42 public functions**, **27 auth tables**, **83 restored foreign keys and zero unvalidated foreign keys**, and **zero prohibited extensions installed**. Successful post-data creation of validated foreign keys checks existing restored references in this subset. Excluded service-schema references and function execution semantics were not tested. Restored functions/triggers were not manually invoked, and no application write or live auth test was run.

## Cleanup and remaining blockers

- PostgreSQL stopped successfully (exit 0); the namespace terminated. Restricted export, extracted schema/TOC, database, raw logs and scripts were deleted. Only aggregate documentation survived.
- **Shared production/preview database and storage remain untouched**, apart from the expressly authorized read-only private object download. The separately connected project was not used. No migrations, flags, deployment, emails, Stripe calls, webhooks or real model calls occurred.
- **Full recovery remains blocked** by deliberately omitted service extensions/schemas and unverified original roles/grants. Managed sign-in/session functionality, providers/keys and connected services need separate safe verification; restoring auth tables is not a working sign-in test.
- **Storage files were not restored or tested.** Database exports and daily snapshots do not include storage file payloads; no storage recovery is claimed.
- Founder restore hold and pending repair/activation approvals remain in place. This receipt establishes the selected application schema/data's recoverability only, not a full recovery pass or permission to apply repairs.
- Credit snapshot: **2.70 credits recorded so far**, not a final settled charge; target was at most 5 if feasible.

No runtime code changed. Only this safe receipt and the task roadmap were updated.