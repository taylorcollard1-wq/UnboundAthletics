# Release verification plan

**Prepared:** 2026-12-28
**Purpose:** Turn the current backend and frontend specifications into observable pass/fail release gates. This document is a test plan, not evidence that the tests have already passed.

## Current verified boundary

- The GitHub Vite app contains the landing page, Supabase authentication, and free-member starting intake.
- The repository is not confirmed to mirror the separate Floot project. Reconcile the complete Floot source before replacing or merging frontend screens.
- The versioned workout RPCs are documented and catalog-verified. Runtime tests with distinct accounts remain outstanding.
- The CI workflow currently runs `npm install` followed by `npm run build`; a committed lockfile and `npm ci` are still required for reproducible dependency installation.
- No production launch or billing readiness is implied.

## Gate 1 — repository and build integrity

- [ ] Confirm the intended default branch and record the exact commit being tested.
- [ ] Confirm no `.env`, service-role key, access token, private key, or production credential is tracked.
- [ ] Commit a package lockfile generated from the approved dependency versions.
- [ ] Change CI installation to `npm ci` after the lockfile is committed.
- [ ] Run the production build in CI and require a green result on pull requests.
- [ ] Confirm the app can start with only the documented browser-safe Supabase URL and publishable key.
- [ ] Confirm missing environment configuration produces a clear setup error, not a blank screen.

## Gate 2 — authentication and member intake

- [ ] Register a new account with a valid email and password.
- [ ] Reject invalid email, weak password, and mismatched confirmation password.
- [ ] Show a clear email-verification state and handle the confirmation return path.
- [ ] Sign in, refresh the page, and confirm the session persists.
- [ ] Sign out and confirm protected member data is no longer available.
- [ ] Exercise password recovery and the reset link flow.
- [ ] Save the short intake and reload it from the authenticated backend.
- [ ] Verify required fields, numeric ranges, units, and goal text validation.
- [ ] Confirm a second account cannot read or overwrite the first account's intake.
- [ ] Confirm messaging consent is separate from account creation and defaults to no outreach unless explicitly granted.

## Gate 3 — trainer prospect workflow

Test with two trainer accounts, two free members, and one master-trainer account.

- [ ] Both trainers see the same eligible prospect pool.
- [ ] Prospect rows show only fields required for outreach; do not expose weight, height, gender, or other sensitive intake fields without a defined coaching need and permission.
- [ ] Search and filters return consistent results for both trainers.
- [ ] Contact entries preserve author, timestamp, channel, outcome, and notes.
- [ ] A contact made by one trainer appears in the other trainer's shared timeline.
- [ ] Follow-ups support due date, completion, cancellation, and overdue status without deleting contact history.
- [ ] Messaging is blocked when consent is absent or withdrawn.
- [ ] Assignment requests require the correct trainer/master-trainer permissions.
- [ ] Unassigned trainers cannot inspect or change another trainer's private client records.
- [ ] Primary-trainer changes use the documented handoff process.

## Gate 4 — weekly workout programming and complete history

- [ ] Assigned trainer can create a draft plan for a selected client and week.
- [ ] A plan supports distinct Monday–Sunday sessions, each with its own label and exercise list.
- [ ] Each exercise preserves order, prescribed sets, rep target, weight, unit, rest, and coach notes.
- [ ] Trainer can publish a draft; member cannot see the draft before publication.
- [ ] Member sees only their own published plans.
- [ ] Member can record each performed exercise event with date/time and notes.
- [ ] Each performed set stores set number, actual weight, unit, completed reps, and optional notes.
- [ ] Repeating the same exercise on a later day creates a new history event rather than overwriting the earlier event.
- [ ] History displays all prior sessions and all set-level values in chronological order.
- [ ] Creating a new plan does not rewrite old prescriptions or prior performance records.
- [ ] Unassigned trainer cannot read or write another trainer's client's plans or history.
- [ ] Master-trainer access behaves as specified and is verified using a real master-trainer account.

## Gate 5 — progress and private uploads

- [ ] Weight, body-fat percentage, and each measurement are stored as separate dated progress entries with explicit units.
- [ ] Member and authorized trainer can review the complete dated progress timeline.
- [ ] Progress photos and DEXA files use private storage paths, not public buckets.
- [ ] Signed URLs are generated only after authorization and expire as configured.
- [ ] A different member cannot read, replace, or delete another member's files.
- [ ] File type, size, and upload errors are handled visibly.

## Gate 6 — resource and recipe access

- [ ] Trainer can create and edit written recipe/resource content.
- [ ] Video and thumbnail uploads use private storage.
- [ ] Free members see free resources only.
- [ ] Paid-only resources remain inaccessible without a verified active entitlement.
- [ ] Draft and unpublished resources are hidden from members.
- [ ] Search, categories, tags, and ordering behave consistently on mobile.

## Gate 7 — payments and launch

- [ ] Select and document the payment provider before implementation.
- [ ] Verify webhook signatures server-side; never grant paid access from a client-side success redirect.
- [ ] Test successful payment, failed payment, cancellation, renewal, expiration, refund, and webhook retry/idempotency.
- [ ] Verify subscription entitlement changes are reflected in resource and coaching access.
- [ ] Complete accessibility, responsive layout, error-state, and end-to-end smoke tests.
- [ ] Configure production hosting, domain, monitoring, backups, and incident ownership.
- [ ] Complete a final privacy/security review before accepting real members or payments.

## Test evidence format

For every test, record: test ID, commit SHA, environment, account role(s), steps, expected result, actual result, pass/fail, evidence link, and defect issue number. Do not mark a gate complete based on a schema inspection alone; authorization and user journeys require runtime tests.

## Immediate next build sequence

1. Reconcile and preserve the complete Floot source.
2. Make the GitHub build reproducible with a committed lockfile and `npm ci`.
3. Implement and test member workout screens against the versioned workout RPCs.
4. Implement the trainer weekly-plan builder and client history view.
5. Run the role-isolation matrix before connecting real member data.
6. Continue with progress uploads, resource library, and verified billing.