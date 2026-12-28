# Member onboarding implementation specification

Status: implementation-ready specification; not a claim that the Floot UI is already updated.
Last reviewed: 2026-12-28

## Product intent

Unbound Athletics is capability-led, not appearance-led. The intake should help a member explain what they want their body to do, without implying that one body type is the goal.

## 1. Create account

Route: /signup

Fields:
- Email (required, valid email format)
- Password (required; use Supabase Auth password requirements and never store it in an application table)
- Confirm password (required; client-side match check only)

Primary action: Create account

Success state when email confirmation is required: “Check your email to verify your account.” Do not treat an unconfirmed account as a completed onboarding session. Provide a route back to login and a resend-confirmation action where supported.

Failure states: invalid email, weak password, password mismatch, existing account, network/service error. Show actionable, non-sensitive messages; do not reveal whether an email is registered beyond the provider's intended behavior.

## 2. Email confirmation and session

- Use Supabase Auth email/password signup.
- Configure the production Site URL and an explicit redirect allow-list for the app's confirmation route.
- After confirmation, refresh/establish the session through the Supabase client and fetch the authenticated user from Auth.
- Never accept a user ID supplied by the browser as proof of identity. Database functions and policies must derive identity from auth.uid().
- Never place service-role or secret keys in browser code.

## 3. Quick Start Intake

Route: /onboarding/quick-start. Require a valid authenticated session.

Intro copy: “Tell us what you want your body to do, not what it should look like.”

Fields:
- Name (required; store as profile display name)
- Age (required; validate against the database's existing 13–110 constraint and apply the product's age eligibility policy before launch)
- Gender (required; use only the choices approved for the product; current schema stores a non-empty text value)
- Current weight (required; positive number)
- Weight unit (lb or kg; default lb)
- Height (required; positive value in inches; present a feet/inches-friendly control if desired, convert to inches before saving)
- Goals (required free text; do not restrict goals to weight loss)

Consent:
- Terms and privacy-policy agreement must be recorded separately from marketing or trainer messaging consent.
- Messaging consent is optional and must not be inferred from terms acceptance. Preserve the existing consent timestamp/source fields.

Primary action: Save & Continue

## 4. Save behavior

- Call the existing authenticated intake RPC rather than writing directly to private tables from the browser.
- Validate required fields in the UI and again in the database function.
- Show a loading state and prevent duplicate submissions.
- On success, re-fetch the saved intake and membership state from Supabase; only then show “Saved. You’re in.”
- On failure, retain the form values in component state for retry; do not put weight, height, goals or other intake data in localStorage.
- Make submission idempotent by upserting the current user's intake record.

## 5. Completion and routing

- A member with completed quick-start intake lands on the member dashboard.
- Show membership state from the backend, not a hard-coded client label.
- Free members may access resources whose access_tier is free and which are published.
- Do not show paid-only resources or paid coaching features based only on client state.
- A user with an incomplete intake returns to the intake route after login.

## 6. Acceptance tests

1. New user can submit valid email/password and receives the configured confirmation email.
2. Unconfirmed user sees the confirmation-required state and cannot be treated as fully onboarded.
3. Confirmed user can sign in and reach quick-start intake.
4. Invalid/missing fields are rejected in the UI and by the backend.
5. Successful intake persists to the authenticated user's record and survives refresh/sign-in on another device.
6. User A cannot read or overwrite User B's intake, membership or progress records by changing request parameters.
7. Messaging consent remains independent of terms acceptance.
8. Free membership is created by the trusted signup/database workflow and cannot be upgraded to paid by client-side writes.
9. Repeated submission updates the same user's intake rather than creating duplicate records.
10. Logout clears the active session and protected routes redirect to sign-in.

## Existing backend evidence

- Supabase project: aenakosqvfpkuqsuetab (active, US East).
- Existing migration history includes signup/free membership/intake wiring, intake RPCs, consent controls, prospect workflows, workout/progress tracking and private upload bucket setup.
- Tables inspected include public.profiles, private.member_access, private.member_intake, public.paid_coaching_intakes, private.user_roles, trainer assignment/handoff tables, workout tables, progress_entries and public.member_resources.
- Row-level security is enabled on the inspected tables.
- Supabase security advisor returned no security findings at the time of review. It did return a performance warning for multiple permissive policies on eight table/action combinations; consolidate only after verifying each policy's intended access semantics.
- No Edge Functions were listed. The browser should continue using only a publishable key and RLS-protected operations; trusted billing webhooks, if added, must be server-side.

## Not yet verified

- Live signup and email delivery end-to-end.
- Actual production redirect configuration.
- End-to-end behavior still needs testing with real confirmation email and test accounts.
- End-to-end RLS behavior with separate member, trainer and master-trainer test accounts.
- Payment provider and webhook verification.

## Source and RPC audit (2026-12-28)

The GitHub source currently contains the landing page and account modal in src/App.jsx. It calls these existing authenticated RPCs:

- get_my_member_access(): returns plan_code, is_paid and membership_status.
- get_my_member_intake(): returns age_years, gender, current_weight, weight_unit, height_inches and goals.
- save_my_member_intake(p_age_years integer, p_gender text, p_current_weight numeric, p_weight_unit text, p_height_inches numeric, p_goals text): returns void.

Database inspection confirmed all three functions are SECURITY INVOKER (not SECURITY DEFINER), have an empty search_path, reject anonymous execution, and allow authenticated execution. The save function checks auth.uid(), validates required fields and upserts only the caller's intake row using auth.uid(). The client calls the same save RPC and reads the two corresponding getter RPCs.

Observed frontend gaps to address in Floot:

- Signup currently asks for display name, email and password, but has no confirm-password field.
- No password-recovery flow is present in the inspected App.jsx.
- The intake gender selector currently contains Female, Male, Transgender / transitioning, Nonbinary and Self-describe. Align it with the previously approved shorter set before release; do not add options beyond that decision.
- The intake save handler marks hasIntake true immediately after the RPC succeeds instead of re-fetching the saved row and membership before showing completion.
- The signup confirmation state tells the user to return and sign in; the actual confirmation redirect/callback path still needs end-to-end verification.
- The current account modal is a combined account/intake screen, not a separate onboarding route. This is acceptable for the prototype if incomplete intake is reliably gated after login.
- Current code passes the password directly to Supabase Auth and does not write it into application tables, which is the intended pattern.

## Tomorrow's build order

1. Read the current Floot signup, auth callback, intake and dashboard files before editing.
2. Connect the UI to the existing RPCs using their exact signatures.
3. Run typecheck and tests.
4. Test signup, confirmation, login, intake save, refresh and logout with a test account.
5. Build the shared trainer prospect list and contact-history UI after onboarding passes.

## Trainer prospect dashboard specification

Status: backend contract audited on 2026-12-28; dashboard UI is not yet implemented.

### Shared prospect feed

Call `get_trainer_prospects()` after verifying the signed-in account has the trainer or master-trainer app role. The function returns completed, active, unpaid/free members only, ordered newest intake first:

- user_id (stable prospect identifier; do not display as a raw UUID)
- display_name
- age_years, gender
- current_weight, weight_unit, height_inches, goals
- plan_code, membership_status
- messaging_consent
- completed_at

The database RLS policies currently allow trainer/master-trainer staff to read active free-member intake and access records. This implements the shared prospect pool rather than splitting prospects between trainers.

### Contact history

- Load a selected prospect's timeline with `get_prospect_activity(p_prospect_id uuid)`.
- Record an interaction with `log_prospect_activity(p_prospect_id uuid, p_activity_type text, p_contact_channel text, p_summary text, p_follow_up_at timestamptz, p_follow_up_status text)`.
- Store the interaction summary, channel, author, creation time, and follow-up fields; show the staff member who made contact and the timestamp in the UI.
- Keep contact history append-oriented. Trainers may update only their own follow-up activity; master trainers have broader administrative update access.
- Do not expose a message action when messaging_consent is false. The database insert policy also rejects activity_type='message' without consent. Logging a message is not itself a messaging delivery integration.

### Assignment and ownership

- A trainer can request primary or secondary assignment using `request_prospect_assignment(p_prospect_id uuid, p_requested_role text, p_reason text)`.
- A master trainer reviews requests with `review_prospect_assignment(p_request_id uuid, p_approve boolean, p_review_note text)`.
- Primary assignment conflicts must use the trainer handoff workflow; do not silently replace the existing primary trainer.
- The database currently limits a client to one active primary and one active secondary trainer.
- The two trainers should see the same prospect pool, with assignment shown as a separate status rather than hiding unassigned prospects.

### Dashboard layout

1. Header and role-gated navigation.
2. Summary counts: total eligible prospects, never contacted, follow-ups due, and assigned clients. Counts must be calculated from returned authorized data, not hard-coded.
3. Search and filters: name, contacted/uncontacted, messaging consent, assignment status, and follow-up due.
4. Prospect list: name, goals preview, membership state, consent state, last contact, assigned trainer(s), and next follow-up.
5. Prospect detail: intake summary and chronological contact history.
6. Contact form: interaction type, channel, concise summary, optional follow-up date/status. Message action disabled without consent.
7. Assignment request and master-trainer review queue.

### Security and behavior checks before UI release

- Role-gate dashboard routes in the UI for usability, but rely on database RLS/RPC authorization as the actual security boundary.
- Confirm all prospect and activity RPCs are executable by authenticated users only and that their invoker queries remain subject to RLS.
- Verify a normal member cannot read the prospect feed, other members' intake, prospect activity, assignment requests, or handoff records.
- Verify both trainer accounts see the same eligible prospect pool and can read the same activity timeline.
- Verify an unauthorized member cannot create activity or assignment requests.
- Verify message activity is rejected when consent is false, including direct RPC calls.
- Verify trainers can update only their own follow-up entries and master-trainer-only assignment approvals remain restricted.
- Verify a paid or inactive member disappears from the prospect pool without deleting their historical activity.
- Avoid bulk exporting sensitive intake fields; list views should show only the fields needed for triage.

### Audited backend functions

- `get_trainer_prospects()` returns the active free-member prospect set; it is SECURITY INVOKER.
- `get_prospect_activity(p_prospect_id uuid)` returns activity newest-first; it is SECURITY INVOKER.
- `log_prospect_activity(...)` inserts activity using `auth.uid()` as created_by; its RLS policy requires trainer/master-trainer role and eligible prospect membership, and checks consent for message activity.
- `request_prospect_assignment(...)` inserts a pending request with `auth.uid()` as requester; the insert policy requires staff role and an eligible free prospect.
- `review_prospect_assignment(...)` checks the master-trainer role, locks a pending request, validates trainer role and assignment limits, then records approval/decline.
- These five functions were confirmed SECURITY INVOKER. Their full definitions and RLS policy predicates were inspected directly in Supabase.

### Known UI gap

The current React `src/App.jsx` is a public landing page plus member signup/login/intake modal. It does not yet contain a trainer dashboard, staff role check, prospect list, activity timeline, assignment request flow, or handoff review UI.

## Tomorrow's build order

1. Read the current Floot signup, auth callback, intake and dashboard files before editing.
2. Connect the UI to the existing RPCs using their exact signatures.
3. Run typecheck and tests.
4. Test signup, confirmation, login, intake save, refresh and logout with a test account.
5. Build the shared trainer prospect list and contact-history UI after onboarding passes.

## Individual workout programming: database audit

Status: existing workout and progress schema audited on 2026-12-28. Dashboard/client UI is not yet implemented.

### Existing schema

`private.workout_plans` currently stores client_id, created_by, title, week_start, notes and status (draft, published, archived).

`private.workout_exercises` stores plan_id, exercise_order, exercise_name, sets, reps, prescribed_weight, weight_unit, rest_seconds and coach_notes.

`private.workout_logs` stores exercise_id, client_id, completed, actual_weight, weight_unit, reps_completed, notes, completed_at and timestamps.

`private.progress_entries` stores client_id, logged_at, weight/unit, body_fat_percent, measurements JSON, performance_notes and personal_notes.

### Important design gap discovered

The current `workout_logs` table has a UNIQUE constraint on `(exercise_id, client_id)`. That means a client can only have one log row for a given exercise across all time. There is also no dedicated workout-session/performed-at timestamp. This is insufficient for tracking repeated weekly sessions and historical performance. Do not build the final workout history UI on the assumption that multiple sessions can already be stored.

`workout_exercises` also has no day-of-week or session grouping field. A plan has a week_start date, but exercises cannot currently be grouped explicitly into Monday/Tuesday/etc. or named sessions such as Upper A / Lower A.

### Recommended schema evolution before workout UI

1. Add a `day_of_week` smallint to workout_exercises (1–7, with a documented Monday=1 convention) and optionally a `session_label` text field for labels such as Upper A or Conditioning. Existing rows can remain null until assigned.
2. Add a `performed_at` timestamptz to workout_logs, backfilled for existing rows from completed_at or created_at, then set a safe default for new logs.
3. Remove the unique constraint on `(exercise_id, client_id)` so each prescribed exercise can have multiple dated performance logs. Add an index on `(client_id, performed_at desc)` and a supporting index on `(exercise_id, client_id, performed_at desc)`.
4. Keep each log tied to its client and prescribed exercise. Ensure insert/update checks prove that the exercise belongs to a plan for that same client and that clients can log only published plans.
5. Preserve historical logs when a trainer edits or archives a plan. Prefer archiving/versioning over destructive edits to published prescriptions.
6. Decide whether each exercise log represents a whole exercise session (with actual total sets/reps/weight) or whether the product needs per-set logging. The current fields support a simple exercise-level log; per-set history would need a child `workout_log_sets` table.

### Current RLS findings

- Workout plan reads are limited to the client, master trainer, or currently assigned trainer.
- Workout plan writes are limited to master trainers and currently assigned trainers; inserted plans must set created_by to auth.uid().
- Exercise writes are limited to master trainers and trainers assigned to the plan's client. Exercise reads are reached through a plan row subject to plan RLS.
- Workout log reads are limited to the client, master trainer, or currently assigned trainer.
- Clients can insert logs only for themselves and only against exercises in their own published plans; clients can update their own logs.
- Progress entries are readable by the client, master trainer, or currently assigned trainer; clients can insert their own progress entries.
- These policies are a useful foundation, but the proposed repeated-session model needs explicit cross-client integrity tests and review of the final migration before release.

### Workout product flow

Trainer:
- Open assigned client.
- Create a weekly plan with week start, title and coaching notes.
- Add training days/sessions.
- Add exercises in order with sets, reps, prescribed load and unit, rest and coaching cues.
- Save as draft, preview as the client, then publish.
- Review completion, actual load, reps completed and client notes; use historical logs to adjust the next week.

Client:
- Open current published week.
- See sessions grouped by day and exercise order.
- Open an exercise to view prescribed sets/reps/load/rest and coach notes.
- Mark the exercise complete and record actual load, reps and notes.
- Review previous performance without overwriting earlier sessions.

### Required acceptance tests

- Trainer A can create/edit a plan for an actively assigned client; unrelated Trainer B cannot.
- Master trainer can manage plans across clients.
- Client can read published plans for themselves but cannot read draft plans or another client's plan.
- Client cannot create logs for another client or for an exercise from an unpublished plan.
- A client can log the same prescribed exercise on multiple dates and all historical logs remain available.
- Editing a plan does not rewrite or erase past performance logs.
- Plan exercises render in configured day/session and exercise order.
- Load units remain explicit (lb or kg); reps can support ranges or formats such as `8–10`.
- A client can add notes and actual performance without changing the trainer's prescribed values.
- Progress measurements, body weight and body-fat percentage remain separate fields and can be absent independently.

### Build decision

Before implementing workout screens, prepare and review a database migration for repeated logs and weekly session grouping. Do not silently change the live database until the migration has been checked against existing rows and the current client app's expected log behavior.

## Workout history and multi-day weekly plans — migration applied

Status: applied to the Supabase project on 2026-12-28 and verified by reading back the schema and RLS policies. Existing workout and progress tables contained zero rows at migration time.

Migration: `expand_weekly_workouts_and_per_set_history`.

### Changes now live

- `private.workout_plans` now has `day_of_week` (1 = Monday through 7 = Sunday) and `session_label`. Each plan is a distinct daily workout; a client can therefore have several different plans in the same week, one for each assigned training day. Existing `week_start`, `title`, `notes`, and draft/published/archived status remain.
- `private.workout_logs` now has required `performed_at`, defaulting to the current timestamp. Existing rows, if any, are backfilled from `completed_at` or `created_at`.
- Removed the former unique constraint on `(exercise_id, client_id)`, allowing the same prescribed exercise to be logged repeatedly on different workout dates.
- Added indexes for client workout history and exercise-specific performance history.
- Added `private.workout_log_sets`, with one row per performed set: set_number, reps_completed, actual_weight, weight_unit and notes. Set numbers are unique within a workout log.
- Enabled RLS on workout_log_sets. Clients can read set details through their permitted workout logs and insert/update set details only on their own logs. Trainer/master access to read is inherited through the parent workout-log RLS visibility.

### How the tracking model works

Trainer prescriptions remain on `workout_exercises`: sets, reps (text supports ranges such as `8–10`), prescribed_weight, weight_unit, rest_seconds and coach_notes.

Each time a client performs an exercise, the app creates a new `workout_logs` row with client_id, exercise_id, performed_at and completion state. It then records each actual set in `workout_log_sets`, including the actual reps and weight for that set. This preserves progression over multiple dates and allows comparisons such as set one at 65 lb for 10 reps, then later 70 lb for 10 reps.

`private.progress_entries` remains the separate longitudinal record for body weight, body-fat percentage, measurements and performance/personal notes. The existing RLS read policy allows the client, master trainer and currently assigned trainer to see the client's entries. Workout performance history is held in workout_logs plus workout_log_sets.

### Verification and remaining work

- Confirmed new columns and set table exist after migration.
- Confirmed the unique exercise/client log restriction is removed by successful migration.
- Confirmed workout_log_sets has SELECT, INSERT and UPDATE RLS policies.
- No production workout or progress rows existed at migration time, so no historic rows needed conversion.
- The React app still needs UI work to create multiple daily plans, capture each set, and render chronological progress/performance history. Database foundation is now in place; end-to-end client/trainer UI tests remain outstanding.

### Follow-up integrity hardening

Migration `tighten_workout_log_integrity_and_timestamps` was also applied. Client log updates now verify that the referenced exercise belongs to a workout plan assigned to that same client, preventing an owned log row from being repointed to another client's exercise. A before-update trigger now refreshes workout_log_sets.updated_at automatically.

## Resource and recipe library — database audit and media foundation

Status: audited and resource-media migration applied on 2026-12-28. The `public.member_resources` table contained zero rows when audited.

### Existing resource record

`public.member_resources` already stores title, category, summary, written_content, video_url, access_tier (`free` or `paid`), is_published, created_by and timestamps. Categories are constrained to training, nutrition, recipe, recovery and education. Existing read RLS exposes only published free resources or published paid resources to active paid members. Staff can manage resource records subject to the existing policy and creator check.

### Resource library additions now live

Migration: `add_private_resource_video_library`.

- Added `content_tags` (text array), `thumbnail_path`, `duration_seconds` and `display_order` to member_resources.
- Created private Storage bucket `resource-library`, with a 100 MiB per-file limit and allowed MP4, WebM, QuickTime, JPEG, PNG and WebP MIME types.
- Added Storage RLS: trainers/master trainers can upload media into a resource's UUID folder when they created that resource; staff can update/delete their own resource media; resource media can be read by staff or by members entitled to the corresponding published resource (free member access for free resources, active paid membership for paid resources).
- Bucket is private; client UI must use authenticated access or short-lived signed URLs. Do not create public URLs or expose paid media through public hosting.

### Recommended resource authoring workflow

1. Trainer creates a resource record with title, category, summary, tags and access tier.
2. Trainer adds written_content for recipes and educational material. Recipe entries should have ingredients, quantities, preparation steps and optional nutrition information in the written content.
3. Trainer uploads the video to `resource-library/<resource_uuid>/<filename>` and stores the resulting object path in `video_url` (or a future dedicated storage_path field). Store an optional thumbnail object path in thumbnail_path and duration in seconds.
4. Trainer previews the resource, then publishes it. Draft/unpublished resources must not be visible to members.
5. Free members see published free resources. Active paid members see published free and paid resources. Staff can preview both tiers.

### Important implementation notes

- `video_url` currently has an HTTPS-only check. For private Storage objects, store a durable object path such as `<resource_uuid>/video.mp4` in this field, not a temporary signed URL. The UI should request a fresh signed URL at playback time. The existing HTTPS check therefore needs to be relaxed or a dedicated `media_storage_path` column added before using this convention; the safer UI implementation is to add a dedicated path column rather than storing signed URLs.
- Resource video playback and upload UI are not yet implemented.
- The 100 MiB limit is a bucket configuration, not a guarantee that every large video upload will be accepted by the project's current plan or client upload mode. Large videos may need resumable uploads or external video hosting/transcoding.
- Recipe-specific structured ingredient/step tables have not been added. The current written_content field can support formatted recipe text for the first release; structured ingredients and nutrition panels can be introduced later if needed.

### Acceptance tests

- Unpublished resources are not visible to members.
- Free members can access published free resources but cannot access paid resources.
- Active paid members can access published free and paid resources.
- Unauthenticated users cannot read private resource media.
- Trainers/master trainers can upload media only within the resource folder they are authorized to manage.
- A member cannot guess another resource's object path and retrieve paid media without passing resource entitlement checks.
- Signed media URLs are short-lived and are generated only after the same entitlement check.
- Resource listing supports category, tags, title search and display_order.
- Recipe detail pages present written ingredients and steps even when video playback is unavailable.

### Private media path field correction

Migration `separate_private_resource_media_paths` was applied after the audit. `public.member_resources.media_storage_path` is now the durable object-path field for private uploaded videos. Keep `video_url` for external HTTPS video links; do not put temporary signed URLs in either database field. The UI should generate short-lived signed URLs from media_storage_path after entitlement is established.

## Trainer dashboard first-pass UI contract — 2026-12-28

Status: implementation contract documented; Floot UI edits are blocked by the daily build-action allowance until 2026-12-29 10:00 America/Chicago. No trainer dashboard screen is claimed as implemented.

### Scope selected

The first trainer dashboard pass includes the shared prospect list, contact logging, and follow-up tracking. Assignment requests and master-trainer review remain visible as a later dashboard phase; the existing backend functions are already present.

### Staff entry and authorization

- On app startup or navigation, load the authenticated session and resolve the caller's staff role through the existing role-gated access contract.
- Only users with trainer or master_trainer roles may enter the trainer dashboard. Members should see the member experience, not a hidden-but-accessible staff screen.
- UI gating is for navigation only. Database RLS and the existing invoker RPCs remain the security boundary.
- Do not hard-code trainer user IDs or infer staff status from email addresses.

### Prospect list

- Load the shared pool with `get_trainer_prospects()`.
- Show prospect name, goal preview, membership status, messaging-consent state, last-contact timestamp, and next follow-up when present.
- Search by display name and filter by never-contacted/contacted, consent, follow-up due, and assignment state where assignment data is available.
- Summary counts (eligible prospects, never contacted, follow-ups due) must be derived from the currently authorized result set; do not use seeded or hard-coded numbers.
- Never display raw UUIDs. Keep age, gender, weight and height out of the default list; show only the minimum intake detail needed in the selected prospect view.
- Empty, loading, error, and no-results states must be distinct.

### Prospect detail and contact history

- On selection, call `get_prospect_activity(p_prospect_id uuid)` and render a newest-first timeline.
- Each timeline entry displays activity type, channel, summary, author identity, created timestamp, and follow-up state/date when present. Resolve author names from authorized profile data; never show raw author UUIDs.
- Contact form fields: activity type (call, email, in_person, note, follow_up, message), channel (phone, email, in_person, in_app, other), required summary, optional follow-up date/time, and follow-up status (open, completed, canceled).
- Submit through `log_prospect_activity(p_prospect_id, p_activity_type, p_contact_channel, p_summary, p_follow_up_at, p_follow_up_status)` and refresh the timeline after success.
- A message activity is not a message-delivery feature. Hide/disable message activity when messaging consent is false, and retain the backend consent rejection as the authoritative check.
- Do not silently mark a prospect as contacted merely because the detail panel was opened. Contact status derives from persisted activity.

### Follow-up workflow

- A follow-up is an activity with `follow_up_at` and `follow_up_status`; the canonical states are open, completed, and canceled.
- The dashboard's due queue includes open follow-ups at or before the current time. Upcoming follow-ups remain separate from overdue items.
- Completing or canceling a follow-up updates only an activity the current trainer is authorized to update. The UI must not offer edits to another trainer's follow-up if the database policy disallows them.
- Keep the original contact event in the timeline; completion changes the follow-up state, not the historical fact that contact occurred.
- Use the user's local timezone for display and convert to an ISO timestamp for the RPC. Make timezone explicit in the date/time control.

### Assignment preview

- Show current primary/secondary trainer assignment when authorized assignment data is available.
- A trainer may request an assignment with `request_prospect_assignment(p_prospect_id, p_requested_role, p_reason)`; do not present the request as an immediate assignment.
- Master-trainer approvals use `review_prospect_assignment(p_request_id, p_approve, p_review_note)`. Keep this approval queue for the next dashboard phase unless the role-gated assignment data is already available in the existing app API.
- Do not replace an existing primary trainer outside the handoff workflow.

### Acceptance checks for this UI pass

1. A member cannot enter the trainer dashboard or retrieve the shared prospect feed.
2. Both authorized trainers see the same eligible free-member prospect pool.
3. A prospect with no persisted activity is labeled never contacted; opening the prospect does not change that status.
4. A trainer can log a call, email, in-person contact, or note and see it in the refreshed timeline.
5. Message activity is unavailable without messaging consent and is rejected by the backend if called directly.
6. A trainer can create a follow-up with a date/time and open status.
7. Due and upcoming follow-ups are separated correctly using the current local time and timezone.
8. A trainer can complete or cancel only follow-ups permitted by the existing RLS policy.
9. A paid, inactive, or otherwise ineligible account no longer appears in the active prospect pool, while historical activity remains retained.
10. Loading, error, empty, and filtered-empty states are usable on mobile.

### Current backend warning

Supabase's current performance checks report eight multiple-permissive-policy warnings. These are performance warnings, not a finding that access is open. Do not consolidate policies blindly: verify the union of intended access for each table/action before changing them. Re-run the advisor after any policy migration.
