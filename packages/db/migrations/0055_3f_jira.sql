-- Step 3f-b, the Jira import (docs/delivery-and-agile.md sections 16 and 21; docs/architecture.md
-- sections 3.14 and 4.1). A project manager brings a previous supplier's or the client's Jira issues into
-- the backlog from a file exported from Jira, through the same preview, apply and undo as the import from
-- Microsoft Project and Excel. Almodeer connects to no Jira (decision E58).
--
-- What this adds:
--   * plan_task.external_key: the Jira issue key an item came from (WGA-12), unique in the project, so a
--     second import of the same file skips what is already here;
--   * item_state.cause 'jira': an imported item's first history row, marked "From Jira". A done issue's
--     row carries the day Jira says it was done, and counts in no sprint (it is in none);
--   * jira_import: the file (its key in the file store, its fingerprint, its name and format), the choices
--     made in the preview, how many issues were read, brought in and already here, what was left out by
--     kind, the rows the import made with their keys, versions, Jira sprints and done days, the releases
--     it made, who imported it and when, and who undid it and when. As cost_import is for finance's file;
--   * app.apply_jira_import, app.undo_jira_import: the import as one change, and its undo, both run as
--     the manager who calls them, under row-level security, so they write nothing that manager could not
--     write by hand;
--   * app.jira_item: an imported item's key, its Jira sprints and the day Jira says it was done, for
--     those who read the plan, to show in its history.
--
-- Who may do what (enforced here and tested in test/jira.test.ts):
--   import from Jira, and undo it:   the project's managers (app.manages_project)
--   read jira_import:                the managers only; nobody else, of any role
--   write jira_import:               nobody directly: app.apply_jira_import records an import, and
--                                    app.undo_jira_import its undo
--   read an item's Jira history:     those who read the plan (app.sees_plan), through app.jira_item
-- A Jira import creates no person: an assignee not on the project is listed in the preview and their
-- items come in unassigned.

-- The Jira key an item came from.
alter table plan_task add column external_key text check (external_key ~ '^[A-Z][A-Z0-9_]*-[0-9]+$' and length(external_key) <= 64);
create unique index plan_task_external_key_idx on plan_task(project_id, external_key) where external_key is not null;

-- An imported item's first history row is marked as from Jira. The causes are listed with migration
-- 0076's `return`: a database that already has 0076 runs this file after it, and may hold returned items.
alter table item_state drop constraint item_state_cause_check;
alter table item_state add constraint item_state_cause_check check (cause in ('change', 'close', 'cancel', 'restore', 'jira', 'return'));

create table jira_import (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  file_key text not null check (length(file_key) between 1 and 300),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  file_name text not null check (length(file_name) between 1 and 255),
  format text not null check (format in ('csv', 'xml')),
  -- Statuses to columns, fix versions to releases (or made, or left without), other issue types as
  -- stories or tasks, and whether Jira's due dates came in as deadlines.
  choices jsonb not null check (jsonb_typeof(choices) = 'object' and octet_length(choices::text) <= 64000),
  issues_read integer not null check (issues_read between 1 and 2000),
  issues_imported integer not null check (issues_imported between 1 and 2000),
  issues_here integer not null check (issues_here >= 0),
  -- Counts by kind of what was not brought in: comments, attachments, labels and the rest.
  left_out jsonb not null check (jsonb_typeof(left_out) = 'object' and octet_length(left_out::text) <= 4000),
  -- Each row the import made, by its id: its key, its version once made, the people it was given, its
  -- Jira sprints and done day.
  tasks jsonb not null check (jsonb_typeof(tasks) = 'object'),
  releases uuid[] not null default '{}',
  -- The links the import made between its rows.
  links uuid[] not null default '{}',
  imported_by uuid not null references app_user(id),
  imported_at timestamptz not null default now(),
  undone_by uuid references app_user(id),
  undone_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  check (issues_imported + issues_here <= issues_read),
  check ((undone_at is null) = (undone_by is null))
);
create index jira_import_project_idx on jira_import(project_id, imported_at desc);

-- An import is undone once, and nothing else about it changes.
create function app.check_jira_import() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if old.undone_at is not null or new.undone_at is null
     or (to_jsonb(new) - 'undone_at' - 'undone_by') <> (to_jsonb(old) - 'undone_at' - 'undone_by') then
    raise exception 'an import is undone once, and nothing else about it changes' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger jira_import_check before update on jira_import for each row execute function app.check_jira_import();

-- The audit: the import and its undo, with the counts, never a name, summary or description.
create function app.audit_jira_import() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), new.org_id, new.project_id, app.user_id(), case tg_op when 'INSERT' then 'jira_import.import' else 'jira_import.undo' end,
    'jira_import', new.id, jsonb_build_object('format', new.format, 'read', new.issues_read, 'imported', new.issues_imported, 'here', new.issues_here));
  return null;
end $$;
create trigger jira_import_audit after insert or update on jira_import for each row execute function app.audit_jira_import();

-- Records an import, for app.apply_jira_import alone: nobody writes jira_import directly. It records
-- only what the caller's own transaction has just brought in: every row it lists is in the project under
-- its key, was made in this transaction (its created_at is the transaction's now()) and belongs to no
-- import that stands; every release and link it lists was made in this transaction too. So a direct call can record nothing the import did not do.
create function app.record_jira_import(p jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid := (p->>'project')::uuid;
begin
  if v_project is null or not coalesce(app.manages_project(v_project), false) then
    raise exception 'notAllowed' using errcode = '42501', detail = 'Only the project''s managers import from Jira.';
  end if;
  if jsonb_typeof(p->'tasks') is distinct from 'object'
     or exists (select 1 from jsonb_each(p->'tasks') e
                where not exists (select 1 from public.plan_task t where t.id = e.key::uuid and t.project_id = v_project
                                    and t.external_key = e.value->>'key' and t.created_at = now())
                   or exists (select 1 from public.jira_import j where j.project_id = v_project and j.undone_at is null and j.tasks ? e.key))
     or exists (select 1 from jsonb_array_elements_text(coalesce(p->'releases', '[]')) r
                where not exists (select 1 from public.release x where x.id = r::uuid and x.project_id = v_project and x.created_at = now()))
     or exists (select 1 from jsonb_array_elements_text(coalesce(p->'links', '[]')) l
                where not exists (select 1 from public.task_link x where x.id = l::uuid and x.project_id = v_project and x.created_at = now())) then
    raise exception 'invalid import' using errcode = '23514', detail = 'An import records only what it has just brought in.';
  end if;
  insert into public.jira_import (id, org_id, project_id, file_key, sha256, file_name, format, choices, issues_read, issues_imported, issues_here, left_out,
                                  tasks, releases, links, imported_by)
  values ((p->>'id')::uuid, app.org_id(), v_project, p->'file'->>'key', p->'file'->>'sha256', p->'file'->>'name', p->'file'->>'format',
    p->'choices', (p->>'read')::integer, (select count(*) from jsonb_object_keys(p->'tasks'))::integer, (p->>'here')::integer, p->'leftOut', p->'tasks',
    array(select jsonb_array_elements_text(coalesce(p->'releases', '[]'))::uuid), array(select jsonb_array_elements_text(coalesce(p->'links', '[]'))::uuid),
    app.user_id());
end $$;

-- Brings Jira's issues into the backlog as one change (section 16.3), as the manager who calls it. The
-- server reads the file again and works out every row against the project as it is now; this writes
-- them. `p_import` holds:
--   file:      { key, sha256, name, format }
--   choices:   what the manager chose in the preview, kept as they were made
--   read, here: how many issues the file held, and how many of them were already here, skipped by key
--   leftOut:   counts by kind of what is not brought in
--   releases:  [{ name }], the releases the manager chose to make for fix versions
--   rows:      in order, parents before their children and the backlog's items in Jira's rank:
--              { key, kind, name, notes, estimate, column, status, deadline, people: [person ids],
--                parentRow (an earlier row) or parentTask (a row of the plan), release (a release of the
--                project) or madeRelease (one of `releases`), sprints: [names], doneOn }
--   links:     [{ from, to }] between rows: `to` waits for `from` to finish
-- Items take their places at the foot of the backlog, in order, outside any sprint. Each item's first
-- history row is marked as from Jira, a done one's dated the day Jira says it was done (never after
-- today). Returns the import.
create function app.apply_jira_import(p_project uuid, p_import jsonb, p_today date) returns uuid
language plpgsql volatile set search_path = pg_catalog, public, pg_temp as $$
declare
  v_import uuid := app.uuidv7();
  v_org uuid := app.org_id();
  v_ids uuid[] := '{}';
  v_releases uuid[] := '{}';
  v_links uuid[];
  v_tasks jsonb;
  v_id uuid;
  v_parent uuid;
  v_status task_status;
  r record;
begin
  if p_project is null or not coalesce(app.manages_project(p_project), false) then
    raise exception 'notAllowed' using errcode = '42501', detail = 'Only the project''s managers import from Jira.';
  end if;
  if not exists (select 1 from public.agile_setup a where a.project_id = p_project) then
    raise exception 'notInSprints' using errcode = '22023', detail = 'Jira''s issues come into a backlog, which only a project whose work runs in sprints has.';
  end if;
  if p_today is null or jsonb_typeof(p_import->'rows') is distinct from 'array' or jsonb_array_length(p_import->'rows') not between 1 and 2000 then
    raise exception 'invalid import' using errcode = '23514';
  end if;
  -- One import at a time on a project, so two never bring the same key in.
  perform pg_advisory_xact_lock(hashtextextended(p_project::text || 'jira_import', 0));
  if exists (select 1 from public.plan_task t join jsonb_array_elements(p_import->'rows') x on t.external_key = x->>'key' where t.project_id = p_project) then
    raise exception 'alreadyHere' using errcode = '22023', detail = 'An issue of this import is already in the project.';
  end if;
  perform set_config('app.item_cause', 'jira', true);

  for r in select x from jsonb_array_elements(coalesce(p_import->'releases', '[]')) with ordinality as e(x, n) order by n loop
    v_id := app.uuidv7();
    insert into public.release (id, org_id, project_id, number, name, created_by)
    values (v_id, v_org, p_project, (select coalesce(max(x.number), 0) + 1 from public.release x where x.project_id = p_project), btrim(r.x->>'name'), app.user_id());
    v_releases := v_releases || v_id;
  end loop;

  for r in select x, (n - 1)::integer as i from jsonb_array_elements(p_import->'rows') with ordinality as e(x, n) order by n loop
    if (r.x->>'parentRow')::integer >= r.i then raise exception 'invalid import' using errcode = '23514'; end if;
    v_parent := coalesce(v_ids[(r.x->>'parentRow')::integer + 1], (r.x->>'parentTask')::uuid);
    v_status := coalesce((r.x->>'status')::task_status, 'not_started');
    v_id := app.uuidv7();
    -- The item's first history row takes the day Jira says it was done, never after today.
    perform set_config('app.today', least(coalesce((r.x->>'doneOn')::date, p_today), p_today)::text, true);
    insert into public.plan_task (id, org_id, project_id, parent_id, position, name, duration, kind, notes, estimate, board_column_id, status,
                                  percent_complete, release_id, deadline, external_key, created_by)
    values (v_id, v_org, p_project, v_parent,
      (select coalesce(max(t.position) + 1024, 0) from public.plan_task t where t.project_id = p_project and t.parent_id is not distinct from v_parent),
      r.x->>'name', 1, (r.x->>'kind')::task_kind, nullif(r.x->>'notes', ''), (r.x->>'estimate')::numeric, (r.x->>'column')::uuid, v_status,
      case v_status when 'done' then 100 when 'in_progress' then 1 else 0 end,
      coalesce(v_releases[(r.x->>'madeRelease')::integer + 1], (r.x->>'release')::uuid), (r.x->>'deadline')::date, r.x->>'key', app.user_id());
    perform set_config('app.today', p_today::text, true);
    insert into public.task_assignment (id, org_id, project_id, task_id, person_id, allocation)
    select app.uuidv7(), v_org, p_project, v_id, p::uuid, 100 from jsonb_array_elements_text(coalesce(r.x->'people', '[]')) p;
    v_ids := v_ids || v_id;
  end loop;

  with made as (
    insert into public.task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
    select app.uuidv7(), v_org, p_project, v_ids[(l->>'from')::integer + 1], v_ids[(l->>'to')::integer + 1], 'FS', 0, 'd'
    from jsonb_array_elements(coalesce(p_import->'links', '[]')) l
    returning id)
  select coalesce(array_agg(id), '{}') into v_links from made;

  select jsonb_object_agg(t.id::text, jsonb_strip_nulls(jsonb_build_object('key', t.external_key, 'version', t.version,
           'people', (select coalesce(jsonb_agg(a.person_id order by a.person_id), '[]') from public.task_assignment a where a.task_id = t.id),
           'sprints', coalesce(p_import->'rows'->(u.n - 1)::integer->'sprints', '[]'), 'doneOn', p_import->'rows'->(u.n - 1)::integer->'doneOn')))
  into v_tasks
  from unnest(v_ids) with ordinality as u(id, n) join public.plan_task t on t.id = u.id;

  perform app.record_jira_import(jsonb_build_object('id', v_import, 'project', p_project, 'file', p_import->'file', 'choices', coalesce(p_import->'choices', '{}'),
    'read', (p_import->>'read')::integer, 'here', coalesce((p_import->>'here')::integer, 0), 'leftOut', coalesce(p_import->'leftOut', '{}'),
    'tasks', v_tasks, 'releases', to_jsonb(v_releases), 'links', to_jsonb(v_links)));
  perform set_config('app.item_cause', '', true);
  return v_import;
end $$;

-- Takes a Jira import back out, as one change (section 16.3), for the project's managers: every row it
-- made, the links it made between them and the releases it made go, while nobody has done anything with
-- them since; otherwise nothing is removed (changedElsewhere). Anything since is: a change to an imported
-- row (its version), a person given or taken off one, a link to or from one that the import did not make,
-- a row added under one, a release it made used or changed, and a row of any other table that points at
-- one (a comment, a check-in, an answer, a share, a file, a decision, a budget line, a due rule, an
-- acceptance, a RACI or quality check, a progress draft, a sprint's phase, a review's or retrospective's
-- "became"...): every foreign key to plan_task is found in the catalog, so a table added later is covered
-- without changing this. It runs as the tables' owner, so a row the manager could not read still stops it,
-- and it holds the imported rows while it checks, so nothing new can point at them before they go. Returns
-- how many rows went.
create function app.undo_jira_import(p_import uuid) returns integer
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
  -- Every other table that points at a row of the plan. Its own history (item_state) changes with its
  -- version, which is checked above, as are its people, its links and the rows under it.
  for fk in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[array_position(c.confkey,
      (select f.attnum from pg_catalog.pg_attribute f where f.attrelid = c.confrelid and f.attname = 'id'))]
    where c.contype = 'f' and c.confrelid = 'public.plan_task'::regclass
      and c.conrelid not in ('public.plan_task'::regclass, 'public.task_link'::regclass, 'public.task_assignment'::regclass, 'public.item_state'::regclass)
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

-- An imported item's key, the sprints it was in in Jira and the day Jira says it was done, for those
-- who read the plan, from the import that brought it in while that import stands.
create function app.jira_item(p_task uuid) returns table (key text, sprints text[], done_on date, imported_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select e->>'key', array(select jsonb_array_elements_text(coalesce(e->'sprints', '[]'))), (e->>'doneOn')::date, i.imported_at
  from public.plan_task t
  join public.jira_import i on i.project_id = t.project_id and i.undone_at is null and i.tasks ? p_task::text
  cross join lateral (select i.tasks->p_task::text as e) x
  where t.id = p_task and t.org_id = app.org_id() and app.sees_plan(t.project_id)
  order by i.imported_at desc
  limit 1
$$;

-- Row-level security: the managers read an import. Nobody writes one directly: app.record_jira_import
-- records it for app.apply_jira_import, and app.undo_jira_import records its undo.
alter table jira_import enable row level security;
create policy jira_import_select on jira_import for select using (org_id = app.org_id() and app.manages_project(project_id));

-- Privileges.
revoke execute on all functions in schema app from public;
grant select on jira_import to almodeer_app;
grant execute on function
  app.apply_jira_import(uuid, jsonb, date),
  app.record_jira_import(jsonb),
  app.undo_jira_import(uuid),
  app.jira_item(uuid)
  to almodeer_app;
