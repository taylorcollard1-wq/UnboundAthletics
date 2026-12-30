create table if not exists public.member_food_logs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 logged_at timestamptz not null default now(),
 meal_type text not null default 'snack' check (meal_type in ('breakfast','lunch','dinner','snack')),
 food_name text not null check (length(btrim(food_name)) between 1 and 200),
 brand text, barcode text, serving_label text not null default '1 serving',
 servings numeric(8,2) not null default 1 check (servings > 0 and servings <= 100),
 calories numeric(10,2) not null default 0 check (calories >= 0),
 protein_g numeric(10,2) not null default 0 check (protein_g >= 0),
 carbs_g numeric(10,2) not null default 0 check (carbs_g >= 0),
 fat_g numeric(10,2) not null default 0 check (fat_g >= 0),
 source text not null default 'manual' check (source in ('open_food_facts','manual')),
 created_at timestamptz not null default now()
);
alter table public.member_food_logs enable row level security;
revoke all on public.member_food_logs from anon;
grant select,insert,update,delete on public.member_food_logs to authenticated;
drop policy if exists "Members manage own food logs" on public.member_food_logs;
create policy "Members manage own food logs" on public.member_food_logs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists member_food_logs_user_logged_idx on public.member_food_logs(user_id,logged_at desc);
