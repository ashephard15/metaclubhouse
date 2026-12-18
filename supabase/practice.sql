-- Practice missions: a teacher sends a student a step-by-step path for a skill they are struggling with.
-- Run after schema.sql (safe to run again).

create table if not exists public.assignments (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students(id) on delete cascade,
  skill         text not null check (char_length(skill) between 1 and 40),
  note          text check (char_length(note) <= 300),
  progress      jsonb not null default '{}'::jsonb,   -- {"step": 0-4, "scores": [right out of 3, per step]}
  created_at    timestamptz not null default now(),
  completed_at  timestamptz,
  cancelled_at  timestamptz
);
create index if not exists assignments_student on public.assignments (student_id);
alter table public.assignments enable row level security;
drop policy if exists "teacher sees assignments" on public.assignments;
create policy "teacher sees assignments" on public.assignments for select to authenticated
  using (student_id in (select s.id from public.students s join public.classes c on c.id = s.class_id where c.teacher_id = (select auth.uid())));
revoke all on public.assignments from anon, authenticated;
grant select on public.assignments to authenticated;

-- teacher: send a practice mission (re-sending an open one just updates its note)
create or replace function public.assign_practice(p_student uuid, p_skill text, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare aid uuid;
begin
  if not exists (select 1 from public.students s join public.classes c on c.id = s.class_id where s.id = p_student and c.teacher_id = auth.uid()) then raise exception 'Not your student'; end if;
  select id into aid from public.assignments where student_id = p_student and skill = p_skill and completed_at is null and cancelled_at is null;
  if aid is not null then
    update public.assignments set note = nullif(trim(p_note), '') where id = aid;
    return aid;
  end if;
  insert into public.assignments (student_id, skill, note) values (p_student, p_skill, nullif(trim(p_note), '')) returning id into aid;
  return aid;
end $$;

create or replace function public.cancel_practice(p_assignment uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.assignments a join public.students s on s.id = a.student_id join public.classes c on c.id = s.class_id
                 where a.id = p_assignment and c.teacher_id = auth.uid()) then raise exception 'Not your student'; end if;
  update public.assignments set cancelled_at = now() where id = p_assignment and completed_at is null;
end $$;

-- student: open missions
create or replace function public.student_assignments(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare sid uuid := public.session_student(p_token);
begin
  if sid is null then raise exception 'signed-out'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'skill', skill, 'note', note, 'progress', progress, 'created_at', created_at) order by created_at)
    from public.assignments where student_id = sid and completed_at is null and cancelled_at is null), '[]'::jsonb);
end $$;

-- student: save progress on a mission (and finish it)
create or replace function public.student_practice(p_token uuid, p_assignment uuid, p_progress jsonb, p_done boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare sid uuid := public.session_student(p_token);
begin
  if sid is null then raise exception 'signed-out'; end if;
  if pg_column_size(p_progress) > 4000 then raise exception 'too-big'; end if;
  update public.assignments set progress = p_progress, completed_at = case when p_done then coalesce(completed_at, now()) else completed_at end
    where id = p_assignment and student_id = sid and cancelled_at is null;
end $$;

-- practice answers are events too
create or replace function public.student_sync(p_token uuid, p_events jsonb, p_state jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
declare sid uuid := public.session_student(p_token);
begin
  if sid is null then raise exception 'signed-out'; end if;
  if p_events is not null and jsonb_typeof(p_events) = 'array' then
    if jsonb_array_length(p_events) > 200 then raise exception 'too-many'; end if;
    insert into public.events (student_id, at, kind, zone, subject, item, correct, detail)
    select sid,
      least(now(), coalesce((e->>'at')::timestamptz, now())),
      left(e->>'kind', 20), left(e->>'zone', 30), left(e->>'subject', 20), left(e->>'item', 80),
      (e->>'correct')::boolean, e->'detail'
    from jsonb_array_elements(p_events) e
    where e->>'kind' in ('answer', 'hint', 'find', 'flag', 'mission', 'beat', 'practice');
  end if;
  if p_state is not null then
    if pg_column_size(p_state) > 200000 then raise exception 'too-big'; end if;
    insert into public.student_progress (student_id, state, updated_at) values (sid, p_state, now())
      on conflict (student_id) do update set state = excluded.state, updated_at = now();
  end if;
end $$;

-- the class report gains each student's missed questions (what they chose, the right answer) and their missions
create or replace function public.class_report(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare out jsonb;
begin
  if not exists (select 1 from public.classes where id = p_class and teacher_id = auth.uid()) then raise exception 'Not your class'; end if;
  select coalesce(jsonb_agg(row_to_json(r) order by r.display_name), '[]'::jsonb) into out from (
    select s.id, s.display_name, s.avatar,
      (select p.state from public.student_progress p where p.student_id = s.id) as state,
      (select max(e.at) from public.events e where e.student_id = s.id) as last_active,
      (select e.zone from public.events e where e.student_id = s.id and e.kind = 'beat' order by e.at desc limit 1) as last_zone,
      (select count(*) from public.events e where e.student_id = s.id and e.kind = 'beat') as minutes,
      (select coalesce(jsonb_object_agg(z, n), '{}'::jsonb) from (select e.zone z, count(*) n from public.events e where e.student_id = s.id and e.kind = 'beat' group by e.zone) t) as minutes_by_zone,
      (select coalesce(jsonb_object_agg(subject, jsonb_build_object('right', r, 'wrong', w, 'first_try', ft, 'questions', q)), '{}'::jsonb) from (
         select e.subject, count(*) filter (where e.correct) r, count(*) filter (where not e.correct) w,
                count(*) filter (where e.correct and coalesce((e.detail->>'attempt')::int, 1) = 1) ft,
                count(distinct e.item) filter (where e.correct) q
         from public.events e where e.student_id = s.id and e.kind = 'answer' and e.subject is not null group by e.subject) t) as subjects,
      (select coalesce(jsonb_object_agg(z, n), '{}'::jsonb) from (select e.zone z, count(*) n from public.events e where e.student_id = s.id and e.kind = 'hint' group by e.zone) t) as hints_by_zone,
      (select coalesce(jsonb_agg(jsonb_build_object('item', item, 'zone', zone, 'subject', subject, 'wrong', w, 'text', txt)), '[]'::jsonb) from (
         select e.item, max(e.zone) zone, max(e.subject) subject, count(*) w, max(e.detail->>'text') txt
         from public.events e where e.student_id = s.id and e.kind = 'answer' and not e.correct
         group by e.item having count(*) >= 3
           and not exists (select 1 from public.events e2 where e2.student_id = s.id and e2.kind = 'answer' and e2.item = e.item and e2.correct)) t) as struggling,
      -- every question missed at least once: how often, whether they got it in the end, what they last chose
      (select coalesce(jsonb_agg(m order by m->>'solved', (m->>'wrong')::int desc), '[]'::jsonb) from (
         select jsonb_build_object('item', e.item, 'zone', max(e.zone), 'subject', max(e.subject), 'wrong', count(*),
                  'text', max(e.detail->>'text'), 'right', max(e.detail->>'right'),
                  'chose', (array_agg(e.detail->>'chose' order by e.at desc))[1],
                  'solved', exists (select 1 from public.events e2 where e2.student_id = s.id and e2.kind = 'answer' and e2.item = e.item and e2.correct)) m
         from public.events e where e.student_id = s.id and e.kind = 'answer' and not e.correct
         group by e.item order by count(*) desc limit 60) t) as missed,
      (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'skill', a.skill, 'note', a.note, 'progress', a.progress, 'created_at', a.created_at, 'completed_at', a.completed_at) order by a.created_at desc), '[]'::jsonb)
         from public.assignments a where a.student_id = s.id and a.cancelled_at is null) as assignments,
      (select count(*) from public.events b where b.student_id = s.id and b.kind = 'beat'
         and b.zone = (select e.zone from public.events e where e.student_id = s.id and e.kind = 'beat' order by e.at desc limit 1)
         and b.at > coalesce((select max(e.at) from public.events e where e.student_id = s.id and e.kind in ('find', 'flag', 'mission')), '-infinity')
         and b.at > now() - interval '2 hours') as stuck_minutes
    from public.students s where s.class_id = p_class
  ) r;
  return out;
end $$;

revoke execute on function public.assign_practice(uuid, text, text), public.cancel_practice(uuid),
  public.student_assignments(uuid), public.student_practice(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.assign_practice(uuid, text, text), public.cancel_practice(uuid) to authenticated;
grant execute on function public.student_assignments(uuid), public.student_practice(uuid, uuid, jsonb, boolean) to anon, authenticated;
revoke execute on function public.student_sync(uuid, jsonb, jsonb), public.class_report(uuid) from public;
grant execute on function public.student_sync(uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function public.class_report(uuid) to authenticated;
