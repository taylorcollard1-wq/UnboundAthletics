# Unbound Athletics

React + Vite prototype for Unbound Athletics, connected to the existing Supabase project.

## Product direction

Built around capability, not appearance. Professional and athletic with a restrained early-2000s alternative-rock influence: dark surfaces, industrial typography, muted neutrals, and a sharp acid accent. Avoid cheesy fitness slogans and body-shaming transformation language.

## Connected now

- Supabase Auth email/password signup, login, session persistence/refresh, and sign-out
- Signup trigger creates a profile and active free membership
- Member dashboard reads the signed-in user's membership status
- Required free-member intake: age, gender, current weight/unit, height, and goals
- Intake writes/read go through authenticated Postgres RPC functions with RLS-backed ownership
- Supabase project: `aenakosqvfpkuqsuetab` (US East)

## Run locally

```bash
npm install
npm run dev
```

The Supabase URL and publishable key are configured in `src/lib/supabase.js` with optional Vite environment-variable overrides. The publishable key is intended for browser use. Never add a Supabase service-role/secret key to frontend code.

## Existing backend foundation

The connected Supabase database already contains profiles, free-member access/intake, paid coaching intake, trainer roles, trainer/client assignments, prospect activity history, prospect assignment requests, and trainer handoffs. These tables use row-level security. Trainer/prospect workflows still need their dashboard UI and complete data operations.

## Still to build

- Trainer dashboards and prospect list UI, with shared trainer visibility and contact history
- Paid subscription checkout and trusted billing webhook; do not grant paid status from client code
- Individual workout plans, exercise completion/notes, progress logs and secure file uploads
- Recipe video library and written recipes
- Production hosting and domain configuration
- Automated tests and a committed dependency lockfile

## Security notes

The browser uses only the Supabase publishable key. Passwords are handled by Supabase Auth, and the client SDK manages session persistence and token refresh. Authorization belongs in database RLS policies; no service-role key is used in the browser. Do not treat user-editable metadata as a source of trainer roles.
