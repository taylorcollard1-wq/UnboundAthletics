create table if not exists public.member_support_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references auth.users(id) on delete cascade,
  category text not null default 'general' check (category in ('account','billing','technical','coaching','general')),
  subject text not null check (char_length(trim(subject)) between 3 and 120),
  message text not null check (char_length(trim(message)) between 10 and 5000),
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  created_at timestamptz not null default now()
);
create table if not exists public.member_client_reviews (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) between 3 and 3000),
  allow_public_display boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.member_app_reviews (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) between 3 and 3000),
  created_at timestamptz not null default now()
);
alter table public.member_support_requests enable row level security;
alter table public.member_client_reviews enable row level security;
alter table public.member_app_reviews enable row level security;
create policy "Members can submit support requests" on public.member_support_requests for insert to authenticated with check ((select auth.uid()) = member_id);
create policy "Members can view own support requests" on public.member_support_requests for select to authenticated using ((select auth.uid()) = member_id);
create policy "Master trainer can view support requests" on public.member_support_requests for select to authenticated using ((select private.has_app_role('master_trainer')));
create policy "Members can submit client reviews" on public.member_client_reviews for insert to authenticated with check ((select auth.uid()) = member_id);
create policy "Members can view own client reviews" on public.member_client_reviews for select to authenticated using ((select auth.uid()) = member_id);
create policy "Master trainer can view client reviews" on public.member_client_reviews for select to authenticated using ((select private.has_app_role('master_trainer')));
create policy "Members can submit app reviews" on public.member_app_reviews for insert to authenticated with check ((select auth.uid()) = member_id);
create policy "Members can view own app reviews" on public.member_app_reviews for select to authenticated using ((select auth.uid()) = member_id);
create policy "Master trainer can view app reviews" on public.member_app_reviews for select to authenticated using ((select private.has_app_role('master_trainer')));
grant select, insert on public.member_support_requests to authenticated;
grant select, insert on public.member_client_reviews to authenticated;
grant select, insert on public.member_app_reviews to authenticated;
