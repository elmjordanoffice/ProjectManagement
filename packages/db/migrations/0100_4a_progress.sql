-- Phase 4a, the progress history (docs/foresight.md section 4; decision E106; docs/architecture.md
-- section 3.16).
--
-- - `task_progress_event`: a row each time a task's percent complete changes, with the new percent and
--   the project's day. Written only by the trigger `app.record_progress()` on `plan_task`, so every route
--   that changes progress (the task panel, a check-in with its percent, the board, an import, a
--   conversion) records it. No role may update or delete one; the app role may only read it, as it reads
--   the Schedule (`app.sees_plan`). A task's events go with the task when it is deleted.
-- - `plan_task.actual_start_on` and `actual_finish_on`: set by the same trigger when the percent first
--   rises above 0, and when it reaches 100 (cleared if it drops back). The app role cannot write them.
-- - `project.progress_kept_from`: the first day the history covers. A project made from now on keeps it
--   from the day it is made; a project that exists now, from today. The forecast's four-week stretches
--   are measured only over days the history covers (section 5.4).
-- - `app.progress_at(task, day)`: the task's percent at the end of a day, the last change that day.
-- - The backfill: for each task, one event from each dated check-in that carried a percent, and one at
--   today for the percent the task holds now.

alter table project add column progress_kept_from date;

create function app.progress_kept_from() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.progress_kept_from := coalesce(new.progress_kept_from, nullif(current_setting('app.today', true), '')::date, (now() at time zone new.time_zone)::date);
  return new;
end $$;
create trigger project_progress_kept_from before insert on project for each row execute function app.progress_kept_from();
revoke execute on function app.progress_kept_from() from public;

alter table plan_task add column actual_start_on date, add column actual_finish_on date;
alter table plan_task add constraint plan_task_actual_order check (actual_finish_on is null or actual_start_on is null or actual_start_on <= actual_finish_on);

create table task_progress_event (
  id uuid primary key default app.uuidv7(),
  org_id uuid not null,
  project_id uuid not null,
  task_id uuid not null,
  percent smallint not null check (percent between 0 and 100),
  on_day date not null,
  at timestamptz not null default now(),
  by_user uuid references app_user (id) on delete set null,
  source text not null check (source in ('edit', 'checkin', 'import', 'convert', 'backfill')),
  foreign key (org_id, project_id) references project (org_id, id) on delete cascade,
  foreign key (project_id, task_id) references plan_task (project_id, id) on delete cascade
);
create index task_progress_event_task on task_progress_event (task_id, on_day, at, id);
create index task_progress_event_project on task_progress_event (project_id, on_day);

alter table task_progress_event enable row level security;
create policy task_progress_event_select on task_progress_event for select using (org_id = app.org_id() and app.sees_plan(project_id));
grant select on task_progress_event to almodeer_app;

-- What moved the percent: a conversion, an import (from Jira or a template), a check-in written in this
-- transaction with the same percent, or else an edit (the task panel, the board, the Schedule).
create function app.progress_source(p_task uuid, p_percent smallint) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when current_setting('app.converting', true) = 'on' then 'convert'
    when current_setting('app.item_cause', true) = 'jira' or coalesce(current_setting('app.from_template', true), '') <> '' then 'import'
    when exists (select 1 from public.commitment_checkin k where k.task_id = p_task and k.created_at = now() and k.percent_complete = p_percent) then 'checkin'
    else 'edit' end
$$;
revoke execute on function app.progress_source(uuid, smallint) from public;

-- Before the row is written: the actual dates, from the percent and the project's day. After it: the
-- event. One function for both, so the two can never disagree about the day.
create function app.record_progress() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_day date;
  v_changed boolean;
begin
  v_changed := tg_op = 'INSERT' or new.percent_complete is distinct from old.percent_complete;
  if tg_when = 'BEFORE' then
    if tg_op = 'INSERT' then
      new.actual_start_on := null;
      new.actual_finish_on := null;
    end if;
    if not v_changed then return new; end if;
    v_day := app.project_day(new.project_id);
    if new.percent_complete > 0 and new.actual_start_on is null then new.actual_start_on := v_day; end if;
    if new.percent_complete = 100 then
      new.actual_finish_on := coalesce(new.actual_finish_on, greatest(v_day, new.actual_start_on));
    else
      new.actual_finish_on := null;
    end if;
    return new;
  end if;
  -- A task made at 0% has nothing to record: the history reads 0% wherever it holds no event.
  if not v_changed or (tg_op = 'INSERT' and new.percent_complete = 0) then return null; end if;
  insert into public.task_progress_event (org_id, project_id, task_id, percent, on_day, by_user, source)
  values (new.org_id, new.project_id, new.id, new.percent_complete, app.project_day(new.project_id), app.user_id(), app.progress_source(new.id, new.percent_complete));
  return null;
end $$;
revoke execute on function app.record_progress() from public;

create trigger plan_task_progress before insert or update of percent_complete on plan_task for each row execute function app.record_progress();
create trigger plan_task_progress_event after insert or update of percent_complete on plan_task for each row execute function app.record_progress();

-- The task's percent at the end of a day: the last change recorded on or before it, else 0. Read as the
-- caller reads the history.
create function app.progress_at(p_task uuid, p_day date) returns smallint
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select e.percent from public.task_progress_event e where e.task_id = p_task and e.on_day <= p_day order by e.on_day desc, e.at desc, e.id desc limit 1), 0)::smallint
$$;
revoke execute on function app.progress_at(uuid, date) from public;
grant execute on function app.progress_at(uuid, date) to almodeer_app;

-- The backfill. Each project keeps its history from today; check-ins that carried a percent before
-- today are kept as events too, on their own days, so a task's history reads them, but the stretches
-- begin after today (section 4, "Before this phase").
update project set progress_kept_from = (now() at time zone time_zone)::date where progress_kept_from is null;
alter table project alter column progress_kept_from set not null;

insert into task_progress_event (org_id, project_id, task_id, percent, on_day, at, by_user, source)
select k.org_id, k.project_id, k.task_id, k.percent_complete, k.checked_on, k.created_at, k.created_by, 'backfill'
from commitment_checkin k
where k.percent_complete is not null and k.checked_on is not null;

insert into task_progress_event (org_id, project_id, task_id, percent, on_day, by_user, source)
select t.org_id, t.project_id, t.id, t.percent_complete, (now() at time zone p.time_zone)::date, null, 'backfill'
from plan_task t join project p on p.id = t.project_id
where t.percent_complete > 0 or exists (select 1 from task_progress_event e where e.task_id = t.id);

-- Undoing a Jira import (migration 0055) looks for any row of another table that points at what it
-- brought in. The progress history is a task's own history, as item_state is: the import's own events
-- (the percent an item came in with) go with the rows it made, and a later change shows in their version.
create or replace function app.undo_jira_import(p_import uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  i public.jira_import;
  v_ids uuid[];
  v_found boolean;
  fk record;
begin
  select * into i from public.jira_import where id = p_import and org_id = app.org_id();
  if i.id is null or not app.can_see_project(i.project_id) then raise exception 'import not found' using errcode = 'P0002'; end if;
  if not coalesce(app.manages_project(i.project_id), false) then
    raise exception 'notAllowed' using errcode = '42501', detail = 'Only the project''s managers undo an import.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(i.project_id::text || 'jira_import', 0));
  select * into i from public.jira_import where id = p_import for update;
  if i.undone_at is not null then raise exception 'alreadyUndone' using errcode = '22023'; end if;
  v_ids := array(select k::uuid from jsonb_object_keys(i.tasks) k);
  -- Held until the undo ends: a row pointing at one of them waits, then finds it gone.
  perform 1 from public.plan_task t where t.id = any(v_ids) for update;
  perform 1 from public.release r where r.id = any(i.releases) for update;
  v_found := exists (select 1 from jsonb_each(i.tasks) e
                     where not exists (select 1 from public.plan_task t where t.id = e.key::uuid and t.version = (e.value->>'version')::integer)
                        or coalesce((select jsonb_agg(a.person_id order by a.person_id) from public.task_assignment a where a.task_id = e.key::uuid), '[]')
                           <> coalesce(e.value->'people', '[]'))
     or exists (select 1 from public.plan_task t where t.parent_id = any(v_ids) and not (t.id = any(v_ids)))
     or exists (select 1 from public.task_link l where (l.predecessor_id = any(v_ids) or l.successor_id = any(v_ids)) and not (l.id = any(i.links)))
     or exists (select 1 from public.release r where r.id = any(i.releases) and (r.version <> 1 or r.milestone_id is not null
                or exists (select 1 from public.plan_task t where t.release_id = r.id and not (t.id = any(v_ids)))));
  -- Every other table that points at a row of the plan. Its own history (item_state, and from Phase 4a
  -- task_progress_event) changes with its version, which is checked above, as are its people, its links
  -- and the rows under it.
  for fk in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[array_position(c.confkey,
      (select f.attnum from pg_catalog.pg_attribute f where f.attrelid = c.confrelid and f.attname = 'id'))]
    where c.contype = 'f' and c.confrelid = 'public.plan_task'::regclass
      and c.conrelid not in ('public.plan_task'::regclass, 'public.task_link'::regclass, 'public.task_assignment'::regclass, 'public.item_state'::regclass,
                             'public.task_progress_event'::regclass)
  loop
    exit when v_found;
    execute format('select exists (select 1 from %s where %I = any($1))', fk.tbl, fk.col) into v_found using v_ids;
  end loop;
  if v_found then
    raise exception 'changedElsewhere' using errcode = '40001', detail = 'Someone has worked on what the import brought in since.';
  end if;
  delete from public.plan_task where id = any(v_ids) and project_id = i.project_id;
  delete from public.release where id = any(i.releases) and project_id = i.project_id;
  update public.jira_import set undone_at = now(), undone_by = app.user_id() where id = i.id;
  return cardinality(v_ids);
end $$;

select app.install_archive_guards();
