# Unbound Athletics project documentation

This folder records product requirements, backend decisions, and frontend integration contracts. It is the source of truth for implementation planning; it does not imply that every documented screen is already implemented.

## Product and onboarding

- [Member onboarding implementation](member-onboarding-implementation.md)
- [Trainer dashboard screen checklist](trainer-dashboard-screen-checklist.md)

## Backend and security

- [Trainer backend audit](trainer-backend-audit-2026-12-28.md)
- [Workout programming and history backend audit](workout-programming-and-history-backend-audit-2026-12-28.md)
- [Workout RPC contract v1](workout-rpc-contract-v1.md)

## Frontend integration

- [Frontend workout integration readiness](frontend-workout-integration-readiness.md)
- [Frontend integration contracts v1](frontend-integration-contracts-v1.md)
- [Release verification plan](release-verification-plan.md)

## Current implementation boundary

The GitHub Vite app currently contains the public-facing landing page, Supabase email/password authentication, and free-member intake. The Supabase project has a broader backend foundation for trainer workflows, workout programming/history, progress, private uploads, and member resources.

The GitHub frontend is not yet a complete mirror of the separate Floot project. Before moving Floot screens into this repository, reconcile the complete source files and verify the RPC contracts against the deployed database. Do not copy truncated source excerpts or assume the two codebases are synchronized.

## Build and release gates

1. The production build must pass in CI.
2. Add a committed lockfile and switch CI to npm ci before treating dependency installation as reproducible.
3. Add automated tests for auth, intake validation, role-based routing, trainer prospect workflows, workout programming, set logging, progress entries, and resource entitlement.
4. Run database authorization tests with separate member, assigned-trainer, unassigned-trainer, and master-trainer accounts.
5. Verify private storage access and signed URL expiry.
6. Complete billing provider, webhook signature verification, subscription lifecycle, and entitlement tests before accepting payment.
7. Complete accessibility, mobile layout, and end-to-end smoke tests before production deployment.

No production deployment is authorized by this documentation.

- [Automated Supabase integration test setup](../tests/README.md)

- [Automated Supabase integration test setup](../tests/README.md)
- [Workout validation helpers and tests](../src/lib/workout-validation.js) and [validation test suite](../tests/workout-validation.test.js)

- [Workout history integration tests](../tests/workout-history.test.js) — repeated-session preservation and unpublished-plan write denial.

- [Member workout interface](../src/components/MemberWorkoutPanel.jsx) — published-plan viewing and set-by-set session logging.
