-- What the client's product owner asks for in the app is dated as every request is (docs/delivery-and-agile.md
-- section 13.3), from the third review of 24 December 2026. Its request and its decision had no date, so the managers
-- were told that the contract gives no time to answer in, and Deputy wasn't asked to read it.
--
-- - `app.request_rule` gives the one calculation of that date (`assessmentFor`, apps/server/src/decisions/changes.ts)
--   the rule it counts by, whoever's request it is: the contract's rules are the managers' to read, and the client's
--   product owner reads none.
-- - `app.client_request` keeps the date, and the rule it was counted by.
-- - `app.open_client_decision` dates the decision as the request is dated, and asks Deputy to read the request.
--
-- Who may do what (tested in packages/db/test/agile.test.ts and apps/server/test/backlog.test.ts):
--   the rule a request is dated by:              the managers, and the client's product owner while the client takes part
--   a request with its decision, dated:          the client's product owner, who is told neither the rule nor the date
--   the reading Deputy is asked for:             the project manager's, or else the co-manager's: whoever asked reads nothing of it

-- The rule a client request is assessed by: how long, counted how, and nothing else of it. The first confirmed one that
-- runs from a request, as the managers read their rules; one in hours dates no day.
create function app.request_rule(p_project uuid) returns table (rule_id uuid, offset_n integer, offset_unit due_unit, offset_direction due_direction)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select r.id, r.offset_n, r.offset_unit, r.offset_direction from public.due_rule r
  where r.project_id = p_project and r.org_id = app.org_id() and r.status = 'active' and r.mode = 'on_event' and r.event_kind = 'request' and r.offset_unit <> 'hours'
    and (app.manages_project(p_project)
         or (app.reading_party(p_project) is not null and app.project_role(p_project) = 'client_rep' and app.is_product_owner(p_project)))
  order by r.created_at, r.id
  limit 1
$$;

-- As migration 0042 has it, with the day it is to be assessed by and the rule that gives it: both, or neither.
drop function app.client_request(uuid, text, date);
create function app.client_request(p_project uuid, p_text text, p_today date, p_assess_by date, p_assess_rule uuid) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_text text := btrim(coalesce(p_text, ''));
  v_person uuid;
  v_id uuid := app.uuidv7();
begin
  if app.reading_party(p_project) is null or app.project_role(p_project) <> 'client_rep' or not app.is_product_owner(p_project) then
    raise exception 'only the client''s product owner asks for something new' using errcode = '42501';
  end if;
  if length(v_text) not between 1 and 4000 then raise exception 'a request is 1 to 4,000 characters' using errcode = '23514'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if (p_assess_by is null) <> (p_assess_rule is null)
     or (p_assess_rule is not null and not exists (select 1 from public.due_rule r where r.id = p_assess_rule and r.project_id = p_project and r.event_kind = 'request')) then
    raise exception 'a request is assessed by the day a rule of its contract gives' using errcode = '23514';
  end if;
  select s.product_owner_id into v_person from public.agile_setup s where s.project_id = p_project;
  insert into public.change_request (id, org_id, project_id, origin, request, received_on, from_person_id, assess_by, assess_rule_id, created_by)
  values (v_id, app.org_id(), p_project, 'client', v_text, p_today, v_person, p_assess_by, p_assess_rule, app.user_id());
  return v_id;
end $$;

-- As migration 0047 has it, and more: the decision is to be made by the day its request is to be assessed by, and
-- Deputy, when it is set up and the contract has been read, is asked to read the request against it. That reading is
-- the managers' alone, so it is asked for as the project manager, in the language they read, and never as the client.
drop function app.open_client_decision(uuid, jsonb);
create function app.open_client_decision(p_change uuid, p_options jsonb, p_deputy boolean) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.change_request;
  v_id uuid := app.uuidv7();
begin
  select * into c from public.change_request where id = p_change and org_id = app.org_id() for update;
  if c.id is null or c.origin <> 'client' or c.created_by is distinct from app.user_id() or not app.is_product_owner(c.project_id) then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.decision d where d.change_request_id = c.id) then
    raise exception 'decisionOpen' using errcode = '22023', detail = 'The request''s decision is already open.';
  end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) <> 3
     or (select array_agg(o->>'id' order by n) from jsonb_array_elements(p_options) with ordinality as x(o, n)) <> array['in_scope', 'change', 'ask_client']
     or exists (select 1 from jsonb_array_elements(p_options) o
                where o->>'origin' is distinct from 'code' or jsonb_typeof(o->'label') <> 'string' or length(btrim(o->>'label')) not between 1 and 500) then
    raise exception 'request options' using errcode = '23514', detail = 'A request''s decision offers its three options, as code words them.';
  end if;
  insert into public.decision (id, org_id, project_id, kind, question, change_request_id, decide_by, options, raised_on, created_by)
  values (v_id, c.org_id, c.project_id, 'request', left(btrim(c.request), 500), c.id, c.assess_by, p_options, c.received_on, app.user_id());
  if p_deputy and exists (select 1 from public.extraction_run r where r.project_id = c.project_id and r.status = 'succeeded') then
    insert into public.job (id, org_id, kind, subject_id, requested_by, payload)
    select app.uuidv7(), c.org_id, 'check_request', v_id, u.id, jsonb_build_object('language', u.locale)
    from public.project_member pm
    join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
    join public.app_user u on u.id = pm.user_id
    where pm.project_id = c.project_id and pm.org_id = c.org_id and pm.role in ('manager', 'co_manager') and pm.access_ended_at is null
    order by pm.role = 'manager' desc, pm.created_at, pm.id
    limit 1;
  end if;
  return v_id;
end $$;

revoke execute on function app.request_rule(uuid), app.client_request(uuid, text, date, date, uuid), app.open_client_decision(uuid, jsonb, boolean) from public;
grant execute on function app.request_rule(uuid), app.client_request(uuid, text, date, date, uuid), app.open_client_decision(uuid, jsonb, boolean) to almodeer_app;
