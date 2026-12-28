# Workout programming and performance history — backend audit

**Audit date:** 2026-12-28  
**Project:** Unbound Athletics  
**Scope:** Read-only inspection of workout/progress schema and RPCs, followed by a narrowly scoped RLS correction.

## Executive summary

The database has a useful foundation for weekly programming and per-set performance history: workout plans support a weekday and session label, workout logs have a performed timestamp, and a child table stores individual set results. However, the current public RPCs do not yet use those capabilities consistently.

Two child-table SELECT policies were materially too broad. They allowed any authenticated account to read exercise rows or set rows whenever the parent row existed, without verifying that the caller was the member, an assigned trainer, or a master trainer. Those policies were corrected in migration `scope_workout_child_read_policies` and verified in the policy catalog.

Three API mismatches remain and should be addressed before the workout UI relies on these RPCs:
1. `create_workout_plan` does not accept or save `day_of_week` or `session_label`, even though the columns exist. It publishes every plan immediately.
2. `save_my_workout_log` still uses `ON CONFLICT (exercise_id, client_id)`, but the prior history migration removed the unique constraint on those columns to permit repeated sessions. The current upsert can therefore fail because there is no matching unique constraint.
3. `get_my_workout_plans` embeds one log per exercise using a scalar subquery. Once repeated logs exist, that subquery can return multiple rows and fail; it also omits the set-level history and performed timestamp.

Do not build the complete weekly workout experience on top of these three legacy RPC behaviors.

## Existing data model confirmed

- `private.workout_plans`: client, creator, title, week start, notes, status, `day_of_week` (1 Monday–7 Sunday), `session_label`.
- `private.workout_exercises`: ordered exercises, sets, reps, prescribed weight/unit, rest seconds, coach notes.
- `private.workout_logs`: one row per performed exercise event, completion state, legacy summary fields, `performed_at`.
- `private.workout_log_sets`: child rows with set number, completed reps, actual weight/unit and notes; unique per workout log and set number.
- `private.progress_entries`: dated body-weight, body-fat percentage, measurements JSON, performance notes and personal notes.
- RLS is enabled on all five tables.
- Authenticated has table SELECT and the relevant insert/update grants; RLS therefore materially controls visibility.

## Security correction applied

### Before
- `workout_exercises_read_involved` only checked that a parent plan existed. It did not correlate the plan to the caller's identity or trainer assignment.
- `workout_log_sets_read_involved` only checked that a parent workout log existed. It did not check member ownership or trainer assignment.

### After
Both policies now require one of:
- The caller is the member whose plan/log owns the row.
- The caller has the `master_trainer` role.
- The caller has the `trainer` role and an active assignment to that member.

Migration: `scope_workout_child_read_policies`  
Verification: queried `pg_policies` after migration and confirmed both predicates include the ownership/role/active-assignment checks.

This is a policy-catalog verification, not a full multi-account isolation test. Test with separate member, assigned trainer, unassigned trainer, and master-trainer accounts before launch.

## RPC contract gaps and recommended replacement

### 1. Weekly plan creation

Current RPC: `create_workout_plan(p_client_id, p_title, p_week_start, p_notes, p_exercises)`

Current behavior:
- Checks assigned trainer or master trainer.
- Creates a published plan.
- Creates multiple ordered exercises.
- Does not populate weekday/session label.
- Has no draft/publish lifecycle.

Recommended contract:
- Add a versioned RPC rather than silently changing the existing UI contract.
- Accept client ID, title, week start, weekday (1–7), session label, notes, status, and a JSON array of exercises.
- Validate all exercise fields and array shape before inserting.
- Create the plan and all exercise rows in one transaction.
- Default new plans to draft; publish explicitly after trainer review.
- Preserve previously published plans and historical logs when a future week is edited. Prefer creating a new plan/version rather than mutating exercise rows that have historical logs.

### 2. Per-set workout logging

Current RPC: `save_my_workout_log(p_exercise_id, p_completed, p_actual_weight, p_weight_unit, p_reps_completed, p_notes)`

Current behavior is incompatible with repeated workout history because it still expects a unique exercise/member pair. It also does not write `workout_log_sets`.

Recommended contract:
- Add a new session logging RPC that creates one workout log event for an exercise occurrence, with `performed_at`, completion and overall notes.
- Accept a JSON array of sets, each with set number, reps completed, actual weight, weight unit and notes.
- Validate set numbers, reps, nonnegative weight, supported units, and ownership against a published plan belonging to the authenticated member.
- Insert the parent log and child set rows atomically.
- Return the new workout log ID.
- If editing an existing session is required, accept the log ID and verify it belongs to the authenticated member; do not identify a session only by exercise ID.
- Keep the legacy RPC until the client UI has migrated, but repair or deprecate it deliberately. Do not leave an RPC whose upsert references a nonexistent unique constraint.

### 3. Workout and performance history retrieval

Current RPC: `get_my_workout_plans(p_client_id)`

Current behavior:
- Returns plan and exercise data.
- Embeds one legacy log per exercise through a scalar subquery.
- Does not return all repeated performance events, performed timestamps or set rows.
- The optional client ID must be protected by RLS and/or explicit authorization; do not rely on a UI filter for privacy.

Recommended read model:
- Return plans and ordered exercises separately or return a nested JSON structure with a logs array per exercise.
- Include every log ordered by `performed_at` descending.
- Include each log's set rows ordered by `set_number`.
- For trainer access, verify active assignment or master-trainer role.
- For member access, return only the caller's own data.
- Keep historical prescriptions and actual results distinct so editing a new week's plan never rewrites past performance.

## Screen-by-screen product requirements

### Trainer: client workout overview
- Select an assigned client.
- Show current week and previous/next week navigation.
- Show each weekday and all sessions for that day.
- Distinguish draft, published and archived plans.
- Show completion status without implying that an incomplete workout is a failure.

### Trainer: weekly program builder
- Create multiple sessions across Monday–Sunday.
- Add, remove, reorder and duplicate exercises within a session.
- Per exercise: name, prescribed sets, rep target/range, load and unit, rest, and coaching cues.
- Save as draft, preview member view, then publish.
- Duplicate a prior week into a new week without changing the source week.
- Editing a future plan must not mutate completed workout history.

### Member: workout schedule
- See the current week's sessions in day order.
- Open a session to view prescribed exercises, sets, reps, weight, rest and coach notes.
- Record actual reps and weight for each set, plus optional set notes.
- Mark the session/exercise complete or leave it partially completed.
- Reopen prior sessions in read-only history.

### Trainer: performance history
- Filter by client, exercise and date range.
- Show each performed session with date, prescribed target, actual set-by-set reps/load, completion and notes.
- Compare the same exercise across sessions to assess progression.
- Preserve units (lb/kg) and avoid silently converting or mixing them.
- Show missing data as missing, not zero.

### Member: body and progress history
- Keep body weight, body-fat percentage, measurements, performance notes and personal notes as distinct fields.
- Display chronological entries and trends.
- DEXA reports and progress photos should remain private storage objects with entitlement checks; never expose permanent public URLs.

## Acceptance tests before UI integration

1. A member can only read their own plans, exercises, workout logs, set rows and progress entries.
2. An assigned trainer can read the assigned member's records; an unassigned trainer cannot.
3. A master trainer can read records across members according to role policy.
4. A trainer cannot create a plan for an unassigned member.
5. One week can contain multiple days and multiple sessions per day.
6. A session can contain multiple ordered exercises.
7. Publishing a plan makes it visible to the member; a draft remains trainer-only.
8. Repeating the same exercise on multiple dates creates distinct workout log events.
9. One workout log can store multiple uniquely numbered set rows.
10. Editing a future plan does not alter historical performance.
11. A member cannot write a log against another member's exercise or an unpublished plan.
12. Unit validation accepts only lb/kg and preserves the unit on every set.
13. History retrieval returns all prior sessions and set rows without scalar-subquery errors.
14. Progress entries remain private to the member, assigned trainer and master trainer.

## Current status

- **Database foundation:** present.
- **Child-table read-policy correction:** applied and catalog-verified.
- **Weekly builder RPC:** incomplete; legacy RPC does not save weekday/session label.
- **Per-set logging RPC:** incomplete; legacy upsert is incompatible with repeated history and does not save set rows.
- **Complete history RPC:** incomplete; current scalar subquery cannot safely represent repeated logs.
- **UI implementation and multi-account acceptance tests:** outstanding.
