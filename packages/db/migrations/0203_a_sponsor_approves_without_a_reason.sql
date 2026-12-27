-- A sponsor approves with a tap: an approval says everything by itself, so its reason is theirs to give
-- or to leave out. Everything else a decision can be still comes with one: a decline, a question taken
-- on or sent back, one option of several, and whatever the project manager decides or records.

-- The one check that asks a decided decision for its reason was never named, so it is found by what it says.
do $$
declare
  v_name name;
begin
  select conname into strict v_name from pg_catalog.pg_constraint
  where conrelid = 'public.decision'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%reason IS NOT NULL%';
  execute format('alter table public.decision drop constraint %I', v_name);
end $$;
alter table decision add constraint decision_is_whole check (
  status = 'open'
  or (chosen_option is not null and evidence is not null and decided_by is not null and decided_on is not null
      and (reason is not null or (asks = 'approve' and chosen_option = 'approve' and asked_at is not null))));

-- Deciding, as before (migration 0026), with the reason asked for as above.
create or replace function app.decide_decision(p_id uuid, p_version integer, p_option text, p_reason text, p_agreed_with uuid[], p_look_back_on date,
  p_new_due_on date, p_evidence jsonb, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.decision;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_addressed boolean;
  v_version integer;
begin
  select * into d from public.decision where id = p_id and org_id = app.org_id() for update;
  if d.id is null or not app.can_see_project(d.project_id) then raise exception 'decision not found' using errcode = 'P0002'; end if;
  v_addressed := d.asked_at is not null and app.register_role(d.project_id) = 'sponsor' and coalesce(app.is_me(d.addressed_to_person_id), false);
  if not (app.is_project_manager(d.project_id) or v_addressed) then
    raise exception 'only the project manager decides' using errcode = '42501';
  end if;
  if d.status <> 'open' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
  if (v_reason is null and not (v_addressed and d.asks = 'approve' and p_option = 'approve')) or length(v_reason) > 2000 then
    raise exception 'a decision is made with its reason' using errcode = '23514';
  end if;
  if v_addressed and v_reason ~ '[\r\n  ]' then raise exception 'oneLineReason' using errcode = '22023'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if p_evidence is null or jsonb_typeof(p_evidence) <> 'object' then
    raise exception 'a decision keeps its evidence' using errcode = '23514';
  end if;
  if not exists (select 1 from jsonb_array_elements(d.options) o where o->>'id' = p_option) then
    raise exception 'unknownOption' using errcode = '22023';
  end if;
  if p_new_due_on is not null and d.kind <> 'slip' then
    raise exception 'only a slip moves a due date' using errcode = '23514';
  end if;
  if d.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.decision
  set status = 'decided', chosen_option = p_option, reason = v_reason, evidence = p_evidence,
      agreed_with_person_ids = coalesce(p_agreed_with, '{}'), look_back_on = p_look_back_on, new_due_on = p_new_due_on,
      decided_by = app.user_id(), decided_on = p_today, decided_at = now()
  where id = d.id
  returning version into v_version;
  return v_version;
end $$;
