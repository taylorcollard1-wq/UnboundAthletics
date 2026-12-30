-- Receipts: dated measurement snapshots, private progress photos, and DEXA report metadata.
create table public.member_receipt_measurements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  weight numeric(7,2) check (weight is null or weight > 0),
  weight_unit text check (weight_unit is null or weight_unit in ('lb','kg')),
  body_fat_percent numeric(5,2) check (body_fat_percent is null or (body_fat_percent >= 0 and body_fat_percent <= 100)),
  bust_in numeric(6,2) check (bust_in is null or bust_in > 0),
  under_bust_in numeric(6,2) check (under_bust_in is null or under_bust_in > 0),
  waist_in numeric(6,2) check (waist_in is null or waist_in > 0),
  hips_in numeric(6,2) check (hips_in is null or hips_in > 0),
  thighs_in numeric(6,2) check (thighs_in is null or thighs_in > 0),
  biceps_in numeric(6,2) check (biceps_in is null or biceps_in > 0),
  neck_in numeric(6,2) check (neck_in is null or neck_in > 0),
  calves_in numeric(6,2) check (calves_in is null or calves_in > 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint member_receipt_measurements_nonempty check (
    weight is not null or body_fat_percent is not null or bust_in is not null or
    under_bust_in is not null or waist_in is not null or hips_in is not null or
    thighs_in is not null or biceps_in is not null or neck_in is not null or
    calves_in is not null or length(trim(notes)) > 0
  )
);

create index member_receipt_measurements_client_recorded_idx
  on public.member_receipt_measurements (client_id, recorded_at desc);

create table public.member_receipt_photos (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  view_type text not null default 'other'
    check (view_type in ('front','side','back','other')),
  captured_at timestamptz not null default now(),
  note text not null default '',
  created_at timestamptz not null default now(),
  constraint member_receipt_photo_path_owner check (
    storage_path like client_id::text || '/receipts/photos/%'
  )
);

create index member_receipt_photos_client_captured_idx
  on public.member_receipt_photos (client_id, captured_at asc);

create table public.member_receipt_dexa_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  scan_date date,
  label text not null default 'DEXA report',
  uploaded_at timestamptz not null default now(),
  constraint member_receipt_dexa_path_owner check (
    storage_path like client_id::text || '/receipts/dexa/%'
  )
);

create index member_receipt_dexa_client_uploaded_idx
  on public.member_receipt_dexa_reports (client_id, uploaded_at desc);

alter table public.member_receipt_measurements enable row level security;
alter table public.member_receipt_photos enable row level security;
alter table public.member_receipt_dexa_reports enable row level security;

create policy "Members and assigned staff read receipt measurements"
  on public.member_receipt_measurements for select to authenticated
  using (
    client_id = (select auth.uid())
    or (select private.has_app_role('master_trainer'))
    or exists (
      select 1 from private.client_trainer_assignments a
      where a.client_id = member_receipt_measurements.client_id
        and a.trainer_id = (select auth.uid())
        and a.ended_at is null
    )
  );

create policy "Members create own receipt measurements"
  on public.member_receipt_measurements for insert to authenticated
  with check (client_id = (select auth.uid()));

create policy "Members update own receipt measurements"
  on public.member_receipt_measurements for update to authenticated
  using (client_id = (select auth.uid()))
  with check (client_id = (select auth.uid()));

create policy "Members delete own receipt measurements"
  on public.member_receipt_measurements for delete to authenticated
  using (client_id = (select auth.uid()));

create policy "Members and assigned staff read receipt photos"
  on public.member_receipt_photos for select to authenticated
  using (
    client_id = (select auth.uid())
    or (select private.has_app_role('master_trainer'))
    or exists (
      select 1 from private.client_trainer_assignments a
      where a.client_id = member_receipt_photos.client_id
        and a.trainer_id = (select auth.uid())
        and a.ended_at is null
    )
  );

create policy "Members create own receipt photos"
  on public.member_receipt_photos for insert to authenticated
  with check (client_id = (select auth.uid()));

create policy "Members update own receipt photos"
  on public.member_receipt_photos for update to authenticated
  using (client_id = (select auth.uid()))
  with check (client_id = (select auth.uid()));

create policy "Members delete own receipt photos"
  on public.member_receipt_photos for delete to authenticated
  using (client_id = (select auth.uid()));

create policy "Members and assigned staff read receipt DEXA reports"
  on public.member_receipt_dexa_reports for select to authenticated
  using (
    client_id = (select auth.uid())
    or (select private.has_app_role('master_trainer'))
    or exists (
      select 1 from private.client_trainer_assignments a
      where a.client_id = member_receipt_dexa_reports.client_id
        and a.trainer_id = (select auth.uid())
        and a.ended_at is null
    )
  );

create policy "Members create own receipt DEXA reports"
  on public.member_receipt_dexa_reports for insert to authenticated
  with check (client_id = (select auth.uid()));

create policy "Members update own receipt DEXA reports"
  on public.member_receipt_dexa_reports for update to authenticated
  using (client_id = (select auth.uid()))
  with check (client_id = (select auth.uid()));

create policy "Members delete own receipt DEXA reports"
  on public.member_receipt_dexa_reports for delete to authenticated
  using (client_id = (select auth.uid()));

grant select, insert, update, delete on public.member_receipt_measurements to authenticated;
grant select, insert, update, delete on public.member_receipt_photos to authenticated;
grant select, insert, update, delete on public.member_receipt_dexa_reports to authenticated;

comment on table public.member_receipt_measurements is
  'Dated member measurement snapshots for the Receipts section. All circumference values are stored in inches.';
comment on table public.member_receipt_photos is
  'Private progress photo metadata. Image bytes live in the private member-private Storage bucket.';
comment on table public.member_receipt_dexa_reports is
  'Private DEXA report metadata. PDF bytes live in the private member-coaching-files Storage bucket.';
