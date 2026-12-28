# Frontend integration readiness — workout backend

**Reviewed:** 2026-12-28  
**Repository:** `taylorcollard1-wq/UnboundAthletics`

## What is currently in the GitHub repository

The current `src/App.jsx` is a public landing page plus signup/sign-in and a free member starting-profile form. It calls:
- `get_my_member_access`
- `get_my_member_intake`
- `save_my_member_intake`

The visible app currently does not contain:
- A trainer workspace or assigned-client selector.
- A weekly workout calendar or session builder.
- Member workout schedule/session screens.
- Per-set workout logging.
- Exercise performance history or charts.
- Progress-entry UI, DEXA upload UI or progress-photo UI.
- Resource library screens.

A repository search for workout dashboard/member/trainer terms did not surface a corresponding workout UI implementation. This is consistent with the current source being an early landing-page/member-onboarding shell, not a complete copy of the earlier Floot UI work.

## Supabase client

`src/lib/supabase.js` uses `@supabase/supabase-js` and creates a browser client with session persistence, refresh and URL session detection. The project URL and publishable key are configured as fallbacks, with environment-variable overrides.

The key in this file is a publishable browser key, not a service-role secret. Keep all privileged operations behind authenticated RPCs and RLS. Never put a service-role key in frontend code or repository history.

## Safe integration sequence

### Phase 1 — member workout experience
1. Add an authenticated member route/section after login.
2. Call `get_workout_history_v1(null)` to retrieve the signed-in member's published plans.
3. Render plans by week, weekday and session label.
4. Render exercises in `exercise_order`.
5. For each exercise, collect actual reps, load, unit and notes per set.
6. Call `save_workout_session_v1` once per performed exercise event.
7. Refresh the history after a successful save and show the returned event in chronological history.

### Phase 2 — trainer experience
1. Add a trainer-only route/section and verify role from a trusted backend result; do not trust a client-side role flag.
2. Load assigned clients from the existing authorized assigned-client RPC.
3. For the selected client, call `get_workout_history_v1(clientId)`.
4. Build a weekly plan editor with day/session fields and multiple ordered exercises.
5. Call `create_workout_plan_v2` with `p_status: 'draft'`.
6. Preview the member view, then call `publish_workout_plan_v1`.
7. Create a new plan for revisions; do not rewrite historical prescriptions.

### Phase 3 — acceptance and rollout
- Exercise all four roles: member, assigned trainer, unassigned trainer and master trainer.
- Verify member cannot see drafts, other clients or unassigned trainer data.
- Verify trainer can see only assigned client records unless master trainer.
- Verify repeated sessions produce separate log IDs and retain set-level details.
- Verify a draft is hidden from member until published.
- Verify historical logs remain unchanged after new weekly programming.
- Only then retire legacy workout RPC calls.

## Integration payload examples

### Create a draft session
```js
const { data: planId, error } = await supabase.rpc("create_workout_plan_v2", {
  p_client_id: clientId,
  p_title: "Strength — Week 1",
  p_week_start: "2026-12-28",
  p_day_of_week: 1,
  p_session_label: "Lower body A",
  p_notes: "",
  p_status: "draft",
  p_exercises: [
    {
      exercise_name: "Goblet Squat",
      sets: 3,
      reps: "8-10",
      prescribed_weight: 35,
      weight_unit: "lb",
      rest_seconds: 90,
      coach_notes: "Controlled descent."
    }
  ]
});
if (error) throw error;
```

### Publish a draft
```js
const { error } = await supabase.rpc("publish_workout_plan_v1", {
  p_plan_id: planId
});
if (error) throw error;
```

### Save a performed exercise
```js
const { data: workoutLogId, error } = await supabase.rpc("save_workout_session_v1", {
  p_exercise_id: exerciseId,
  p_completed: true,
  p_notes: "Good session.",
  p_performed_at: new Date().toISOString(),
  p_sets: [
    { set_number: 1, reps_completed: 10, actual_weight: 30, weight_unit: "lb", notes: "" },
    { set_number: 2, reps_completed: 9, actual_weight: 35, weight_unit: "lb", notes: "" },
    { set_number: 3, reps_completed: 8, actual_weight: 35, weight_unit: "lb", notes: "Last rep was hard." }
  ]
});
if (error) throw error;
```

### Load a member's workout history
```js
const { data: history, error } = await supabase.rpc("get_workout_history_v1", {
  p_client_id: null
});
if (error) throw error;
```

For a trainer, pass the selected assigned client's UUID instead of null.

## Important source-of-truth note

The GitHub repository is not confirmed to be a mirror of the current Floot project. The current GitHub app source is an early landing/onboarding shell. Do not overwrite or reconstruct Floot screens from this repository without first exporting or reading the complete current Floot source. When Floot is available again, reconcile the two codebases before integrating the workout UI.
