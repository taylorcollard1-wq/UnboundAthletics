# Security Policy

## Reporting a vulnerability

Please do not open a public issue containing exploit details, personal data, credentials, access tokens, or private member information. Report suspected vulnerabilities privately to the repository owner through GitHub's private vulnerability reporting feature, if enabled, or another private channel agreed with the project owner.

Include the affected area, impact, reproduction steps, and any safe evidence. Do not access or modify another member's data while investigating.

## Project security requirements

- Never commit Supabase service-role keys, secret API keys, passwords, access tokens, or real member records.
- Browser code may use only the Supabase publishable key. A publishable key is not an authorization boundary; Row Level Security and server-side authorization must enforce access.
- Never grant paid membership based on client-submitted data. Paid status must come from a verified billing webhook or trusted administrative workflow.
- Keep progress photos, DEXA reports, and other member uploads in private storage. Authorize access before issuing short-lived signed URLs.
- Trainer access must be based on trusted database roles and active client assignments, not user-editable profile metadata.
- Test member, assigned-trainer, unassigned-trainer, and master-trainer access separately before production use.
- Do not place sensitive intake details in public logs, analytics events, URLs, or prospect-list summaries.
