-- Branded tier-specific resource access and trainer-program enforcement.
alter table public.member_resources drop constraint if exists member_resources_access_tier_check;
alter table public.member_resources add constraint member_resources_access_tier_check
 check (access_tier = any(array['free','paid','breakthrough','rebellion','unleashed']::text[]));

create or replace function public.get_member_resources()
 returns table(id uuid,title text,category text,summary text,written_content text,video_url text,access_tier text,created_at timestamptz,author_name text,recipe_servings integer,prep_minutes integer,cook_minutes integer,ingredients jsonb,instructions jsonb,nutrition_per_serving jsonb,media_storage_path text)
 language sql stable security definer set search_path='' as $$
 with member_level as (
   select case
     when not coalesce(m.is_paid,false) or m.membership_status <> 'active' then 0
     when lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('elite','unleashed') then 3
     when lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('plus','rebellion') then 2
     when lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('starter','breakthrough') then 1
     else 1 end as rank
   from (select (select auth.uid()) as uid) actor
   left join private.member_access m on m.user_id=actor.uid
 )
 select r.id,r.title,r.category,r.summary,r.written_content,r.video_url,r.access_tier,r.created_at,
 r.author_name,r.recipe_servings,r.prep_minutes,r.cook_minutes,r.ingredients,r.instructions,
 r.nutrition_per_serving,r.media_storage_path
 from public.member_resources r cross join member_level ml
 where r.is_published=true and case r.access_tier
   when 'free' then true when 'paid' then ml.rank>=1 when 'breakthrough' then ml.rank>=1
   when 'rebellion' then ml.rank>=2 when 'unleashed' then ml.rank>=3 else false end
 order by r.display_order,r.created_at desc;
 $$;
revoke all on function public.get_member_resources() from public,anon;
grant execute on function public.get_member_resources() to authenticated;

drop policy if exists member_resources_read_published on public.member_resources;
create policy member_resources_read_published on public.member_resources for select to authenticated using (
 is_published=true and case access_tier
  when 'free' then true
  when 'paid' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active')
  when 'breakthrough' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active' and lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('starter','breakthrough','plus','rebellion','elite','unleashed'))
  when 'rebellion' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active' and lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('plus','rebellion','elite','unleashed'))
  when 'unleashed' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active' and lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('elite','unleashed'))
  else false end
);

drop policy if exists resource_library_read_authorized on storage.objects;
create policy resource_library_read_authorized on storage.objects for select to authenticated using (
 bucket_id='resource-library' and exists(
  select 1 from public.member_resources r where r.id::text=(storage.foldername(name))[1]
   and (private.has_app_role('master_trainer') or private.has_app_role('trainer') or (
    r.is_published=true and case r.access_tier
     when 'free' then true
     when 'paid' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active')
     when 'breakthrough' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active' and lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('starter','breakthrough','plus','rebellion','elite','unleashed'))
     when 'rebellion' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active' and lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('plus','rebellion','elite','unleashed'))
     when 'unleashed' then exists(select 1 from private.member_access m where m.user_id=(select auth.uid()) and m.is_paid=true and m.membership_status='active' and lower(regexp_replace(coalesce(m.plan_code,''),'[^a-z0-9]+','','g')) in ('elite','unleashed'))
     else false end
   ))
 )
);

create or replace function public.publish_workout_plan_v1(p_plan_id uuid)
 returns void language plpgsql set search_path='' as $$
declare v_client_id uuid;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
 select p.client_id into v_client_id from private.workout_plans p where p.id=p_plan_id;
 if v_client_id is null then raise exception 'Workout plan not found.'; end if;
 if not ((select private.has_app_role('master_trainer')) or ((select private.has_app_role('trainer')) and exists(
  select 1 from private.client_trainer_assignments a where a.client_id=v_client_id and a.trainer_id=(select auth.uid()) and a.ended_at is null
 ))) then raise exception 'Only the assigned trainer or Master Trainer can publish this plan.'; end if;
 if not exists(select 1 from private.member_access m where m.user_id=v_client_id and m.is_paid=true and m.membership_status='active') then
  raise exception 'An active paid coaching membership is required before a trainer program can be published.';
 end if;
 update private.workout_plans set status='published',updated_at=now() where id=p_plan_id and status='draft';
 if not found then raise exception 'Only a draft plan can be published.'; end if;
end; $$;
revoke all on function public.publish_workout_plan_v1(uuid) from public,anon;
grant execute on function public.publish_workout_plan_v1(uuid) to authenticated;

create or replace function public.get_workout_history_v1(p_client_id uuid default null)
 returns jsonb language plpgsql stable set search_path='' as $$
declare v_actor uuid := (select auth.uid()); v_target uuid := coalesce(p_client_id,(select auth.uid())); v_result jsonb;
begin
 if v_actor is null then raise exception 'Authentication required.'; end if;
 if v_target is distinct from v_actor and not ((select private.has_app_role('master_trainer')) or ((select private.has_app_role('trainer')) and exists(
  select 1 from private.client_trainer_assignments a where a.client_id=v_target and a.trainer_id=v_actor and a.ended_at is null
 ))) then raise exception 'You are not authorized to view this member history.'; end if;
 if v_target=v_actor and not exists(select 1 from private.member_access m where m.user_id=v_actor and m.is_paid=true and m.membership_status='active') then
  raise exception 'An active paid coaching membership is required to view trainer programming.';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'plan_id',p.id,'title',p.title,'week_start',p.week_start,'day_of_week',p.day_of_week,
  'session_label',p.session_label,'notes',p.notes,'status',p.status,'created_at',p.created_at,
  'exercises',coalesce((select jsonb_agg(jsonb_build_object(
   'exercise_id',e.id,'exercise_order',e.exercise_order,'exercise_name',e.exercise_name,
   'sets_prescribed',e.sets,'reps_prescribed',e.reps,'prescribed_weight',e.prescribed_weight,
   'weight_unit',e.weight_unit,'rest_seconds',e.rest_seconds,'coach_notes',e.coach_notes,
   'history',coalesce((select jsonb_agg(jsonb_build_object(
    'workout_log_id',wl.id,'performed_at',wl.performed_at,'completed',wl.completed,'notes',wl.notes,
    'sets',coalesce((select jsonb_agg(jsonb_build_object(
     'set_number',ls.set_number,'reps_completed',ls.reps_completed,'actual_weight',ls.actual_weight,'weight_unit',ls.weight_unit,'notes',ls.notes
    ) order by ls.set_number) from private.workout_log_sets ls where ls.workout_log_id=wl.id),'[]'::jsonb)
   ) order by wl.performed_at desc) from private.workout_logs wl where wl.exercise_id=e.id and wl.client_id=v_target),'[]'::jsonb)
  ) order by e.exercise_order) from private.workout_exercises e where e.plan_id=p.id),'[]'::jsonb)
 ) order by p.week_start desc,p.day_of_week nulls last,p.created_at desc),'[]'::jsonb) into v_result
 from private.workout_plans p where p.client_id=v_target and (v_target<>v_actor or p.status='published');
 return v_result;
end; $$;
revoke all on function public.get_workout_history_v1(uuid) from public,anon;
grant execute on function public.get_workout_history_v1(uuid) to authenticated;