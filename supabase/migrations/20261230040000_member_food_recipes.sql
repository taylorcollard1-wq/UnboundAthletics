create table if not exists public.member_food_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_name text not null check (char_length(recipe_name) between 1 and 160),
  servings numeric not null check (servings > 0 and servings <= 500),
  ingredients jsonb not null default '[]'::jsonb,
  calories numeric not null default 0,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.member_food_recipes enable row level security;
create index if not exists member_food_recipes_user_created_idx on public.member_food_recipes(user_id, created_at desc);
create policy "Members manage their own food recipes" on public.member_food_recipes for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.member_food_recipes to authenticated;