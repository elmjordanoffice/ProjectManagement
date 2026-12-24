-- What a server review of 24 December 2026 found last (docs/architecture.md section 4.2): a note that becomes a task holds
-- its sprint, a delivered release takes no open item from Jira, a draft closure pack names a change request by the number it
-- goes by now, and no function is open to every role of the database. Each function replaced keeps its signature, its checks
-- and its grants.

-- A "What we will try" note becomes a task in a planned or active sprint (migration 0044). The sprint is taken, for share, before
-- it is checked, as planning an item takes it (migration 0076), so a sprint closed or cancelled in the same moment gets no task.
create or replace function app.note_to_task(p_note uuid, p_sprint uuid, p_owner uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  n public.retro_note;
  v_id uuid;
begin
  select * into n from public.retro_note where id = p_note and org_id = app.org_id() for update;
  if n.id is null or not app.reads_team_records(n.project_id) then raise exception 'note not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(n.project_id) then raise exception 'only the managers and the team lead make a note a task' using errcode = '42501'; end if;
  if n.list <> 'try' then raise exception 'notATry' using errcode = '22023'; end if;
  if n.became_task_id is not null or n.became_entry_id is not null then raise exception 'alreadyBecame' using errcode = '22023'; end if;
  perform 1 from public.sprint x where x.id = p_sprint and x.project_id = n.project_id and x.state in ('planned', 'active') for share;
  if not found then
    raise exception 'sprintNotOpen' using errcode = '22023';
  end if;
  if p_owner is not null and not exists (select 1 from public.person pe where pe.id = p_owner and pe.project_id = n.project_id) then
    raise exception 'person not found' using errcode = 'P0002';
  end if;
  v_id := app.add_item(n.project_id, 'task', n.body, p_sprint, p_sprint, p_owner, p_today);
  update public.retro_note set became_task_id = v_id where id = n.id;
  return v_id;
end $$;

-- Jira's issues, brought into the backlog as one change (migration 0055), with one rule more: an item that isn't done doesn't go
-- into a release that is delivered. The server leaves it without a release and the preview says so; this refuses one that is sent all the same.
create or replace function app.apply_jira_import(p_project uuid, p_import jsonb, p_today date) returns uuid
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
  -- What a release delivered is settled: it takes in what was done, and nothing that is still open. Each release named is held, so none is delivered meanwhile.
  perform 1 from public.release d where d.project_id = p_project and d.id in (select (x->>'release')::uuid from jsonb_array_elements(p_import->'rows') x) order by d.id for share;
  if exists (select 1 from jsonb_array_elements(p_import->'rows') x join public.release d on d.id = (x->>'release')::uuid
             where d.project_id = p_project and d.delivered_at is not null and x->>'status' is distinct from 'done') then
    raise exception 'alreadyDelivered' using errcode = '22023', detail = 'An item that isn''t done doesn''t go into a release that is delivered.';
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

-- The items of a pack (migration 0108). A draft composes its lines from them, so its papers go by the number they carry now
-- (migration 0173); an approved pack keeps the words it was approved with.
create or replace function app.pack_items(p_pack uuid)
returns table (id uuid, item_type text, item_id uuid, place integer, title text, description text, kind text, label text,
  version_number integer, version_count integer, lifecycle text, dated_on date, flagged boolean, file_name text, content_type text, identity text, state text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.reads_pack(p_pack) then return; end if;
  return query
  select i.id, i.item_type, i.item_id, i.place, i.title, i.description, i.kind,
    case when o.status = 'draft' then coalesce(f.label, i.label) else i.label end, i.version_number, i.version_count, i.lifecycle, i.dated_on,
    i.flagged, i.file_name, i.content_type, i.identity::text,
    case when f.identity is null or (i.item_type <> 'plan' and i.item_type <> 'outgoing' and f.file_key is null) then 'gone'
         when f.identity is distinct from i.identity::text or not f.offered then 'changed' else 'ready' end
  from public.closure_pack_item i join public.closure_pack c on c.outgoing_id = i.pack_id join public.outgoing o on o.id = i.pack_id
  left join lateral app.pack_item_facts(i.project_id, c.party_id, i.item_type, i.item_id) f on true
  where i.pack_id = p_pack order by i.place, i.id;
end $$;

-- A draft composed before a change request went by its own number says the old one until it is composed again, and could be
-- approved so: its papers, the names their files get in the package, the change requests still open, and what Deputy's letter
-- calls them take the number they carry now. What a manager wrote in the letter is theirs, and stays: the page says that the pack
-- changed after it was written.
do $$
declare
  pack record;
  papers jsonb;
  numbers jsonb;
  v jsonb;
  written text;
begin
  perform app.open_archive_writes();
  for pack in select o.id, o.project_id, o.content from public.outgoing o where o.kind::text = 'closure_pack' and o.status = 'draft' loop
    v := pack.content;
    -- Each change request that the draft calls by another number than its own: by its id, and by the number it is called by.
    select jsonb_object_agg(p.id::text, n.number), jsonb_object_agg(x.said, n.number) into papers, numbers
    from (
      select i->>'id' as id, i->>'label' as said from jsonb_array_elements(case when jsonb_typeof(v->'items') = 'array' then v->'items' else '[]' end) i where i->>'type' = 'outgoing'
      union
      select l->>'id', substring(l->>'text' from '^CR-([0-9]+): ') from jsonb_array_elements(case when jsonb_typeof(v->'open') = 'array' then v->'open' else '[]' end) l where l->>'type' = 'change') x
    join public.outgoing p on p.id::text = x.id and p.project_id = pack.project_id and p.kind = 'change_request'
    cross join lateral (select app.paper_number(p.kind, p.content, p.sequence)::text as number) n
    where x.said <> n.number;
    continue when papers is null;
    if jsonb_typeof(v->'items') = 'array' then
      v := jsonb_set(v, '{items}', (
        select coalesce(jsonb_agg(case when i->>'type' = 'outgoing' and papers ? (i->>'id')
            then i || jsonb_build_object('label', papers->(i->>'id'), 'file', regexp_replace(i->>'file', '^CR-[0-9]+', 'CR-' || (papers->>(i->>'id')))) else i end order by at), '[]')
        from jsonb_array_elements(v->'items') with ordinality x(i, at)));
    end if;
    if jsonb_typeof(v->'open') = 'array' then
      v := jsonb_set(v, '{open}', (
        select coalesce(jsonb_agg(case when l->>'type' = 'change' and papers ? (l->>'id')
            then l || jsonb_build_object('text', left(regexp_replace(l->>'text', '^CR-[0-9]+', 'CR-' || (papers->>(l->>'id'))), 500)) else l end order by at), '[]')
        from jsonb_array_elements(v->'open') with ordinality x(l, at)));
    end if;
    for written in select k from jsonb_object_keys(case when jsonb_typeof(v->'letter') = 'object' then v->'letter' else '{}' end) k where jsonb_typeof(v->'letter'->k->'sentences') = 'array' loop
      v := jsonb_set(v, array['letter', written, 'sentences'], (
        select coalesce(jsonb_agg(case when s->>'origin' = 'deputy' then s || jsonb_build_object('text', left((
              -- Cut at each number and joined again, so that a number just written is never read as an old one.
              select string_agg(case when k = 1 then part else coalesce(numbers->>substring(part from '^[0-9]+'), substring(part from '^[0-9]+')) || regexp_replace(part, '^[0-9]+', '') end, 'CR-' order by k)
              from regexp_split_to_table(s->>'text', 'CR-(?=[0-9])') with ordinality y(part, k)), 800)) else s end order by at), '[]')
        from jsonb_array_elements(v->'letter'->written->'sentences') with ordinality x(s, at)));
    end loop;
    update public.outgoing o set content = v, updated_at = now(), version = o.version + 1 where o.id = pack.id;
  end loop;
  perform app.close_archive_writes();
end $$;

-- A function made without a word about it may be run by every role of the database. The app's role was given each of these by
-- name, and it alone runs them.
revoke execute on function
  app.add_working_days(uuid, date, integer),
  app.ask_for_word(uuid, text, uuid[], uuid, text, locale, jsonb),
  app.close_sprint(uuid, integer, jsonb, uuid, date),
  app.delete_private_review(uuid),
  app.leads_organisation(),
  app.my_word_requests(uuid),
  app.not_heard(uuid),
  app.paper_number(outgoing_kind, jsonb, integer),
  app.portfolio_figure_keys(),
  app.save_private_review(uuid, text, text, text),
  app.valid_portfolio_figures(jsonb)
  from public;
