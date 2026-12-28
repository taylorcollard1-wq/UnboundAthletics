-- Applied to the connected Supabase project as stripe_billing_foundation.
create table if not exists private.membership_plans (
  plan_code text primary key,
  display_name text not null,
  stripe_price_id text unique,
  billing_interval text not null default 'month' check (billing_interval in ('month','year')),
  is_active boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists private.member_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  plan_code text references private.membership_plans(plan_code),
  status text not null default 'free',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  last_payment_failed_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists private.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);
alter table private.membership_plans enable row level security;
alter table private.member_subscriptions enable row level security;
alter table private.stripe_webhook_events enable row level security;
revoke all on private.membership_plans from anon, authenticated;
revoke all on private.member_subscriptions from anon, authenticated;
revoke all on private.stripe_webhook_events from anon, authenticated;
grant all on private.membership_plans to service_role;
grant all on private.member_subscriptions to service_role;
grant all on private.stripe_webhook_events to service_role;
comment on table private.membership_plans is 'Server-managed Stripe price catalog. Configure Stripe Price IDs after connecting the Stripe account.';
comment on table private.member_subscriptions is 'Server-authoritative Stripe subscription/customer mapping for each member.';
comment on table private.stripe_webhook_events is 'Deduplication ledger for verified Stripe webhook events.';
