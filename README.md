# Unbound Athletics

A capability-led coaching platform for members and trainers. The product helps people discover what their bodies can do—not tell them what their bodies should look like.

## Product direction

Professional and athletic, with a restrained early-2000s alternative-rock influence: dark surfaces, industrial typography, expressive brand accents, and readable supporting type. Keep the tone direct and human. Avoid cheesy fitness slogans and body-shaming transformation language.

## Current GitHub frontend

The GitHub Pages application currently contains:

- Public landing page, membership comparison, and FAQ.
- Supabase email/password authentication, session handling, and free-member intake.
- Member workspace with dashboard, rituals, workout logging, food and hydration logs, progress, receipts, trainer requests, messaging, resources, recipes, support and reviews, profile, and membership views.
- Trainer workspace with prospect/client workflows and coaching tools.
- Responsive styling, install guidance, and optional passkey support where supported by the connected auth/browser stack.

The presence of a screen or component does not, by itself, prove that every workflow is correctly configured in production. Use the release verification plan below to distinguish implemented UI from tested behavior.

## Backend and security

The connected Supabase project contains authenticated RPCs and RLS policies for member access, intake, trainer prospect activity and assignment requests, workout programming/history, progress, and private member uploads. Treat backend authorization—not client-side display logic—as the security boundary.

- Never put a service-role key or secret API key in browser code or any `VITE_` variable.
- Paid entitlements must come from trusted billing events or an authorized administrative workflow, never from a client-submitted success flag.
- Keep progress photos and DEXA reports in private storage and issue signed URLs only after authorization.
- Verify member, assigned-trainer, unassigned-trainer, and master-trainer access separately.

## Source-of-truth and deployment

The GitHub Pages application and the separate Floot project are distinct codebases and deployment targets. They are not automatically synchronized. Confirm which target is being changed before implementing features, and reconcile complete source files rather than copying partial excerpts between projects.

The GitHub Actions CI workflow runs automated tests and a production build. A green build proves that the code compiles and the configured tests pass; it does not prove that production integrations, payment webhooks, email delivery, permissions, or every member journey work end to end.

## Run locally

1. Copy `.env.example` to `.env` and add the Supabase project URL and browser-safe publishable key.
2. Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Build and test:

```sh
npm test
npm run build
```

## Project documentation

Start with the [documentation index](docs/README.md). It links onboarding requirements, trainer workflow audits, backend contracts, and the release verification plan.

## Release readiness

Do not treat a successful deployment as a production-readiness sign-off. The remaining release gates include:

1. Reproducible dependency installation with a committed lockfile and `npm ci`.
2. Runtime tests with separate member, assigned-trainer, unassigned-trainer, and master-trainer accounts.
3. Private storage authorization and signed URL expiry tests.
4. End-to-end signup, email confirmation, password recovery, billing lifecycle, webhook signature, and entitlement tests.
5. Mobile, keyboard, screen-reader, error-state, and cross-browser acceptance checks.
6. Monitoring, backups, support ownership, and a final privacy/security review.

See [Release Verification Plan](docs/release-verification-plan.md) for observable pass/fail criteria.