-- Time Explorers VR: classrooms, student sign-in and progress tracking.
-- Run this once in your Supabase project: Dashboard > SQL Editor > New query > paste > Run.
-- It is safe to run again (it only adds what is missing and replaces the functions).
--
-- Privacy by design: students have no email or password. A teacher adds each student by first name
-- (or a nickname), and the student signs in with the class code + their name + 3 pictures.
-- Teachers sign in with Supabase Auth (email) and can only ever see their own classes.

create extension if not exists pgcrypto with schema extensions;

-- ---------- tables ----------
create table if not exists public.classes (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name        text not null check (char_length(name) between 1 and 60),
  code        text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists public.students (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes(id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 30),
  avatar        text not null default 'scarab',
  pic_hash      text not null,
  fails         int not null default 0,
  locked_until  timestamptz,
  created_at    timestamptz not null default now(),
  unique (class_id, display_name)
);

create table if not exists public.student_sessions (
  token       uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days'
);

-- The student's saved game, so they can carry on from any device.
create table if not exists public.student_progress (
  student_id  uuid primary key references public.students(id) on delete cascade,
  state       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- What happened while playing: answers, hints, finds, minutes played...
create table if not exists public.events (
  id          bigserial primary key,
  student_id  uuid not null references public.students(id) on delete cascade,
  at          timestamptz not null default now(),
  kind        text not null,      -- answer | hint | find | flag | mission | beat (1 minute played)
  zone        text,
  subject     text,               -- Math | Science | History | Detective
  item        text,               -- which question / hint / treasure
  correct     boolean,
  detail      jsonb
);
create index if not exists events_student_at on public.events (student_id, at);
create index if not exists students_class on public.students (class_id);

-- ---------- security: teachers see only their own classes; students only go through the functions below ----------
alter table public.classes          enable row level security;
alter table public.students         enable row level security;
alter table public.student_sessions enable row level security;
alter table public.student_progress enable row level security;
alter table public.events           enable row level security;

drop policy if exists "teacher owns class" on public.classes;
create policy "teacher owns class" on public.classes for all to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

drop policy if exists "teacher sees students" on public.students;
create policy "teacher sees students" on public.students for select to authenticated
  using (class_id in (select id from public.classes where teacher_id = auth.uid()));
drop policy if exists "teacher removes students" on public.students;
create policy "teacher removes students" on public.students for delete to authenticated
  using (class_id in (select id from public.classes where teacher_id = auth.uid()));

drop policy if exists "teacher sees progress" on public.student_progress;
create policy "teacher sees progress" on public.student_progress for select to authenticated
  using (student_id in (select s.id from public.students s join public.classes c on c.id = s.class_id where c.teacher_id = auth.uid()));

drop policy if exists "teacher sees events" on public.events;
create policy "teacher sees events" on public.events for select to authenticated
  using (student_id in (select s.id from public.students s join public.classes c on c.id = s.class_id where c.teacher_id = auth.uid()));

-- Tables are read-only from the app (changes go through the functions below),
-- and the picture-password hash is never readable at all.
revoke all on public.classes, public.students, public.student_sessions, public.student_progress, public.events from anon, authenticated;
grant select, update (name), delete on public.classes to authenticated;
grant select (id, class_id, display_name, avatar, fails, locked_until, created_at), delete on public.students to authenticated;
grant select on public.student_progress, public.events to authenticated;

-- ---------- teacher functions ----------
create or replace function public.new_class_code() returns text language plpgsql volatile set search_path = '' as $$
declare alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    c := '';
    for i in 1..6 loop c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from public.classes where code = c);
  end loop;
  return c;
end $$;

create or replace function public.create_class(p_name text) returns public.classes
language plpgsql security definer set search_path = '' as $$
declare r public.classes;
begin
  if auth.uid() is null then raise exception 'Please sign in as a teacher'; end if;
  insert into public.classes (teacher_id, name, code) values (auth.uid(), trim(p_name), public.new_class_code()) returning * into r;
  return r;
end $$;

-- p_pics: the 3 pictures in order, e.g. 'whale,ankh,sun'
create or replace function public.add_student(p_class uuid, p_name text, p_pics text, p_avatar text default 'scarab') returns uuid
language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if not exists (select 1 from public.classes where id = p_class and teacher_id = auth.uid()) then raise exception 'Not your class'; end if;
  if array_length(string_to_array(p_pics, ','), 1) <> 3 then raise exception 'Pick exactly 3 pictures'; end if;
  insert into public.students (class_id, display_name, avatar, pic_hash)
    values (p_class, trim(p_name), p_avatar, extensions.crypt(lower(p_pics), extensions.gen_salt('bf')))
    returning id into sid;
  return sid;
end $$;

create or replace function public.set_student_pictures(p_student uuid, p_pics text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.students s join public.classes c on c.id = s.class_id where s.id = p_student and c.teacher_id = auth.uid()) then raise exception 'Not your student'; end if;
  if array_length(string_to_array(p_pics, ','), 1) <> 3 then raise exception 'Pick exactly 3 pictures'; end if;
  update public.students set pic_hash = extensions.crypt(lower(p_pics), extensions.gen_salt('bf')), fails = 0, locked_until = null where id = p_student;
  delete from public.student_sessions where student_id = p_student;
end $$;

-- One row per student: everything the classroom dashboard needs, worked out in the database.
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
      -- questions missed 3 or more times and not yet answered right
      (select coalesce(jsonb_agg(jsonb_build_object('item', item, 'zone', zone, 'subject', subject, 'wrong', w, 'text', txt)), '[]'::jsonb) from (
         select e.item, max(e.zone) zone, max(e.subject) subject, count(*) w, max(e.detail->>'text') txt
         from public.events e where e.student_id = s.id and e.kind = 'answer' and not e.correct
         group by e.item having count(*) >= 3
           and not exists (select 1 from public.events e2 where e2.student_id = s.id and e2.kind = 'answer' and e2.item = e.item and e2.correct)) t) as struggling,
      -- minutes in their current place since they last found or solved something there
      (select count(*) from public.events b where b.student_id = s.id and b.kind = 'beat'
         and b.zone = (select e.zone from public.events e where e.student_id = s.id and e.kind = 'beat' order by e.at desc limit 1)
         and b.at > coalesce((select max(e.at) from public.events e where e.student_id = s.id and e.kind in ('find', 'flag', 'mission')), '-infinity')
         and b.at > now() - interval '2 hours') as stuck_minutes
    from public.students s where s.class_id = p_class
  ) r;
  return out;
end $$;

-- ---------- student functions (used by the game, no teacher sign-in) ----------
-- First names in a class, so the student can tap theirs.
create or replace function public.class_roster(p_code text) returns table (id uuid, display_name text, avatar text, class_name text)
language sql stable security definer set search_path = '' as $$
  -- a class with no students yet still answers (one row with no student), so the game can say so
  select s.id, s.display_name, s.avatar, c.name from public.classes c left join public.students s on s.class_id = c.id
  where c.code = upper(trim(p_code)) order by s.display_name;
$$;

-- Returns a session token (and the saved game), or an error. 5 wrong tries lock the name for 2 minutes.
create or replace function public.student_login(p_code text, p_student uuid, p_pics text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.students; tok uuid; st jsonb;
begin
  select st2.* into s from public.students st2 join public.classes c on c.id = st2.class_id
    where st2.id = p_student and c.code = upper(trim(p_code));
  if not found then raise exception 'not-found'; end if;
  if s.locked_until is not null and s.locked_until > now() then raise exception 'locked'; end if;
  if s.pic_hash <> extensions.crypt(lower(p_pics), s.pic_hash) then
    update public.students
      set fails = case when fails + 1 >= 5 then 0 else fails + 1 end,
          locked_until = case when fails + 1 >= 5 then now() + interval '2 minutes' else null end
      where id = s.id;
    return jsonb_build_object('ok', false);
  end if;
  update public.students set fails = 0, locked_until = null where id = s.id;
  delete from public.student_sessions where student_id = s.id and expires_at < now();
  insert into public.student_sessions (student_id) values (s.id) returning token into tok;
  select p.state into st from public.student_progress p where p.student_id = s.id;
  return jsonb_build_object('ok', true, 'token', tok, 'id', s.id, 'name', s.display_name, 'avatar', s.avatar, 'state', coalesce(st, '{}'::jsonb));
end $$;

create or replace function public.session_student(p_token uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select student_id from public.student_sessions where token = p_token and expires_at > now();
$$;

-- The game sends what happened in small batches (at most 200 events, saved game at most 200 KB).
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
    where e->>'kind' in ('answer', 'hint', 'find', 'flag', 'mission', 'beat');
  end if;
  if p_state is not null then
    if pg_column_size(p_state) > 200000 then raise exception 'too-big'; end if;
    insert into public.student_progress (student_id, state, updated_at) values (sid, p_state, now())
      on conflict (student_id) do update set state = excluded.state, updated_at = now();
  end if;
end $$;

create or replace function public.student_logout(p_token uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.student_sessions where token = p_token;
$$;

-- ---------- who may call what ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.create_class(text), public.add_student(uuid, text, text, text),
  public.set_student_pictures(uuid, text), public.class_report(uuid) to authenticated;
grant execute on function public.class_roster(text), public.student_login(text, uuid, text),
  public.student_sync(uuid, jsonb, jsonb), public.student_logout(uuid) to anon, authenticated;
