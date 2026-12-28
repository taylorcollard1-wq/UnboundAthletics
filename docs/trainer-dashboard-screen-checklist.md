# Trainer dashboard screen-by-screen build checklist

Project: Unbound Athletics
Date: 2026-12-28
Status: Product/UI specification for the first trainer dashboard pass. This is not a claim that the screens are already implemented.

## Product principles

- Keep the interface professional, athletic, and understated, with the brand's early-2000s alternative influence in the visual system rather than in gimmicky copy.
- The coaching experience is capability-led, not appearance-led.
- Both authorized trainers share one prospect pool and one contact timeline.
- Show only information needed for the task on each screen.
- Database RLS and authenticated RPCs are the security boundary. Client-side hiding is not security.
- Every screen needs mobile layouts, loading states, error states, empty states, and accessible labels/focus behavior.

## Screen 1 — Trainer entry and dashboard shell

### Purpose
Provide a clear, role-gated entry point for trainers and master trainers.

### Display
- Unbound Athletics identity and trainer workspace navigation.
- Current staff member's display name and role.
- Navigation: Overview, Prospects, Assigned Clients, Follow-ups, Resources.
- Master-trainer-only navigation: Assignment Requests and Handoffs.

### Behavior
- Resolve the authenticated session and app role from trusted backend data.
- Only trainer and master_trainer roles can enter this workspace.
- Do not infer role from email, user-entered data, or a hard-coded user ID.
- A member without staff role stays in the member experience and cannot call staff APIs successfully.
- Provide sign-out and session-expired handling.

### Acceptance checks
- Trainer and master trainer can enter.
- Ordinary member cannot enter or retrieve staff data.
- Navigation adapts to the authorized role.
- Refreshing a protected route preserves valid session state or returns to sign-in.

## Screen 2 — Shared prospect list

### Purpose
Let both trainers triage the same eligible free-member prospects.

### List columns/cards
- Display name.
- Short goals preview.
- Membership status.
- Messaging consent indicator.
- Contact status: Never contacted / Contacted.
- Last contact date and type, if available.
- Next follow-up date/status, if available.
- Assignment summary, if authorized assignment data is available.

### Search and filters
- Search by display name.
- Contact status: all / never contacted / contacted.
- Follow-up: all / due / upcoming / none.
- Messaging consent: all / consented / not consented.
- Assignment: all / unassigned / assigned, only when assignment data is available.
- Clear filters and show a distinct filtered-empty state.

### Summary metrics
- Eligible prospects.
- Never contacted.
- Follow-ups due.
- Upcoming follow-ups.
Calculate counts from the authorized, current result set. Do not hard-code counts.

### Data and security
- Load the pool with get_trainer_prospects().
- Load contact and follow-up metadata through authorized prospect activity reads.
- Do not display age, gender, weight, height, body-fat percentage, or detailed measurements in the list.
- Never display raw UUIDs.
- Both trainers should see the same eligible pool.
- A paid, inactive, or incomplete-intake member should not appear as an active prospect.

### Acceptance checks
- Search and filters work together.
- Opening a prospect does not mark them contacted.
- Contact status changes only after persisted activity exists.
- Loading, error, no-prospects, and no-filter-results states are distinct.

## Screen 3 — Prospect detail

### Purpose
Give a trainer enough context to make an appropriate follow-up without exposing unnecessary personal information.

### Display
- Name and goals.
- Membership status and messaging-consent state.
- Intake completion date.
- Current assignment summary, if available to the caller.
- Last interaction and next follow-up.
- Contact history timeline.

### Privacy
- Do not show body measurements or weight by default in prospect detail.
- Do not expose sensitive intake fields merely because an RPC returns them.
- Show additional information only when it is relevant to an authorized coaching workflow and the member has entered that relationship.

## Screen 4 — Contact history timeline

### Purpose
Maintain one shared, chronological record of interactions.

### Timeline entry
- Activity type.
- Contact channel.
- Short summary.
- Trainer display name (resolve created_by through authorized profile data; if unavailable, show a neutral “Trainer” label).
- Created date/time in the viewer's local timezone.
- Follow-up date and status, if present.

### Activity types
- Call
- Email
- In person
- Note
- Follow-up
- Message (only when messaging consent is true)

### Behavior
- Load using get_prospect_activity(prospect_id).
- Sort newest first.
- Refresh after successful activity creation or follow-up update.
- Do not expose raw author UUIDs.
- Logging a message is not a delivery integration. Do not label it “sent” unless a real messaging provider confirms delivery.

## Screen 5 — Log an interaction

### Form fields
- Activity type (required).
- Channel (required; phone, email, in person, in app, other).
- Summary (required).
- Optional follow-up date and time.
- Follow-up status (open, completed, canceled) when a follow-up date is supplied.

### Behavior
- Submit through log_prospect_activity(prospect_id, activity_type, contact_channel, summary, follow_up_at, follow_up_status).
- Disable duplicate submission while saving.
- Preserve entered values on failure.
- Refresh timeline and prospect metadata after success.
- Hide/disable Message when consent is false; backend consent checks remain authoritative.
- Do not create an activity merely because a prospect was opened.

### Acceptance checks
- Call, email, in-person and note interactions can be saved.
- Message activity is blocked without consent, including by direct RPC.
- Successful save appears in the shared timeline with the correct author and timestamp.
- Failed save does not silently change contact status.

## Screen 6 — Follow-up queue

### Purpose
Make promised follow-ups visible and actionable.

### Sections
- Overdue: open follow-ups at or before the current time.
- Upcoming: open follow-ups after the current time.
- Completed.
- Canceled.

### Each item
- Prospect name.
- Follow-up date/time and timezone.
- Original activity summary.
- Trainer who created it.
- Current status.

### Actions
- Complete.
- Cancel.
- Open prospect detail.

### Rules
- Use the user's local timezone for display; send an ISO timestamp to the backend.
- Preserve the original contact event when status changes.
- A trainer can update only follow-ups allowed by the existing RLS policy; do not offer edits that the backend will reject.
- Show clear success/error feedback and refresh the queue after a change.

### Acceptance checks
- Overdue and upcoming items are separated correctly.
- Completed/canceled items leave the open queue but remain in history.
- Trainer A cannot update Trainer B's follow-up if policy disallows it.
- Master-trainer permissions follow the existing backend contract.

## Screen 7 — Assigned clients (first-pass link)

### Purpose
Give trainers a path from prospect conversion to active coaching.

### Display
- Assigned client name.
- Primary/secondary role.
- Assignment status.
- Link to the client's coaching workspace.

### Rules
- Use the existing assigned-client directory API.
- Do not infer assignment from a prospect request.
- A pending request is not an active assignment.
- Do not allow trainers to change primary responsibility outside the handoff workflow.

## Screen 8 — Assignment requests (later phase; master-trainer review)

### Trainer request
- Prospect.
- Requested role: primary or secondary.
- Reason.
- Submit through request_prospect_assignment(prospect_id, requested_role, reason).
- Clearly label the result “Pending review,” never “Assigned.”

### Master trainer review
- Pending requests list.
- Requesting trainer, prospect, requested role, reason, submitted date.
- Approve or decline with optional review note.
- Submit through review_prospect_assignment(request_id, approve, review_note).

### Rules
- Only master trainers can approve/decline.
- Requesting account must still have trainer role when approved.
- Enforce one active primary and one active secondary.
- Primary conflict requires handoff.
- Show backend validation errors in plain language.

## Shared UI requirements

- Mobile-first layout with readable cards and touch targets.
- Keyboard navigation and visible focus states.
- Accessible labels for form controls and status indicators that do not rely on color alone.
- Confirm destructive or irreversible actions.
- Use explicit lb/kg and local date/time formatting where relevant.
- Never store passwords or sensitive intake data in browser localStorage.
- Do not hard-code counts, user IDs, roles, membership status, or assignment state.
- Avoid duplicate requests and show saving/loading states.
- Do not expose private media through public URLs.

## Build order for Floot

1. Role-gated trainer shell.
2. Shared prospect list and filters.
3. Prospect detail and activity timeline.
4. Contact logging.
5. Follow-up queue and permitted status updates.
6. Assigned-client directory link.
7. Assignment request and master-trainer review screens.
8. Mobile, accessibility, error-state and RLS regression tests.

## Release test checklist

- [ ] Member cannot enter staff workspace or call staff RPCs.
- [ ] Both trainers see the same eligible prospects.
- [ ] Ineligible prospects are excluded.
- [ ] Opening a prospect does not create contact activity.
- [ ] Contact logs show correct author, channel, date and summary.
- [ ] Message activity is blocked without consent.
- [ ] Follow-up date/time displays in local timezone.
- [ ] Due and upcoming follow-ups are correctly separated.
- [ ] Trainers can update only follow-ups permitted by RLS.
- [ ] Assignment requests remain pending until master-trainer review.
- [ ] Primary handoff rules and assignment limits are enforced.
- [ ] No raw UUIDs or unnecessary sensitive intake details appear in the UI.
- [ ] Loading, error, empty and filtered-empty states are covered.
- [ ] Mobile and keyboard accessibility checks pass.
