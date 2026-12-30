-- RITUALS member-owned routine, reminder, completion, and push-subscription foundation.
-- Push delivery requires a separately configured Web Push VAPID key pair and delivery worker.
create table if not exists public.member_rituals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 1000),
  category text not null default 'personal' check (category in ('movement','nutrition','hydration','recovery','supplements','mindset','personal')),
  schedule_type text not null default 'daily' check (schedule_type in ('daily','selected_days','weekly')),
  weekdays smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(weekdays) between 1 and 7),
  check (weekdays <@ array[0,1,2,3,4,5,6]::smallint[])
);
create table if not exists public.member_ritual_reminders (
  id uuid primary key default gen_random_uuid(),
  ritual_id uuid not null references public.member_rituals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_time time not null,
  timezone text not null default 'America/Chicago',
  message text not null default '' check (char_length(message) <= 240),
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (ritual_id, reminder_time, timezone)
);
create table if not exists public.member_ritual_completions (
  id uuid primary key default gen_random_uuid(),
  ritual_id uuid not null references public.member_rituals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  completed_on date not null,
  completed_at timestamptz not null default now(),
  note text not null default '' check (char_length(note) <= 500),
  unique (ritual_id, completed_on)
);
create table if not exists public.member_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (endpoint ~ '^https://'),
  p256dh text not null,
  auth_key text not null,
  user_agent text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
create index if not exists member_rituals_user_active_idx on public.member_rituals(user_id, is_active);
create index if not exists member_ritual_reminders_due_idx on public.member_ritual_reminders(user_id, is_enabled, reminder_time);
create index if not exists member_ritual_completions_user_date_idx on public.member_ritual_completions(user_id, completed_on desc);
create index if not exists member_push_subscriptions_active_idx on public.member_push_subscriptions(user_id, is_active);
alter table public.member_rituals enable row level security;
alter table public.member_ritual_reminders enable row level security;
alter table public.member_ritual_completions enable row level security;
alter table public.member_push_subscriptions enable row level security;
drop policy if exists "Members manage their own rituals" on public.member_rituals;
create policy "Members manage their own rituals" on public.member_rituals for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Members manage their own ritual reminders" on public.member_ritual_reminders;
create policy "Members manage their own ritual reminders" on public.member_ritual_reminders for all to authenticated using ((select auth.uid()) = user_id and exists (select 1 from public.member_rituals r where r.id = ritual_id and r.user_id = (select auth.uid()))) with check ((select auth.uid()) = user_id and exists (select 1 from public.member_rituals r where r.id = ritual_id and r.user_id = (select auth.uid())));
drop policy if exists "Members manage their own ritual completions" on public.member_ritual_completions;
create policy "Members manage their own ritual completions" on public.member_ritual_completions for all to authenticated using ((select auth.uid()) = user_id and exists (select 1 from public.member_rituals r where r.id = ritual_id and r.user_id = (select auth.uid()))) with check ((select auth.uid()) = user_id and exists (select 1 from public.member_rituals r where r.id = ritual_id and r.user_id = (select auth.uid())));
drop policy if exists "Members manage their own push subscriptions" on public.member_push_subscriptions;
create policy "Members manage their own push subscriptions" on public.member_push_subscriptions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.member_rituals, public.member_ritual_reminders, public.member_ritual_completions, public.member_push_subscriptions to authenticated;
