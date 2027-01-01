# Current integration audit

**Checked:** 2026-12-31  
**Scope:** Read-only comparison of the GitHub safe branch and the connected Supabase production project. No production functions, secrets, Stripe settings, DNS, or deployments were changed.

## Verified Supabase state

- Project: `aenakosqvfpkuqsuetab` (ACTIVE_HEALTHY).
- Active Edge Functions:
  - `checkout-subscription` — version 13, JWT required.
  - `stripe-webhook` — version 12, JWT not required (Stripe signature verification is performed in the function).
  - `create-billing-portal` — version 9, JWT required.
- The deployed checkout and webhook functions use `STRIPE_LIVE_SECRET_KEY`.
- The deployed checkout uses the public RPCs `get_checkout_plan(p_plan_code text)`, `get_checkout_customer(p_user_id uuid)`, and `save_checkout_customer(p_user_id uuid, p_customer_id text)`.
- The deployed webhook uses `has_stripe_webhook_event(p_event_id text)`, `get_webhook_member_id(p_customer_id text)`, `get_webhook_plan_code(p_price_id text)`, `sync_stripe_subscription(p_patch jsonb, p_paid boolean, p_access_status text)`, and `save_stripe_webhook_event(p_event_id text, p_event_type text)`.
- All eight RPCs above were confirmed present in the production database. Their current definitions are SECURITY DEFINER and therefore require a deliberate authorization review; do not revoke or change them as a blanket action because the deployed billing functions depend on them.

## GitHub branch mismatch

The GitHub branch `safe-checkout-investigation` currently contains older billing implementations:

- Checkout and billing portal read `STRIPE_SECRET_KEY`, not the deployed `STRIPE_LIVE_SECRET_KEY`.
- Checkout and webhook access `private` tables directly rather than using the deployed RPC contracts.
- The GitHub billing portal uses a hard-coded GitHub Pages CORS origin and return URL, while the deployed checkout function supports the Floot and custom-domain origins.
- Therefore, do not deploy the GitHub billing functions to production in their current state. First port the currently deployed, verified RPC-based contract and allowed-origin behavior into the branch, then test it in an isolated environment.

## Repository release blockers

- No `package-lock.json` exists on the inspected branch.
- CI currently runs `npm install`, then tests and builds. Reproducible installation requires a committed lockfile and a CI change to `npm ci`.
- A successful CI build is not proof of authentication, RLS, role separation, workout RPC, Stripe, webhook, or payment-flow correctness.

## Supabase advisor review

The current Supabase issue report includes warnings about authenticated execution of SECURITY DEFINER functions (30 affected) and multiple permissive RLS policies. These are review findings, not proof of an exploitable issue. Review each function's body, caller authorization, grants, and dependencies before changing permissions. Do not mass-revoke access or alter RLS policies during this migration audit.

## Safe next steps

1. Align the GitHub billing Edge Functions with the deployed RPC contracts and production secret names, without deploying them.
2. Add a committed lockfile and switch CI to `npm ci` on the safe branch.
3. Build isolated integration tests for checkout creation, webhook signature validation, idempotency, and subscription entitlement updates. Use test-mode credentials and test accounts only.
4. Complete member/trainer role-isolation and onboarding tests.
5. Keep the Floot production app and its webhook endpoint in place until all release gates pass and the user explicitly approves a cutover.
