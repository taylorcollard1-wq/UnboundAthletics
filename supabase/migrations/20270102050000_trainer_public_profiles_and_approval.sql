-- Public trainer profiles with Master Trainer approval before publication.
create table if not exists public.trainer_public_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  bio text not null check (char_length(btrim(bio)) between 80 and 1600),
  photo_path text not null check (char_length(btrim(photo_path)) between 1 and 512),
  status text not null default 'pending'
    check (status in ('pending','changes_requested','approved')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  review_note text not null default '',
  confidentiality_signature text not null check (char_length(confidentiality_signature) between 100 and 200000),
  confidentiality_signed_date date not null,
  confidentiality_signed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trainer_public_profiles_path_owner check (split_part(photo_path,'/',1)=user_id::text)
);
alter table public.trainer_public_profiles enable row level security;
revoke all on public.trainer_public_profiles from anon, authenticated;
grant select, insert, update on public.trainer_public_profiles to authenticated;
drop policy if exists trainer_public_profiles_public_approved_read on public.trainer_public_profiles;
drop policy if exists trainer_public_profiles_owner_read on public.trainer_public_profiles;
create policy trainer_public_profiles_owner_read on public.trainer_public_profiles
  for select to authenticated using (
    user_id=(select auth.uid()) and
    (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
  );
drop policy if exists trainer_public_profiles_master_read on public.trainer_public_profiles;
create policy trainer_public_profiles_master_read on public.trainer_public_profiles
  for select to authenticated using (private.has_app_role('master_trainer'));
drop policy if exists trainer_public_profiles_owner_insert on public.trainer_public_profiles;
create policy trainer_public_profiles_owner_insert on public.trainer_public_profiles
  for insert to authenticated with check (
    user_id=(select auth.uid()) and status='pending' and
    (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
  );
drop policy if exists trainer_public_profiles_owner_update on public.trainer_public_profiles;
create policy trainer_public_profiles_owner_update on public.trainer_public_profiles
  for update to authenticated using (
    user_id=(select auth.uid()) and status='changes_requested' and
    (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
  ) with check (
    user_id=(select auth.uid()) and status='pending' and
    (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
  );
drop policy if exists trainer_public_profiles_master_update on public.trainer_public_profiles;
create policy trainer_public_profiles_master_update on public.trainer_public_profiles
  for update to authenticated using (private.has_app_role('master_trainer'))
  with check (private.has_app_role('master_trainer'));

create or replace function public.get_public_trainer_profiles()
returns table(user_id uuid, display_name text, bio text, photo_path text)
language sql
security definer
set search_path=public,pg_temp
as $$
  select p.user_id,p.display_name,p.bio,p.photo_path
  from public.trainer_public_profiles p
  where p.status='approved'
  order by p.display_name;
$$;
revoke all on function public.get_public_trainer_profiles() from public;
grant execute on function public.get_public_trainer_profiles() to anon,authenticated;

create or replace function private.guard_trainer_public_profile()
returns trigger language plpgsql set search_path=public,private as $$
begin
  if (select private.has_app_role('master_trainer')) then
    new.updated_at := now();
    return new;
  end if;
  if auth.uid() is null or new.user_id <> auth.uid()
     or not (select private.has_app_role('trainer')) then
    raise exception 'Trainer profile access required.' using errcode='42501';
  end if;
  if tg_op='UPDATE' then
    if old.status <> 'changes_requested' or new.status <> 'pending' then
      raise exception 'Only a trainer profile returned for changes can be resubmitted.' using errcode='42501';
    end if;
    new.reviewed_at := old.reviewed_at;
    new.reviewed_by := old.reviewed_by;
    new.review_note := old.review_note;
  elsif tg_op='INSERT' then
    if new.status <> 'pending' then
      raise exception 'Trainer profiles must be submitted for review.' using errcode='42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists trainer_public_profile_guard on public.trainer_public_profiles;
create trigger trainer_public_profile_guard before insert or update on public.trainer_public_profiles
for each row execute function private.guard_trainer_public_profile();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('trainer-public-profiles','trainer-public-profiles',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists trainer_public_profile_photo_insert on storage.objects;
create policy trainer_public_profile_photo_insert on storage.objects
for insert to authenticated with check (
  bucket_id='trainer-public-profiles'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
);
drop policy if exists trainer_public_profile_photo_update on storage.objects;
create policy trainer_public_profile_photo_update on storage.objects
for update to authenticated using (
  bucket_id='trainer-public-profiles'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
) with check (
  bucket_id='trainer-public-profiles'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and (private.has_app_role('trainer') or private.has_app_role('master_trainer'))
);
