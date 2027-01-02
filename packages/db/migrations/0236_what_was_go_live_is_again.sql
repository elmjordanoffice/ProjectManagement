-- Two links to a task that came after the deletion and its undo are kept by them too, as the others are (docs/architecture.md section 3.14):
-- which milestone is go-live (migration 0221), and the task made of what a closure pack was accepted with (migration 0225). Without them
-- another milestone on the same day was go-live once the deletion was undone, and the exceptions asked for a task a second time.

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
               from public.sprint x where x.phase_id = any (v_all)),
    -- Which milestone was go-live, by its name or by its day, and the contract's date then.
    'project', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'task_id', app.benefit_key_milestone(p.id), 'finishes_on', p.finishes_on)), '[]')
                from public.project p where p.id = p_project and app.benefit_key_milestone(p.id) = any (v_all)),
    'closure_pack', (select coalesce(jsonb_agg(jsonb_build_object('id', c.outgoing_id, 'task_id', c.exceptions_task_id)), '[]')
                     from public.closure_pack c where c.exceptions_task_id = any (v_all)));
  v_trash := app.delete_plan_rows(p_project, p_tasks);
  update public.plan_trash set saved = saved || jsonb_build_object('agile', v_saved) where id = v_trash;
  return v_trash;
end $$;

create or replace function app.restore_tasks(p_trash uuid) returns table (task_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_agile jsonb;
  v_go_live uuid;
  v_new_day date;
begin
  select x.saved->'agile' into v_agile from public.plan_trash x where x.id = p_trash and x.org_id = app.org_id() and x.deleted_by = app.user_id();
  -- Go-live is go-live again, unless another has been since and the contract's date moved with it. Where the date alone was changed,
  -- go-live comes back with the new one, as it would have taken it had it been there.
  select s.task_id, case when p.finishes_on <> s.finishes_on then p.finishes_on end into v_go_live, v_new_day
    from public.project p join jsonb_to_recordset(v_agile->'project') as s(id uuid, task_id uuid, finishes_on date) on s.id = p.id
    where p.go_live_task_id is null or p.finishes_on = s.finishes_on;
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
        || case when (s.r->>'id')::uuid = v_go_live and v_new_day is not null
             then jsonb_build_object('deadline', v_new_day, 'alt_deadline', null, 'alt_deadline_source', null) else '{}' end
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
  -- Another milestone on the same day was named go-live as the rows came back: what was go-live has its name again.
  update public.project p set go_live_task_id = t.id from public.plan_task t
    where t.id = v_go_live and p.id = t.project_id and p.go_live_task_id is distinct from t.id;
  update public.closure_pack c set exceptions_task_id = s.task_id
    from jsonb_to_recordset(v_agile->'closure_pack') as s(id uuid, task_id uuid)
    where c.outgoing_id = s.id and c.exceptions_task_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id);
  perform set_config('app.item_cause', '', true);
end $$;
