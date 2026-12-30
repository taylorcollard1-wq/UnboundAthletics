-- RITUALS push delivery queue and one-minute scheduler.
-- Private VAPID signing key and internal scheduler token live only in Supabase Vault.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table if not exists public.member_ritual_delivery_log (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.member_ritual_reminders(id) on delete cascade,
  ritual_id uuid not null references public.member_rituals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_local timestamp without time zone not null,
  status text not null default 'pending' check (status in ('pending','sent','failed')),
  provider_status text,
  error_message text not null default '',
  attempted_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reminder_id, scheduled_local)
);
create index if not exists member_ritual_delivery_due_idx
  on public.member_ritual_delivery_log(status, scheduled_local);
alter table public.member_ritual_delivery_log enable row level security;
drop policy if exists "Members read their own ritual delivery history" on public.member_ritual_delivery_log;
create policy "Members read their own ritual delivery history"
  on public.member_ritual_delivery_log for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.member_ritual_delivery_log from anon, authenticated;
grant select on public.member_ritual_delivery_log to authenticated;

select cron.schedule(
  'ritual-push-every-minute',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'ritual_project_url') || '/functions/v1/ritual-push-worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'ritual_publishable_key'),
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ritual_cron_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 10000
    );
  $job$
);
