# Automated Supabase integration tests

The repository uses Node's built-in test runner. Run the test suite with:

```sh
npm test
```

## Safe test environment

The integration tests are opt-in. Configure a dedicated, non-production Supabase project and test accounts through environment variables:

- `TEST_SUPABASE_URL`
- `TEST_SUPABASE_ANON_KEY`
- `TEST_MEMBER_EMAIL`
- `TEST_MEMBER_PASSWORD`
- `TEST_TRAINER_EMAIL`
- `TEST_TRAINER_PASSWORD`
- `TEST_MEMBER_ID` — profile/client UUID assigned to the trainer account
- `TEST_OTHER_MEMBER_ID` — a different member profile UUID
- `TEST_UNASSIGNED_TRAINER_EMAIL` and `TEST_UNASSIGNED_TRAINER_PASSWORD` — trainer not assigned to `TEST_MEMBER_ID`
- `TEST_MASTER_TRAINER_EMAIL` and `TEST_MASTER_TRAINER_PASSWORD` — master-trainer account
- `TEST_PUBLISHED_EXERCISE_ID` — exercise belonging to a published plan owned by the test member
- `TEST_DRAFT_EXERCISE_ID` — exercise belonging to an unpublished plan owned by the test member

Never commit these values. Use GitHub Actions repository or environment secrets when ready. Do not use a production service-role key; the tests use only the public/anon key and authenticate as ordinary test accounts.

Without the test project URL and anon key, tests are reported as skipped. With only the URL and anon key, the anonymous-access test runs. The role-based tests require the listed test accounts and IDs.

## Test accounts required

Create two member accounts, an assigned trainer, an unassigned trainer, and a master-trainer account in the dedicated test project. Assign only the first trainer to the member identified by `TEST_MEMBER_ID`. `TEST_OTHER_MEMBER_ID` must belong to a different member.

The test suite currently checks:
1. Anonymous access to workout history is rejected.
2. A signed-in member can read their own history.
3. A member cannot retrieve another member's history.
4. An assigned trainer can read the assigned member's history.
5. An unassigned trainer cannot retrieve that member's history.
6. A master trainer can read member history.
7. Two saves against a published exercise create distinct history events and preserve their separate set values.
8. A member cannot save performance against an exercise in an unpublished plan.\n9. A regular trainer cannot call the master-only handoff review function.

## Important limitations

These tests do not yet prove every workout write path, draft visibility, repeated-session preservation, or set-by-set round-trip. Those require additional seeded test fixtures and will be added before release. The unassigned-trainer and master-trainer cases skip until their dedicated credentials are configured. The workout-history tests also require published and draft exercise UUIDs from the dedicated test project. The repeated-save test writes test records; use only a disposable test member and test project. The handoff-review denial test uses a non-existent UUID and must be rejected by the role check before any handoff lookup or write. It is safe to run against the dedicated test project, but it does not replace a full two-trainer handoff fixture test. A passing test run is evidence only for the cases actually executed; skipped tests are not passes.
