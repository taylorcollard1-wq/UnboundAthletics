# Trainer backend audit — 2026-12-28

Status: read-only audit completed against the active Supabase project. No database schema, data, grants, or policies were changed.

## Scope and evidence

Inspected the five trainer workflow RPC definitions, their execute grants, and RLS policies for profiles, member access/intake, prospect activity, assignment requests, trainer assignments, and handoffs.

All five public RPCs are SECURITY INVOKER with an empty search_path and have EXECUTE granted to authenticated:
- get_trainer_prospects()
- get_prospect_activity(p_prospect_id uuid)
- log_prospect_activity(p_prospect_id uuid, p_activity_type text, p_contact_channel text, p_summary text, p_follow_up_at timestamptz, p_follow_up_status text)
- request_prospect_assignment(p_prospect_id uuid, p_requested_role text, p_reason text)
- review_prospect_assignment(p_request_id uuid, p_approve boolean, p_review_note text)

## Confirmed behavior

### Prospect feed
- get_trainer_prospects() selects active, unpaid members with a completed intake and orders newest intake first.
- It is SECURITY INVOKER, so the underlying member_access, member_intake and profiles RLS policies still apply.
- Its return shape includes sensitive intake fields (age, gender, weight, height) as well as goals. The default list UI should intentionally display only name, goal preview, membership/consent, contact and follow-up metadata. Do not expose all returned fields in the list just because the RPC supplies them.

### Contact activity
- get_prospect_activity() selects one prospect's activity, newest first. Its result includes created_by but not an author display name.
- The UI must resolve created_by to an authorized profile display_name, or show a neutral fallback such as “Trainer”; never render raw UUIDs.
- prospect_activity SELECT policy permits trainer/master-trainer staff.
- INSERT policy requires created_by = auth.uid(), staff role, an active free prospect with an intake row, and messaging_consent=true for activity_type='message'.
- Trainer UPDATE policy is limited to the trainer's own follow_up activity. Master trainers have a separate broader update policy.
- A message activity is only a logged interaction; it does not send a message.

### Assignment workflow
- Assignment request INSERT requires a staff role, requested_by = auth.uid(), pending initial status, and an eligible active free prospect.
- Request review is master-trainer-only in the function and through RLS. Approval verifies that the requester still has trainer role and enforces one active primary and one active secondary assignment.
- A primary assignment conflict explicitly requires the handoff workflow; the UI must not imply that a request is an immediate assignment.

## Performance finding

The Supabase advisor currently reports eight multiple-permissive-policy performance warnings. These are not, by themselves, evidence of an authorization bypass. Several policies are intentionally additive (for example, a user reading their own profile alongside staff access). Do not consolidate them until the intended union of access has been proven equivalent and tested. Re-run the advisor after any policy changes.

## Remaining verification before UI release

The database has no seeded application users or workflow rows in the inspected tables, so real member/trainer/master-trainer isolation tests have not yet been run. Required test accounts and cases:

1. Member cannot retrieve the trainer prospect feed or another member's intake/activity.
2. Both trainers see the same eligible prospect pool.
3. A paid, inactive, or incomplete-intake member is excluded.
4. Non-consenting prospect rejects message activity even through a direct RPC call.
5. Trainer A cannot update Trainer B's follow-up; master trainer can perform authorized review.
6. Ordinary trainer cannot approve/decline assignment requests.
7. Primary assignment conflict is rejected and requires handoff.
8. Assignment caps (one primary, one secondary) are enforced under concurrent requests.

## Next build sequence

1. Implement staff role gate and dashboard shell in Floot.
2. Wire prospect feed and detail timeline using the existing RPCs.
3. Add contact logging and follow-up filters/updates.
4. Resolve author names through authorized profile reads.
5. Add assignment request and master-trainer review screens as a separate phase.
6. Run the isolation tests with separate test accounts before release.

## Build-environment constraint

Floot's daily build-action allowance was exhausted on 2026-12-28 and its reported reset was 2026-12-29 at 16:00 UTC (10:00 AM America/Chicago). This audit and documentation commit were completed without Floot project edits.
