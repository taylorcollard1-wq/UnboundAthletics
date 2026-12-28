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

## Important limitations

These tests do not yet prove every workout write path, draft visibility, repeated-session preservation, or set-by-set round-trip. Those require additional seeded test fixtures and will be added before release. The unassigned-trainer and master-trainer cases skip until their dedicated credentials are configured. A passing test run is evidence only for the cases actually executed; skipped tests are not passes.
