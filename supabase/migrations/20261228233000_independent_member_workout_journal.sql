-- Independent workout journal for all authenticated members.
-- Trainer read access is restricted to assigned clients or Master Trainers.
create table if not exists private.self_workout_sessions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 160),
  performed_at timestamptz not null default now(),
  notes text,
  created_at timestamptz not null default now()
);
create table if not exists private.self_workout_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references private.self_workout_sessions(id) on delete cascade,
  exercise_order integer not null check (exercise_order > 0),
  exercise_name text not null check (length(btrim(exercise_name)) between 1 and 160),
  unique(session_id, exercise_order)
);
create table if not exists private.self_workout_sets (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references private.self_workout_exercises(id) on delete cascade,
  set_number integer not null check (set_number > 0),
  reps_completed integer not null check (reps_completed between 0 and 1000),
  actual_weight numeric(10,2) not null check (actual_weight >= 0),
  weight_unit text not null check (weight_unit in ('lb','kg')),
  notes text,
  unique(exercise_id, set_number)
);
alter table private.self_workout_sessions enable row level security;
alter table private.self_workout_exercises enable row level security;
alter table private.self_workout_sets enable row level security;
revoke all on private.self_workout_sessions, private.self_workout_exercises, private.self_workout_sets from anon, authenticated;

create or replace function public.save_self_workout_session_v1(
 p_title text, p_notes text default null, p_performed_at timestamptz default now(), p_exercises jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid := (select auth.uid()); v_session uuid; v_ex jsonb; v_exid uuid; v_i integer:=0; v_set jsonb; v_j integer;
begin
 if v_actor is null then raise exception 'Authentication required.'; end if;
 if p_title is null or length(btrim(p_title)) not between 1 and 160 then raise exception 'Enter a workout name.'; end if;
 if jsonb_typeof(coalesce(p_exercises,'[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_exercises,'[]'::jsonb)) < 1 or jsonb_array_length(p_exercises)>40 then raise exception 'Add between 1 and 40 exercises.'; end if;
 insert into private.self_workout_sessions(client_id,title,notes,performed_at)
 values(v_actor,btrim(p_title),nullif(btrim(p_notes),''),coalesce(p_performed_at,now())) returning id into v_session;
 for v_ex in select value from jsonb_array_elements(p_exercises) loop
   v_i:=v_i+1;
   if nullif(btrim(v_ex->>'exercise_name'),'') is null then raise exception 'Every exercise needs a name.'; end if;
   insert into private.self_workout_exercises(session_id,exercise_order,exercise_name)
   values(v_session,v_i,btrim(v_ex->>'exercise_name')) returning id into v_exid;
   if jsonb_typeof(coalesce(v_ex->'sets','[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(v_ex->'sets','[]'::jsonb)) < 1 or jsonb_array_length(v_ex->'sets')>50 then raise exception 'Each exercise needs between 1 and 50 sets.'; end if;
   v_j:=0;
   for v_set in select value from jsonb_array_elements(v_ex->'sets') loop
     v_j:=v_j+1;
     if coalesce(v_set->>'reps_completed','') !~ '^[0-9]{1,4}$'
       or coalesce(v_set->>'actual_weight','') !~ '^[0-9]+([.][0-9]{1,2})?$'
       or coalesce(v_set->>'weight_unit','') not in ('lb','kg') then raise exception 'Enter valid reps, weight, and lb or kg for every set.'; end if;
     insert into private.self_workout_sets(exercise_id,set_number,reps_completed,actual_weight,weight_unit,notes)
     values(v_exid,v_j,(v_set->>'reps_completed')::integer,(v_set->>'actual_weight')::numeric,v_set->>'weight_unit',nullif(btrim(v_set->>'notes'),''));
   end loop;
 end loop;
 return v_session;
end; $$;

create or replace function public.get_my_self_workout_history_v1()
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid := (select auth.uid()); v_result jsonb;
begin
 if v_actor is null then raise exception 'Authentication required.'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'session_id',s.id,'title',s.title,'performed_at',s.performed_at,'notes',s.notes,
  'exercises',coalesce((select jsonb_agg(jsonb_build_object(
    'exercise_name',e.exercise_name,'sets',coalesce((select jsonb_agg(jsonb_build_object(
      'set_number',st.set_number,'reps_completed',st.reps_completed,'actual_weight',st.actual_weight,'weight_unit',st.weight_unit,'notes',st.notes
    ) order by st.set_number) from private.self_workout_sets st where st.exercise_id=e.id),'[]'::jsonb)
  ) order by e.exercise_order) from private.self_workout_exercises e where e.session_id=s.id),'[]'::jsonb)
 ) order by s.performed_at desc),'[]'::jsonb) into v_result
 from private.self_workout_sessions s where s.client_id=v_actor;
 return v_result;
end; $$;

create or replace function public.get_trainer_self_workout_history_v1(p_client_id uuid)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid := (select auth.uid()); v_result jsonb;
begin
 if v_actor is null then raise exception 'Authentication required.'; end if;
 if not ((select private.has_app_role('master_trainer')) or ((select private.has_app_role('trainer')) and exists(select 1 from private.client_trainer_assignments a where a.client_id=p_client_id and a.trainer_id=v_actor and a.ended_at is null))) then
  raise exception 'Only the assigned trainer or Master Trainer can view this member history.';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'session_id',s.id,'title',s.title,'performed_at',s.performed_at,'notes',s.notes,
  'exercises',coalesce((select jsonb_agg(jsonb_build_object(
    'exercise_name',e.exercise_name,'sets',coalesce((select jsonb_agg(jsonb_build_object(
      'set_number',st.set_number,'reps_completed',st.reps_completed,'actual_weight',st.actual_weight,'weight_unit',st.weight_unit,'notes',st.notes
    ) order by st.set_number) from private.self_workout_sets st where st.exercise_id=e.id),'[]'::jsonb)
  ) order by e.exercise_order) from private.self_workout_exercises e where e.session_id=s.id),'[]'::jsonb)
 ) order by s.performed_at desc),'[]'::jsonb) into v_result
 from private.self_workout_sessions s where s.client_id=p_client_id;
 return v_result;
end; $$;
revoke all on function public.save_self_workout_session_v1(text,text,timestamptz,jsonb) from public,anon;
revoke all on function public.get_my_self_workout_history_v1() from public,anon;
revoke all on function public.get_trainer_self_workout_history_v1(uuid) from public,anon;
grant execute on function public.save_self_workout_session_v1(text,text,timestamptz,jsonb) to authenticated;
grant execute on function public.get_my_self_workout_history_v1() to authenticated;
grant execute on function public.get_trainer_self_workout_history_v1(uuid) to authenticated;
