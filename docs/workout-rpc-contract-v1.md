# Workout RPC contract v1

**Applied migration:** `add_versioned_weekly_workout_rpcs`  
**Supabase project:** Unbound Athletics  
**Status:** Functions created and catalog-verified; runtime tests with separate role accounts remain outstanding.

These versioned RPCs add weekly programming, explicit publishing, repeatable session logging and nested performance history without changing the legacy function signatures used by the existing UI.

## 1. Create a session plan

Function:

```sql
public.create_workout_plan_v2(
  p_client_id uuid,
  p_title text,
  p_week_start date,
  p_day_of_week smallint,
  p_session_label text,
  p_notes text,
  p_exercises jsonb,
  p_status text default 'draft'
) returns uuid
```

Example exercise payload:

```json
[
  {
    "exercise_name": "Goblet Squat",
    "sets": 3,
    "reps": "8-10",
    "prescribed_weight": 35,
    "weight_unit": "lb",
    "rest_seconds": 90,
    "coach_notes": "Controlled descent; keep the torso braced."
  },
  {
    "exercise_name": "Romanian Deadlift",
    "sets": 3,
    "reps": "10",
    "prescribed_weight": 55,
    "weight_unit": "lb",
    "rest_seconds": 120,
    "coach_notes": null
  }
]
```

Rules:
- Caller must be the assigned trainer or a master trainer.
- Weekday is 1 Monday through 7 Sunday.
- New plan status must be `draft` or `published`; default is draft.
- Session requires 1–50 exercises.
- Exercise names are required; sets, weight and rest are range-checked; weight unit is lb/kg.
- Plan and exercises are inserted atomically.
- The function returns the new plan UUID.

## 2. Publish a draft

Function:

```sql
public.publish_workout_plan_v1(p_plan_id uuid) returns void
```

Only the assigned trainer or master trainer can publish the draft. The operation changes only a draft to published. Published plans are not edited through this function; create a new plan for a revised week/session to preserve historical prescription context.

## 3. Save one performed exercise event

Function:

```sql
public.save_workout_session_v1(
  p_exercise_id uuid,
  p_completed boolean,
  p_notes text,
  p_sets jsonb,
  p_performed_at timestamptz default now()
) returns uuid
```

Example set payload:

```json
[
  {
    "set_number": 1,
    "reps_completed": 10,
    "actual_weight": 30,
    "weight_unit": "lb",
    "notes": "Felt good."
  },
  {
    "set_number": 2,
    "reps_completed": 9,
    "actual_weight": 35,
    "weight_unit": "lb",
    "notes": null
  },
  {
    "set_number": 3,
    "reps_completed": 8,
    "actual_weight": 35,
    "weight_unit": "lb",
    "notes": "Last rep was difficult."
  }
]
```

Rules:
- Member must be authenticated and must own the exercise through a published plan.
- Each call creates a new workout log event; it does not overwrite a previous session.
- Up to 50 set rows; set numbers must be unique and between 1 and 50.
- Reps must be 0–1000; actual weight must be nonnegative; units must be lb/kg.
- Parent log and child set rows are inserted in one transaction.
- The function returns the new workout log UUID.
- `p_completed` controls the completion flag and completed timestamp; `p_performed_at` records when the exercise was performed.

## 4. Retrieve plan and performance history

Function:

```sql
public.get_workout_history_v1(p_client_id uuid default null) returns jsonb
```

- Member calls with null or their own UUID and receives their published plans.
- Assigned trainer can pass an assigned member UUID.
- Master trainer can pass a member UUID.
- Trainer/master-trainer views include draft plans; member views exclude drafts.
- Each plan contains ordered exercises; each exercise contains all historical log events, and each event contains its ordered set rows.
- Logs are ordered newest first.

Top-level JSON shape:

```json
[
  {
    "plan_id": "uuid",
    "title": "Strength — Week 1",
    "week_start": "2026-12-28",
    "day_of_week": 1,
    "session_label": "Lower body A",
    "status": "published",
    "exercises": [
      {
        "exercise_id": "uuid",
        "exercise_name": "Goblet Squat",
        "sets_prescribed": 3,
        "reps_prescribed": "8-10",
        "history": [
          {
            "workout_log_id": "uuid",
            "performed_at": "2026-12-28T16:00:00Z",
            "completed": true,
            "sets": [
              {
                "set_number": 1,
                "reps_completed": 10,
                "actual_weight": 30,
                "weight_unit": "lb"
              }
            ]
          }
        ]
      }
    ]
  }
]
```

## Security and compatibility notes

- All four functions are `SECURITY INVOKER` with an empty search path.
- EXECUTE privilege for `authenticated` was verified in the database catalog.
- Table RLS remains active and is part of the access boundary.
- The two child-table SELECT policies were separately narrowed by migration `scope_workout_child_read_policies`.
- The old `save_my_workout_log` function is not suitable for repeated history: it still uses an upsert target that was removed when repeatable workout history was introduced. The new UI must call `save_workout_session_v1`.
- The old `get_my_workout_plans` function embeds only one log per exercise and should not be used for complete history.
- The old `create_workout_plan` function does not accept weekday/session fields and publishes immediately. The new weekly builder must call `create_workout_plan_v2`.
- Do not remove legacy functions until the existing frontend has migrated and compatibility is confirmed.

## Remaining verification

Before release, test using distinct accounts:
1. Member can only read their own published plan/history.
2. Assigned trainer can read assigned member drafts and history.
3. Unassigned trainer cannot read or write another trainer's client records.
4. Master trainer can read across members and create/publish plans.
5. Member cannot log against another member's exercise or an unpublished plan.
6. Repeated logging of the same exercise creates multiple independent events.
7. Set rows round-trip in order and preserve units/notes.
8. A new weekly plan does not alter historical logs or prior prescriptions.
