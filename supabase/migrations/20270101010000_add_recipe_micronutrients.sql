alter table public.member_food_recipes
  add column if not exists micronutrients jsonb not null default '{}'::jsonb;
