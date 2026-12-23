-- Phase 4a, the progress history (docs/foresight.md section 4; decision E106; docs/architecture.md
-- section 3.16).
--
-- - `task_progress_event`: a row each time a task's percent complete changes, with the new percent and
--   the project's day. Written only by the trigger `app.record_progress()` on `plan_task`, so every route
--   that changes progress (the task panel, a check-in with its percent, the board, an import, a
--   conversion) records it. No role may update or delete one; the app role may only read it, as it reads
--   the Schedule (`app.sees_plan`). A task's events go with the task when it is deleted.
-- - `plan_task.actual_start_on` and `actual_finish_on`: set by the same trigger when the percent rises
--   from 0, and when it reaches 100 (cleared if it drops back). The app role cannot write them. A task
--   already under way when its history begins (at this migration, or made with its percent by an import)
--   has no start the history saw: it stays unknown, and the task sheet says the actual dates are kept
--   from the history's first day, as for a task finished before it.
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

-- Only app.restore_tasks opens this grant, for its own transaction, as app.archive_project does for
-- archive_write_grant; app.record_progress() then keeps a restored task's actual dates and records no
-- event, since its history comes back with it. No role can write it directly.
create table progress_restore_grant (txid bigint primary key);
revoke all on progress_restore_grant from public;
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
  -- A task put back from the trash keeps the actual dates it had; its history comes back with it.
  if tg_op = 'INSERT' and exists (select 1 from public.progress_restore_grant g where g.txid = txid_current()) then
    return case when tg_when = 'BEFORE' then new else null end;
  end if;
  if tg_when = 'BEFORE' then
    -- A task made with its percent (an import, a conversion) was under way before its history began:
    -- neither its start nor its finish is one the history saw.
    if tg_op = 'INSERT' then
      new.actual_start_on := null;
      new.actual_finish_on := null;
      return new;
    end if;
    if not v_changed then return new; end if;
    v_day := app.project_day(new.project_id);
    -- Only a move up from 0 is a start the history saw; a task already under way keeps its start unknown.
    if old.percent_complete = 0 and new.percent_complete > 0 and new.actual_start_on is null then new.actual_start_on := v_day; end if;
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
-- begin after today (section 4, "Before this phase"). An archived project is read-only (migration 0083):
-- its history is written under the grant archiving itself opens, for this transaction only, so the
-- upgrade passes over it as over any other.
select app.open_archive_writes();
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
select app.close_archive_writes();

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

-- Deleting tasks keeps their progress history with what else it keeps of them (migrations 0021 and 0045),
-- and putting them back restores it and the actual dates they had, with no new event (the grant above).

create or replace function app.delete_tasks(p_project uuid, p_tasks jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_all uuid[];
  v_saved jsonb;
  v_trash uuid;
begin
  with recursive under(id) as (
    select t.id from public.plan_task t
    where t.project_id = p_project and t.org_id = app.org_id()
      and t.id in (select (x->>'id')::uuid from jsonb_array_elements(case when jsonb_typeof(p_tasks) = 'array' then p_tasks else '[]' end) x)
    union
    select c.id from public.plan_task c join under u on c.parent_id = u.id)
  select coalesce(array_agg(id), '{}') into v_all from under;
  v_saved := jsonb_build_object(
    'item_state', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.item_state s where s.task_id = any (v_all)),
    -- Phase 4a: each task's progress history, its own as item_state is (migration 0100).
    'task_progress_event', (select coalesce(jsonb_agg(to_jsonb(e)), '[]') from public.task_progress_event e where e.task_id = any (v_all)),
    'item_acceptance', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.item_acceptance a where a.task_id = any (v_all)),
    'backlog_share', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from public.backlog_share b where b.task_id = any (v_all)),
    'review_feedback', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'task_id', f.became_task_id)), '[]')
                        from public.review_feedback f where f.became_task_id = any (v_all)),
    'retro_note', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'task_id', n.became_task_id)), '[]')
                   from public.retro_note n where n.became_task_id = any (v_all)),
    'release', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'task_id', r.milestone_id)), '[]')
                from public.release r where r.milestone_id = any (v_all)),
    'sprint', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'task_id', x.phase_id)), '[]')
               from public.sprint x where x.phase_id = any (v_all)));
  v_trash := app.delete_plan_rows(p_project, p_tasks);
  update public.plan_trash set saved = saved || jsonb_build_object('agile', v_saved) where id = v_trash;
  return v_trash;
end $$;

create or replace function app.restore_tasks(p_trash uuid) returns table (task_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_agile jsonb;
begin
  select x.saved->'agile' into v_agile from public.plan_trash x where x.id = p_trash and x.org_id = app.org_id() and x.deleted_by = app.user_id();
  -- Rows come back parents first, as a backlog item's place under its epic or phase is checked when it is
  -- written, and without a column, sprint or release that has gone since.
  update public.plan_trash x set saved = jsonb_set(x.saved, '{plan_task}', coalesce((
    with recursive saved_rows as (select r from jsonb_array_elements(x.saved->'plan_task') r),
    depth(id, n) as (
      select (s.r->>'id')::uuid, 0 from saved_rows s
      where s.r->>'parent_id' is null or not exists (select 1 from saved_rows o where o.r->>'id' = s.r->>'parent_id')
      union all
      select (c.r->>'id')::uuid, d.n + 1 from depth d join saved_rows c on (c.r->>'parent_id')::uuid = d.id where d.n < 200)
    select jsonb_agg(s.r || jsonb_build_object(
        'board_column_id', case when exists (select 1 from public.board_column b where b.id = (s.r->>'board_column_id')::uuid) then s.r->'board_column_id' else 'null'::jsonb end,
        'sprint_id', case when exists (select 1 from public.sprint b where b.id = (s.r->>'sprint_id')::uuid) then s.r->'sprint_id' else 'null'::jsonb end,
        'release_id', case when exists (select 1 from public.release b where b.id = (s.r->>'release_id')::uuid) then s.r->'release_id' else 'null'::jsonb end)
      order by d.n)
    from saved_rows s join depth d on d.id = (s.r->>'id')::uuid), '[]'))
  where x.id = p_trash and x.org_id = app.org_id() and x.deleted_by = app.user_id();
  perform set_config('app.item_cause', 'restore', true);
  -- The rows come back with the actual dates they had, and their progress history below, not a new event.
  insert into public.progress_restore_grant (txid) values (txid_current()) on conflict do nothing;
  return query select r.task_id, r.version from app.restore_plan_rows(p_trash) r;
  delete from public.progress_restore_grant where txid = txid_current();
  if v_agile is null then
    perform set_config('app.item_cause', '', true);
    return;
  end if;
  insert into public.task_progress_event
    select * from jsonb_populate_recordset(null::public.task_progress_event, v_agile->'task_progress_event') e
    where exists (select 1 from public.plan_task t where t.id = e.task_id)
    on conflict do nothing;
  insert into public.item_state
    select * from jsonb_populate_recordset(null::public.item_state, v_agile->'item_state') s
    where exists (select 1 from public.plan_task t where t.id = s.task_id)
    on conflict do nothing;
  insert into public.item_acceptance
    select (jsonb_populate_record(a, jsonb_build_object('review_id',
             case when exists (select 1 from public.sprint_review v where v.id = a.review_id) then a.review_id end))).*
    from jsonb_populate_recordset(null::public.item_acceptance, v_agile->'item_acceptance') a
    where exists (select 1 from public.plan_task t where t.id = a.task_id) and exists (select 1 from public.person pe where pe.id = a.product_owner_id)
    on conflict do nothing;
  insert into public.backlog_share
    select * from jsonb_populate_recordset(null::public.backlog_share, v_agile->'backlog_share') b
    where exists (select 1 from public.plan_task t where t.id = b.task_id) and exists (select 1 from public.party pa where pa.id = b.party_id)
      and (b.stopped_at is not null or not exists (select 1 from public.backlog_share o where o.party_id = b.party_id and o.task_id = b.task_id and o.stopped_at is null))
    on conflict do nothing;
  update public.review_feedback f set became_task_id = s.task_id
    from jsonb_to_recordset(v_agile->'review_feedback') as s(id uuid, task_id uuid)
    where f.id = s.id and f.became_task_id is null and f.became = 'item' and exists (select 1 from public.plan_task t where t.id = s.task_id);
  update public.retro_note n set became_task_id = s.task_id
    from jsonb_to_recordset(v_agile->'retro_note') as s(id uuid, task_id uuid)
    where n.id = s.id and n.became_task_id is null and n.became_entry_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id);
  update public.release r set milestone_id = s.task_id
    from jsonb_to_recordset(v_agile->'release') as s(id uuid, task_id uuid)
    where r.id = s.id and r.milestone_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id and t.duration = 0)
      and not exists (select 1 from public.release o where o.milestone_id = s.task_id);
  update public.sprint x set phase_id = s.task_id
    from jsonb_to_recordset(v_agile->'sprint') as s(id uuid, task_id uuid)
    where x.id = s.id and x.phase_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id and t.in_sprints);
  perform set_config('app.item_cause', '', true);
end $$;

select app.install_archive_guards();
