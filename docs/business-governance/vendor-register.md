# DRAFT: Vendor and subprocessor register

Founder/privacy/security/counsel review required. Prepared 2026-11-30 from existing project boundaries. Inclusion is not a statement that every vendor is a processor for every data type. Current permissions, accounts, contracts, regions, subprocessors, retention and attestations are unverified unless noted. No new paid service added.

| Service | Existing purpose and candidate data categories | Evidence / required review |
| --- | --- | --- |
| Lovable Cloud | Database, auth, hosting, permitted workspace/account metadata, files | Existing generated integration and runtime. Verify contract, security evidence, regions, backup scope and export/exit procedure. No provider certification becomes MeasureWise certification. |
| Hosting Worker infrastructure | Execution/hosting via existing platform | Verify contractual chain/subprocessors with Lovable; do not invent a separate direct contract. |
| Stripe | Checkout/subscriptions, business billing identifiers, provider payment data | Existing billing integration. Verify authorized live read access, merchant/legal identity, DPA, actual amounts/discounts/periods and receipts. Never collect full card data in app support. |
| Resend | Auth and transactional/trial email delivery, recipient business email and template content | Existing connector gateway and email logs. Verify sender/permissions/retention; no new sends authorized. |
| PostHog | Product/website analytics and usage metadata | Existing integration. Verify enabled capture, consent requirements, masking, retention, location and regulated sharing implications; do not assume patient data is excluded automatically. |
| Lovable AI / model providers | Existing assistant/marketing model calls, bounded permitted input only | Existing callModelJson path. Verify selected models, retention/training terms, agreements and actual prompt categories. Workforce remains deterministic; no personal records in new prompts. |
| LinkedIn | Founder-approved public posts and connected personal publishing identity | Existing connector. Verify grants and returned receipts; no live post in testing. It is a publishing destination, not a tenant workspace data store. Metrics access is unknown. |
| Google OAuth | Existing sign-in identity claims | Verify enabled providers and broker/vendor terms. No new auth settings changed. |
| Google Ads | Existing website tag and advertising attribution | Existing tag, no new campaign or spend. Verify consent/attribution and policy disclosure. |

For each adopted vendor record: actual contracting entity, product/account owner, purpose, allowed data, roles, region, transfer basis where applicable, subprocessors, deletion/retention terms, credentials/permissions review date, security evidence date and renewal/cost evidence. Keep contracts and tokens private. Store no secret in this register. Founder approves additions and purpose changes; counsel reviews privacy/security obligations. Unknown cost is not $0, and an existing integration does not prove the account is active or has sufficient permissions.