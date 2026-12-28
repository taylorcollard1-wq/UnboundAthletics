# Stripe billing setup — Unbound Athletics

The billing backend is deployed, but checkout is intentionally inactive until a Stripe account is connected and membership prices are created.

## Required Supabase Edge Function secrets

Set these in Supabase Dashboard → Edge Functions → Secrets:

- `STRIPE_SECRET_KEY`: Stripe test-mode secret key first (`sk_test_...`).
- `STRIPE_WEBHOOK_SECRET`: signing secret for the Stripe webhook destination (`whsec_...`).

Do not put either value in GitHub, frontend environment variables, or chat. The app's existing Supabase publishable key is browser-safe; Stripe secret keys are server-only.

## Stripe webhook destination

After creating the Stripe account, add this endpoint in test mode:

`https://aenakosqvfpkuqsuetab.supabase.co/functions/v1/stripe-webhook`

Subscribe to:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`

Copy the endpoint signing secret into the Supabase secret named `STRIPE_WEBHOOK_SECRET`.

## Create membership prices

Create the Products and recurring Prices in Stripe first. For each paid plan, insert one row into `private.membership_plans` with a unique `plan_code`, display name, Stripe Price ID, billing interval, and `is_active = true`.

Example only — replace the sample values with actual Stripe Price IDs and the final plan names:

```sql
insert into private.membership_plans
  (plan_code, display_name, stripe_price_id, billing_interval, is_active, display_order)
values
  ('monthly_coaching', 'Monthly Coaching', 'price_REPLACE_ME', 'month', true, 1);
```

The browser sends only the plan code. The server looks up the Stripe Price ID in this private catalog; it never trusts a price or amount supplied by the browser.

## Deployed functions

- `checkout-subscription` — signed-in member creates a Stripe-hosted subscription Checkout Session.
- `create-billing-portal` — signed-in member opens Stripe's hosted billing portal for their saved customer.
- `stripe-webhook` — validates Stripe's signature against the raw request body, deduplicates event IDs, retrieves the current subscription from Stripe, and updates private subscription and member-access records.

The member-facing checkout buttons and billing-management UI still need to be connected after the membership tiers and prices are finalized. Do not accept live payments until test-mode checkout, renewals, cancellation, and failed-payment access changes have been verified.
