-- The project plan and its tasks (docs/plan-and-tasks.md).
-- The plan stores what people decide: the outline, durations, links, constraints, assignments and
-- progress. Dates, slack and the critical path are computed from these by packages/schedule
-- whenever the plan is read, so they can never disagree with the links that produce them.
--
-- Who may do what (enforced here and tested):
--   see the plan and tasks:         manager, co-manager, team member, sponsor
--   change the plan, assign:        manager, co-manager (app.manages_project)
--   update a task's progress:       manager, co-manager, or a person assigned to the task
--   comment:                        anyone who sees the plan; edit or delete only their own comment
-- Organisation owners, admins and portfolio leads without a project role, and client, vendor and
-- observer roles, see none of it, as with the documents' reading.

create type schedule_mode as enum ('auto', 'manual');
create type constraint_type as enum ('ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO');
create type link_type as enum ('FS', 'SS', 'FF', 'SF');
create type lag_unit as enum ('d', '%');
create type task_status as enum ('not_started', 'in_progress', 'done');

-- The project's working calendar: weekdays as 0 (Sunday) to 6 (Saturday), and holidays.
alter table project
  add column working_weekdays smallint[] not null default '{0,1,2,3,4}',
  add column holidays date[] not null default '{}',
  -- The project's time zone: what "today" is when the plan judges progress.
  add column time_zone text not null default 'Asia/Riyadh' check (time_zone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$'),
  add constraint project_working_weekdays check (
    cardinality(working_weekdays) between 1 and 7 and working_weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]),
  add constraint project_holidays check (cardinality(holidays) <= 400);

alter table person add constraint person_project_id_unique unique (project_id, id);

create function app.sees_plan(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.manages_project(p) or (app.can_see_project(p) and app.project_role(p) in ('team', 'sponsor')), false)
$$;

create table plan_task (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  parent_id uuid,
  position integer not null check (position >= 0),
  name text not null check (length(name) between 1 and 300),
  duration integer not null default 1 check (duration between 0 and 3650),
  mode schedule_mode not null default 'auto',
  manual_start date,
  constraint_type constraint_type not null default 'ASAP',
  constraint_date date,
  deadline date,
  percent_complete smallint not null default 0 check (percent_complete between 0 and 100),
  status task_status not null default 'not_started',
  notes text check (notes is null or length(notes) <= 10000),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (project_id, id),
  foreign key (project_id, parent_id) references plan_task(project_id, id) on delete cascade,
  check (parent_id is null or parent_id <> id),
  check ((constraint_type in ('ASAP', 'ALAP')) = (constraint_date is null)),
  check (mode = 'auto' or manual_start is not null),
  check ((status = 'done') = (percent_complete = 100)),
  check (status <> 'not_started' or percent_complete = 0)
);
create index plan_task_project_idx on plan_task(project_id, parent_id, position);

create table task_link (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  predecessor_id uuid not null,
  successor_id uuid not null,
  type link_type not null default 'FS',
  lag integer not null default 0,
  lag_unit lag_unit not null default 'd',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, predecessor_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, successor_id) references plan_task(project_id, id) on delete cascade,
  unique (predecessor_id, successor_id),
  check (predecessor_id <> successor_id),
  check ((lag_unit = 'd' and lag between -3650 and 3650) or (lag_unit = '%' and lag between -1000 and 1000))
);
create index task_link_project_idx on task_link(project_id);
create index task_link_successor_idx on task_link(successor_id);

create table task_assignment (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  person_id uuid not null,
  allocation smallint not null default 100 check (allocation between 1 and 100),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  unique (task_id, person_id)
);
create index task_assignment_project_idx on task_assignment(project_id);
create index task_assignment_person_idx on task_assignment(person_id);

create table task_comment (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  author_id uuid not null references app_user(id),
  body text not null check (length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task(project_id, id) on delete cascade
);
create index task_comment_task_idx on task_comment(task_id, created_at);

-- A saved baseline: each task's start, finish and duration when it was saved.
create table plan_baseline (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  saved_by uuid not null references app_user(id),
  saved_at timestamptz not null default now(),
  tasks jsonb not null check (jsonb_typeof(tasks) = 'object'),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade
);
create index plan_baseline_project_idx on plan_baseline(project_id, saved_at desc);

-- Row-level security.
alter table plan_task enable row level security;
alter table task_link enable row level security;
alter table task_assignment enable row level security;
alter table task_comment enable row level security;
alter table plan_baseline enable row level security;

create policy plan_task_select on plan_task for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy plan_task_insert on plan_task for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id());
create policy plan_task_update on plan_task for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy plan_task_delete on plan_task for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy task_link_select on task_link for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy task_link_insert on task_link for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy task_link_update on task_link for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy task_link_delete on task_link for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy task_assignment_select on task_assignment for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy task_assignment_insert on task_assignment for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy task_assignment_update on task_assignment for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy task_assignment_delete on task_assignment for delete using (org_id = app.org_id() and app.manages_project(project_id));

create policy task_comment_select on task_comment for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy task_comment_insert on task_comment for insert with check (
  org_id = app.org_id() and app.sees_plan(project_id) and author_id = app.user_id());
create policy task_comment_update on task_comment for update
  using (org_id = app.org_id() and app.sees_plan(project_id) and author_id = app.user_id())
  with check (org_id = app.org_id() and app.sees_plan(project_id) and author_id = app.user_id());
create policy task_comment_delete on task_comment for delete using (
  org_id = app.org_id() and app.sees_plan(project_id) and author_id = app.user_id());

create policy plan_baseline_select on plan_baseline for select using (org_id = app.org_id() and app.sees_plan(project_id));
create policy plan_baseline_insert on plan_baseline for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and saved_by = app.user_id());

-- The calendar is part of the plan: the manager and co-manager change it.
create policy project_calendar_update on project for update
  using (org_id = app.org_id() and app.manages_project(id))
  with check (org_id = app.org_id() and app.manages_project(id));

-- A person assigned to a task updates its progress; the manager and co-manager may too. Nothing
-- else about the task can change this way. Returns the new version, or raises 'version_conflict'
-- when the task changed since it was read.
create function app.update_task_progress(p_task uuid, p_version integer, p_status task_status, p_percent smallint) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t record;
  v_status task_status := p_status;
  v_percent smallint := p_percent;
  v_version integer;
begin
  select pt.id, pt.org_id, pt.project_id, pt.version into t
  from public.plan_task pt where pt.id = p_task and pt.org_id = app.org_id();
  if t.id is null or not app.sees_plan(t.project_id) then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.plan_task c where c.parent_id = t.id) then
    raise exception 'a summary task rolls up its progress' using errcode = '22023';
  end if;
  if not app.manages_project(t.project_id) and not exists (
    select 1 from public.task_assignment a join public.person pe on pe.id = a.person_id
    where a.task_id = t.id and pe.user_id = app.user_id()) then
    raise exception 'only the people on this task can update it' using errcode = '42501';
  end if;
  if t.version <> p_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  -- Keep status and percent in step: done is 100%, not started is 0%.
  if v_percent is null then
    v_percent := case v_status when 'done' then 100 when 'not_started' then 0
      else (select greatest(1, least(99, pt.percent_complete)) from public.plan_task pt where pt.id = t.id) end;
  end if;
  if v_status is null then
    v_status := case when v_percent = 100 then 'done' when v_percent = 0 then 'not_started' else 'in_progress' end;
  end if;
  if v_status = 'done' then v_percent := 100; end if;
  if v_status = 'not_started' then v_percent := 0; end if;
  if v_status = 'in_progress' and v_percent = 100 then v_status := 'done'; end if;
  update public.plan_task
  set status = v_status, percent_complete = v_percent, updated_at = now(), version = version + 1
  where id = t.id
  returning version into v_version;
  return v_version;
end $$;

-- A task's history from the audit trail, for anyone who sees the plan.
create function app.task_history(p_task uuid)
returns table (at timestamptz, actor_id uuid, actor_name text, action text, details jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select e.at, e.actor_user_id, u.name, e.action, e.details
  from public.audit_event e
  left join public.app_user u on u.id = e.actor_user_id
  where e.org_id = app.org_id()
    and (e.subject_id = p_task or e.details->>'task' = p_task::text)
    and exists (select 1 from public.plan_task pt where pt.id = p_task and pt.org_id = app.org_id() and app.sees_plan(pt.project_id))
  order by e.at desc
  limit 100
$$;

-- Audit: every change to the plan, as ids, field names and numbers only, never names or notes.
create function app.audit_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text := tg_table_name || '.' || lower(tg_op);
  details jsonb := '{}';
  changed text[] := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'plan_task' and tg_op = 'UPDATE' then
    if new.name is distinct from old.name then changed := array_append(changed, 'name'); end if;
    if new.duration is distinct from old.duration then changed := array_append(changed, 'duration'); end if;
    if new.mode is distinct from old.mode or new.manual_start is distinct from old.manual_start then changed := array_append(changed, 'dates'); end if;
    if new.constraint_type is distinct from old.constraint_type or new.constraint_date is distinct from old.constraint_date then changed := array_append(changed, 'constraint'); end if;
    if new.deadline is distinct from old.deadline then changed := array_append(changed, 'deadline'); end if;
    if new.percent_complete is distinct from old.percent_complete or new.status is distinct from old.status then changed := array_append(changed, 'progress'); end if;
    if new.parent_id is distinct from old.parent_id then changed := array_append(changed, 'outline');
    -- A change of position alone is recorded when the person moved this task (its version changes),
    -- not when it shifted because a task next to it was added or moved.
    elsif new.position is distinct from old.position and new.version <> old.version then changed := array_append(changed, 'order'); end if;
    if new.notes is distinct from old.notes then changed := array_append(changed, 'notes'); end if;
    if cardinality(changed) = 0 then return null; end if;
    details := jsonb_build_object('changed', to_jsonb(changed), 'percent', new.percent_complete, 'duration', new.duration);
  elsif tg_table_name = 'task_link' then
    details := jsonb_build_object('task', rec.successor_id, 'predecessor', rec.predecessor_id, 'type', rec.type, 'lag', rec.lag, 'unit', rec.lag_unit);
  elsif tg_table_name = 'task_assignment' then
    details := jsonb_build_object('task', rec.task_id, 'person', rec.person_id, 'allocation', rec.allocation);
  elsif tg_table_name = 'task_comment' then
    if tg_op = 'UPDATE' then return null; end if;
    details := jsonb_build_object('task', rec.task_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;

create trigger plan_task_audit after insert or update or delete on plan_task for each row execute function app.audit_plan();
create trigger task_link_audit after insert or update or delete on task_link for each row execute function app.audit_plan();
create trigger task_assignment_audit after insert or update or delete on task_assignment for each row execute function app.audit_plan();
create trigger task_comment_audit after insert or delete on task_comment for each row execute function app.audit_plan();
create trigger plan_baseline_audit after insert on plan_baseline for each row execute function app.audit_plan();

-- Live updates: every change to the plan tells the servers which project changed, so the people
-- who have it open refetch it. Ids only. PostgreSQL folds identical notifications in a
-- transaction into one.
create function app.notify_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'project' then
    if new.working_weekdays is not distinct from old.working_weekdays and new.holidays is not distinct from old.holidays
       and new.time_zone is not distinct from old.time_zone then return null; end if;
    perform pg_notify('almodeer_plan', json_build_object('org', rec.org_id, 'project', rec.id)::text);
  else
    perform pg_notify('almodeer_plan', json_build_object('org', rec.org_id, 'project', rec.project_id)::text);
  end if;
  return null;
end $$;

create trigger plan_task_notify after insert or update or delete on plan_task for each row execute function app.notify_plan();
create trigger task_link_notify after insert or update or delete on task_link for each row execute function app.notify_plan();
create trigger task_assignment_notify after insert or update or delete on task_assignment for each row execute function app.notify_plan();
create trigger task_comment_notify after insert or update or delete on task_comment for each row execute function app.notify_plan();
create trigger plan_baseline_notify after insert on plan_baseline for each row execute function app.notify_plan();
create trigger project_calendar_notify after update on project for each row execute function app.notify_plan();

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function app.sees_plan(uuid), app.update_task_progress(uuid, integer, task_status, smallint), app.task_history(uuid) to almodeer_app;
grant select, insert, delete on plan_task, task_link, task_assignment, task_comment to almodeer_app;
grant update (parent_id, position, name, duration, mode, manual_start, constraint_type, constraint_date, deadline,
  percent_complete, status, notes, updated_at, version) on plan_task to almodeer_app;
grant update (type, lag, lag_unit, updated_at, version) on task_link to almodeer_app;
grant update (allocation) on task_assignment to almodeer_app;
grant update (body, edited_at) on task_comment to almodeer_app;
grant select, insert on plan_baseline to almodeer_app;
grant update (working_weekdays, holidays, time_zone, updated_at, version) on project to almodeer_app;
