# Frontend integration contracts v1

**Prepared:** 2026-12-28
**Status:** Implementation contract for the GitHub Vite frontend. This document does not claim these screens are implemented.

## Integration rules

- Use the existing authenticated Supabase browser client from src/lib/supabase.js.
- Never place a service-role key or other privileged secret in browser code.
- Treat database RPC authorization and RLS as the security boundary. Client-side role flags are display hints only, never authorization.
- Show loading, empty, success, and recoverable error states for every request.
- Do not optimistically claim a save succeeded before the RPC returns without an error.
- Preserve historical workout plans and logs. Create a new plan for a revised prescription rather than rewriting old history.
- Use explicit weight units on every prescribed and performed load; do not silently convert lb and kg.

## Contract A — member workout home

### Entry conditions
- User has a valid authenticated Supabase session.
- Member profile/access state has been loaded through the existing member access flow.
- If no session exists, show the sign-in screen; do not call member workout RPCs.

### Load request
Call get_workout_history_v1 with p_client_id set to null.

### Expected display
- Group plans by week_start, then day_of_week (1 Monday through 7 Sunday).
- Display title and session_label for each day.
- Display exercises in their returned order.
- For each exercise show prescribed sets, reps, weight and unit, rest, and coach notes when present.
- Member response must contain only published plans belonging to the signed-in member; this is enforced by the backend, not by filtering client-side.

### Empty and error states
- Empty: explain that no workout has been assigned yet; do not invent a plan.
- Error: show a retry action and retain no stale member data after sign-out.

## Contract B — member set logging

### User interaction
- Member opens a published session and selects an exercise.
- Render the prescribed number of set rows as a starting point, but allow the member to record the actual completed set count when the RPC validation permits it.
- Each row collects set_number, reps_completed, actual_weight, weight_unit, and optional notes.
- Collect an exercise-level completion flag and optional session notes.
- Capture performed_at at submission time unless the product later adds an explicit editable date/time control.

### Save request
Call save_workout_session_v1 with:
- p_exercise_id: selected exercise UUID.
- p_completed: true or false based on member action.
- p_notes: optional exercise-level notes.
- p_performed_at: ISO timestamp.
- p_sets: ordered array of set objects containing set_number, reps_completed, actual_weight, weight_unit, and notes.

### Success behavior
- Wait for the RPC response and retain the returned workout log UUID for diagnostics/state identity.
- Refresh get_workout_history_v1 after a successful save.
- Show the saved event with its performed date and each actual set value.
- Never update or delete an earlier event to represent a repeat workout.

## Contract C — trainer client selector and history

### Authorization
- Trainer route is available only after the server-backed trainer access check succeeds.
- Load clients only through the existing authorized assigned-client backend function.
- A trainer must not be able to select arbitrary member UUIDs from an untrusted client-side list.
- Master-trainer cross-client access must be based on the backend role check.

### Load request
After selecting an authorized client, call get_workout_history_v1 with p_client_id set to that member UUID.

### Display
- Show all plans available to the authorized trainer, including drafts where the RPC contract permits.
- Show every plan, weekday, session label, ordered exercise, and all historical workout events.
- For each historical event, show performed date, completion state, exercise notes, and every set's actual reps, load, unit, and notes.
- Keep prescribed values visually distinct from actual performed values.
- Provide a chronological view so progression can be reviewed across repeated sessions.

## Contract D — trainer weekly plan builder

### Draft creation
Call create_workout_plan_v2 with:
- p_client_id: selected authorized client UUID.
- p_title: plan/week title.
- p_week_start: date for the week.
- p_day_of_week: integer 1 through 7.
- p_session_label: day/session name such as Lower Body A.
- p_notes: optional trainer notes.
- p_status: draft.
- p_exercises: ordered array of exercise objects.

Each exercise object contains exercise_name, sets, reps, prescribed_weight, weight_unit, rest_seconds, and coach_notes. Follow the validation and range rules in workout-rpc-contract-v1.md.

### Multi-day behavior
- A weekly schedule may contain multiple separate plans, including different plans for different days.
- Each day can have its own session label and independent exercise list.
- Saving one day must not silently replace another day's plan.
- Show the entire week before publishing so the trainer can review day assignments and exercise order.

### Publish behavior
- Publish only after trainer review.
- Call publish_workout_plan_v1 with p_plan_id.
- Refresh trainer history after publication.
- Show a clear published state only after the RPC succeeds.
- For revised programming, create a new draft plan; do not mutate historical prescriptions.

## Contract E — access and failure behavior

- Unauthenticated callers cannot read or write member workout data.
- Members can read only their own published plans and history.
- Members cannot read drafts or another member's records.
- Assigned trainers can read and manage only authorized assigned-client records.
- Unassigned trainers cannot read or write another trainer's client records.
- Master-trainer capabilities must be verified through backend authorization.
- On permission errors, show an access-denied state and do not expose raw SQL, tokens, UUIDs belonging to other members, or private data.
- On network errors, offer retry without duplicating a completed save; use the returned log UUID to reconcile successful writes.

## Acceptance test mapping

| Contract | Required proof |
|---|---|
| A | Member sees own published schedule only; draft and other-member plans are absent. |
| B | Two saves for the same exercise produce two distinct history events with all set rows retained. |
| C | Assigned trainer sees complete client history; unassigned trainer is denied. |
| D | Trainer creates distinct Monday, Wednesday, and Friday plans and publishes each independently. |
| E | Unauthenticated, member, assigned-trainer, unassigned-trainer, and master-trainer cases are tested with separate accounts. |

## Known implementation boundary

The current GitHub frontend is an early landing-page and member-onboarding shell. It does not yet contain the trainer workspace or workout screens. The GitHub repository is not confirmed to mirror the separate Floot project. Reconcile the complete Floot source before replacing or merging UI code. The RPC definitions and detailed payload examples are in workout-rpc-contract-v1.md; verify runtime behavior with distinct role accounts before release.
## Current member UI implementation

`src/components/MemberWorkoutPanel.jsx` is now connected to the member account space after the starting profile is saved. It loads published plans through `get_workout_history_v1`, shows prescribed session details and returned exercise history, and records actual set reps, weight, unit, and notes through `save_workout_session_v1`. After a successful save it refreshes history. The trainer workspace and weekly plan builder are not implemented yet. Runtime verification still requires dedicated Supabase test accounts and published/draft exercise fixtures.
