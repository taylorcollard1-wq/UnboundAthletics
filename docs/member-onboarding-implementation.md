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