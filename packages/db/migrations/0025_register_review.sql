-- Step 3b, fourth part: what the review of the step found in the database (docs/spaces-and-registers.md
-- sections 8, 10 and 16; docs/architecture.md section 4.1).
--
-- A slip is the managers' and its owner's. A slip decision exists only because an owner checked in
-- "will miss", and it names that owner, so its row is a confidence level tied to a person: the sponsor
-- reads no slip decision, and the sponsor is never named among a slip's people (decision E32). If the
-- project manager needs the sponsor's agreement to move a date, that is a decision of its own.
--
-- A task's history (app.task_history, which runs as its owner for anyone who sees the plan) hands
-- the managers every event on the task, and everyone else only the plan's own events (the task, its
-- links, its assignments and its comments) and their own check-ins and progress drafts: a draft
-- letter of the matrix, a quality check or a decision is read from its own table, under its own rules,
-- or not at all.
--
-- Applying a proposed change of an entry's status sets its closing date as app.set_entry_status does:
-- the project's today when the entry leaves its open status, none when it reopens. app.apply_proposal
-- now takes the project's date for that.
--
-- A draft code composed (a stakeholder row from the team list, a message from a reporting obligation)
-- that Deputy fills becomes Deputy's, with Deputy's reason, so its sheet shows Deputy's edge and why;
-- a confirmed row, or a draft a manager or a carried-over plan wrote, never does.
--
-- Deputy's work on a decision is seen by both managers whoever asked for it (app.decision_runs), and a
-- decision has at most one run of each kind queued or running at a time.

-- The sponsor reads no slip decision.
drop policy decision_select on decision;
create policy decision_select on decision for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (
    kind <> 'request'
    and app.names_me(null, involved_person_ids || agreed_with_person_ids)
    and (app.register_role(project_id) = 'team' or (kind <> 'slip' and app.register_role(project_id) = 'sponsor')))));

-- As migration 0021 has it, and the sponsor is never added to a slip's people. The refusal is a named
-- one, which the app words.
create or replace function app.check_register_people() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_kind party_kind;
begin
  if tg_table_name in ('register_entry', 'communication_item') then
    if new.owner_person_id is not null and (tg_op = 'INSERT' or new.owner_person_id is distinct from old.owner_person_id)
       and not app.on_our_side(new.owner_person_id, new.project_id) then
      raise exception 'an owner is a person of the project on our side' using errcode = '23514';
    end if;
    if exists (
      select 1 from unnest(new.named_person_ids) n
      where (tg_op = 'INSERT' or n <> all (old.named_person_ids)) and not app.on_our_side(n, new.project_id)) then
      raise exception 'the people named are people of the project on our side' using errcode = '23514';
    end if;
  elsif tg_table_name = 'stakeholder' then
    select pa.kind into v_kind from public.party pa where pa.id = new.party_id and pa.project_id = new.project_id;
    if new.person_id is not null and not exists (
      select 1 from public.person pe where pe.id = new.person_id and pe.party_id = new.party_id) then
      raise exception 'a stakeholder row about a person is on their party' using errcode = '23514';
    end if;
    if new.relationship_owner_id is not null and (tg_op = 'INSERT' or new.relationship_owner_id is distinct from old.relationship_owner_id)
       and not app.on_our_side(new.relationship_owner_id, new.project_id) then
      raise exception 'a relationship owner is a person of the project on our side' using errcode = '23514';
    end if;
    if new.origin = 'deputy' and v_kind in ('internal', 'sponsor') and (new.influence is not null or new.interest is not null) then
      raise exception 'Deputy rates no one on our side' using errcode = '23514';
    end if;
  elsif tg_table_name = 'decision' then
    if exists (
      select 1 from unnest(new.involved_person_ids || new.agreed_with_person_ids) n
      where not exists (select 1 from public.person pe where pe.id = n and pe.project_id = new.project_id)
        and (tg_op = 'INSERT' or n <> all (old.involved_person_ids || old.agreed_with_person_ids))) then
      raise exception 'the people of a decision are people of the project' using errcode = '23514';
    end if;
    if new.kind = 'slip' and exists (
      select 1 from unnest(new.involved_person_ids || new.agreed_with_person_ids) n
      join public.person pe on pe.id = n and pe.project_id = new.project_id
      join public.project_member pm on pm.project_id = new.project_id and pm.user_id = pe.user_id and pm.role = 'sponsor'
      where tg_op = 'INSERT' or n <> all (old.involved_person_ids || old.agreed_with_person_ids)) then
      raise exception 'sponsorOnSlip' using errcode = '22023';
    end if;
    if new.finding_id is not null and (tg_op = 'INSERT' or new.finding_id is distinct from old.finding_id) and not exists (
      select 1 from public.finding f where f.id = new.finding_id and f.project_id = new.project_id) then
      raise exception 'a decision comes from an issue of its own project' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

-- A task's history: every event for the managers; for anyone else who sees the plan, the plan's own
-- events and their own check-ins and progress drafts.
create or replace function app.task_history(p_task uuid)
returns table (at timestamptz, actor_id uuid, actor_name text, action text, details jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select e.at, e.actor_user_id, u.name, e.action, e.details
  from public.audit_event e
  left join public.app_user u on u.id = e.actor_user_id
  join public.plan_task pt on pt.id = p_task and pt.org_id = app.org_id() and app.sees_plan(pt.project_id)
  where e.org_id = app.org_id()
    and (e.subject_id = p_task or e.details->>'task' = p_task::text)
    and (app.manages_project(pt.project_id)
         or split_part(e.action, '.', 1) in ('plan_task', 'task_link', 'task_assignment', 'task_comment')
         or (split_part(e.action, '.', 1) in ('commitment', 'progress_draft') and coalesce(app.is_me((e.details->>'person')::uuid), false)))
  order by e.at desc
  limit 100
$$;

-- Applies a proposed change, only while its row is still at the version the proposal read and still
-- confirmed; otherwise the proposal is marked stale and nothing is applied. Setting a row aside needs
-- the manager's reason. A change of an entry's status sets its closing date with it, as
-- app.set_entry_status does: the project's today when the entry leaves its open status, none when it
-- returns to it, the proposal's own date when it gives one. The managers only. Returns 'applied' or
-- 'stale'.
drop function app.apply_proposal(uuid, text);
create function app.apply_proposal(p_id uuid, p_reason text, p_today date) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  p public.register_proposal;
  v_version integer;
  v_state register_state;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_columns text[];
  v_changes jsonb;
  e public.register_entry;
  v_open text;
  v_status text;
begin
  select * into p from public.register_proposal where id = p_id and org_id = app.org_id() for update;
  if p.id is null or not app.manages_project(p.project_id) then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  if p.state <> 'open' then raise exception 'notOpen' using errcode = '22023'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if p.action = 'set_aside' and (v_reason is null or length(v_reason) > 500) then
    raise exception 'a confirmed row is set aside with a reason' using errcode = '23514';
  end if;
  execute format('select version, state from public.%I where id = $1 and project_id = $2 for update', p.subject_table)
    into v_version, v_state using p.subject_id, p.project_id;
  if v_version is distinct from p.read_version or v_state is distinct from 'confirmed' then
    update public.register_proposal set state = 'stale', decided_by = app.user_id(), decided_at = now() where id = p.id;
    return 'stale';
  end if;
  perform set_config('app.register_act', 'proposal:' || p.id, true);
  if p.action = 'set_aside' then
    execute format('update public.%I set state = ''set_aside'', set_aside_reason = $1 where id = $2', p.subject_table) using v_reason, p.subject_id;
  else
    v_changes := p.changes;
    if p.subject_table = 'register_entry' and p.changes ? 'status' then
      select * into e from public.register_entry where id = p.subject_id;
      v_open := case e.kind when 'benefit' then 'planned' else 'open' end;
      v_status := coalesce(p.changes->>'status', e.status);
      v_changes := v_changes || jsonb_build_object('closed_on', case
        when v_status = v_open then null
        when p.changes ? 'closed_on' and jsonb_typeof(p.changes->'closed_on') = 'string' then p.changes->>'closed_on'
        when e.status = v_open then p_today::text
        else e.closed_on::text end);
    end if;
    select array_agg(k order by k) into v_columns
    from jsonb_object_keys(v_changes) k where k = any (app.proposable_columns(p.subject_table));
    execute format('update public.%1$I t set (%2$s) = (select %3$s from jsonb_populate_record(t, $1) r) where t.id = $2',
      p.subject_table,
      (select string_agg(quote_ident(c), ', ') from unnest(v_columns) c),
      (select string_agg('r.' || quote_ident(c), ', ') from unnest(v_columns) c))
      using v_changes, p.subject_id;
  end if;
  perform set_config('app.register_act', '', true);
  update public.register_proposal set state = 'applied', decided_by = app.user_id(), decided_at = now() where id = p.id;
  return 'applied';
end $$;

-- As migration 0021 has it, and a draft code composed that Deputy fills becomes Deputy's: its origin
-- moves from the team list or the contract to Deputy while it is still a draft.
create or replace function app.register_state() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_user uuid := app.user_id();
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' then
    -- The database's own writes keep what they set: app.restore_tasks puts rows back as they were.
    if v_owner then
      if new.state <> 'draft' and new.confirmed_by is not null then new.confirmed_at := coalesce(new.confirmed_at, now()); end if;
      if new.state = 'set_aside' then new.set_aside_at := coalesce(new.set_aside_at, now()); end if;
      return new;
    end if;
    if new.state = 'set_aside' then
      raise exception 'a row starts as a draft or confirmed' using errcode = '23514';
    end if;
    if new.state = 'confirmed' then
      new.confirmed_by := coalesce(v_user, new.confirmed_by);
      new.confirmed_at := coalesce(new.confirmed_at, now());
    else
      new.confirmed_by := null;
      new.confirmed_at := null;
    end if;
    new.set_aside_by := null;
    new.set_aside_at := null;
    new.set_aside_reason := null;
    new.version := 1;
    return new;
  end if;
  if old.state = 'set_aside' and not v_owner then
    raise exception 'a row set aside stays as it was' using errcode = '42501';
  end if;
  if old.state = 'confirmed' and new.state = 'draft' then
    raise exception 'a confirmed row does not go back to a draft' using errcode = '23514';
  end if;
  if new.origin is distinct from old.origin and new.origin <> 'manager' and not v_owner
     and not (new.origin = 'deputy' and old.origin in ('team', 'contract') and old.state = 'draft' and new.state = 'draft') then
    raise exception 'a row changed by a manager becomes theirs' using errcode = '23514';
  end if;
  if new.origin = 'manager' and old.origin is distinct from 'manager' then
    new.why := null;
  end if;
  if new.state = 'confirmed' and old.state = 'draft' then
    new.confirmed_by := coalesce(v_user, new.confirmed_by);
    new.confirmed_at := now();
  else
    new.confirmed_by := old.confirmed_by;
    new.confirmed_at := old.confirmed_at;
  end if;
  if new.state = 'set_aside' and old.state <> 'set_aside' then
    if old.state = 'confirmed' and new.set_aside_reason is null then
      raise exception 'a confirmed row is set aside with a reason' using errcode = '23514';
    end if;
    new.set_aside_by := coalesce(v_user, new.set_aside_by);
    new.set_aside_at := now();
  elsif new.state <> 'set_aside' then
    new.set_aside_by := null;
    new.set_aside_at := null;
    new.set_aside_reason := null;
  else
    new.set_aside_by := old.set_aside_by;
    new.set_aside_at := old.set_aside_at;
  end if;
  -- A generated column is not yet computed in a trigger before the write, so it is left out.
  if (to_jsonb(new) - 'version' - 'updated_at' - 'subject_key') is distinct from (to_jsonb(old) - 'version' - 'updated_at' - 'subject_key') then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- Deputy's runs on a decision still queued or running, for either manager whoever asked for them.
create function app.decision_runs(p_decision uuid) returns integer
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select count(*)::integer from public.job j
  where j.subject_id = p_decision and j.org_id = app.org_id() and j.kind in ('decision_options', 'check_request')
    and j.status in ('queued', 'running')
    and exists (select 1 from public.decision d where d.id = p_decision and d.org_id = app.org_id() and app.manages_project(d.project_id))
$$;

-- One run of each kind at a time on a decision. A second one queued before this rule, if any, is ended.
update job set status = 'failed', last_error = 'run.duplicate', locked_until = null, updated_at = now()
where id in (
  select id from (
    select id, row_number() over (partition by subject_id, kind order by created_at, id) as n
    from job where kind in ('decision_options', 'check_request') and status in ('queued', 'running')) ranked
  where n > 1);
create unique index job_decision_running_idx on job (subject_id, kind)
  where kind in ('decision_options', 'check_request') and status in ('queued', 'running');

revoke execute on function app.apply_proposal(uuid, text, date), app.decision_runs(uuid) from public;
grant execute on function app.apply_proposal(uuid, text, date), app.decision_runs(uuid) to almodeer_app;
