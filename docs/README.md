# Unbound Athletics project documentation

This folder records product requirements, backend decisions, integration contracts, and release evidence. A documented requirement is not proof that the corresponding behavior has passed runtime testing.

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

The GitHub Vite frontend now contains public landing, membership and FAQ views; Supabase authentication and member intake; member workspace components for workouts, food, progress, receipts, messaging, resources, trainer requests, support/reviews and related tools; and a trainer workspace component. These screens are present in the current repository source.

The separate Floot project is a distinct codebase and deployment target. The two projects are not automatically synchronized. Confirm the target before editing, and reconcile complete source files before moving features between them.

A component being present does not prove its production configuration, authorization behavior, email delivery, payment lifecycle, or complete user journey. Use the release verification plan and record runtime evidence for each gate.

## Build and release gates

1. Production build and automated tests pass in CI.
2. Add a committed lockfile and switch CI to `npm ci` for reproducible dependency installation.
3. Exercise auth, intake, role-based routing, trainer prospect workflows, workout programming, set logging, progress entries, and resource entitlements.
4. Run database authorization tests with separate member, assigned-trainer, unassigned-trainer, and master-trainer accounts.
5. Verify private storage access and signed URL expiry.
6. Verify billing provider, webhook signature handling, subscription lifecycle, and entitlement changes before relying on paid access.
7. Complete keyboard, screen-reader, mobile, cross-browser, and end-to-end acceptance checks before production sign-off.

- [Automated Supabase integration test setup](../tests/README.md)
- [Workout validation helpers and tests](../src/lib/workout-validation.js) and [validation test suite](../tests/workout-validation.test.js)
- [Workout history integration tests](../tests/workout-history.test.js)
- [Member workout interface](../src/components/MemberWorkoutPanel.jsx)

See [Release Verification Plan](release-verification-plan.md) for test cases and the required evidence format.