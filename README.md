# Unbound Athletics

A capability-led coaching platform for members and trainers. The product should help people discover what their bodies can do—not tell them what their bodies should look like.

## Product direction

Professional and athletic, with a restrained early-2000s alternative-rock influence: dark surfaces, industrial typography, muted neutrals, and a sharp acid accent. Keep the tone direct and human. Avoid cheesy fitness slogans and body-shaming transformation language.

## What is in this repository today

The GitHub Vite application currently includes:

- Public-facing brand landing page and responsive styling
- Supabase email/password signup, sign-in, session persistence/refresh, and sign-out
- Free-member starting profile intake (age, gender, weight/unit, height, and goals)
- Authenticated reads/writes through Supabase RPCs for member access and intake

The connected Supabase project has a broader backend foundation for trainer/prospect workflows, paid coaching intake, workout programming and per-set history, progress entries, private member uploads, and member resources. Those backend capabilities are not all wired into this GitHub frontend yet.

**Important:** this repository is not currently a complete mirror of the separate Floot project. Reconcile the complete source before migrating screens; do not assume the two codebases are synchronized.

## Run locally

1. Copy `.env.example` to `.env` and add the Supabase project URL and browser-safe publishable key.
2. Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Build the production bundle locally:

```bash
npm run build
```

The Supabase publishable key is intended for browser use. Never place a service-role key or secret key in frontend code or any variable prefixed with `VITE_`.

## Project documentation

Start with the [documentation index](docs/README.md). It links the onboarding requirements, trainer dashboard checklist, backend audits, workout RPC contract, and frontend integration readiness notes.

## Implementation priorities

1. Reconcile the complete frontend source and establish a stable application structure.
2. Build role-aware trainer workspace, shared prospect list, contact history, and assignment workflows.
3. Build the multi-day workout builder and member workout logging/history against the versioned RPC contract.
4. Wire progress tracking and private photo/DEXA uploads with entitlement-checked access.
5. Build the resource and recipe library, including written recipes and video access.
6. Integrate paid subscriptions only after selecting a provider and implementing verified webhooks.
7. Add automated authorization, integration, accessibility, and end-to-end tests.
8. Complete production hosting, domain, monitoring, and operational readiness.

See [Security Policy](SECURITY.md) for security requirements and responsible reporting. GitHub Actions runs a frontend production build on pushes and pull requests to `main`.

## Release status

This is an active prototype, not a production-ready coaching platform. Database foundations and implementation specifications exist, but role-isolation tests, full trainer/member frontend workflows, billing, and end-to-end release checks remain outstanding. No production deployment is implied.
