-- What a signed change leaves to do in the project (docs/living-plans.md section 8.3).
--
-- - Signing a change request changes nothing in the project by itself: the contract's date, the fee and the work are the project manager's
--   to change. From now on the request keeps which of them was carried out or set aside, so that the rest is asked for until it is.
-- - One signed before this keeps none, and nothing is asked of it: nobody can say any more what was done for it.

alter table change_request add column carried jsonb check (carried is null or jsonb_typeof(carried) = 'object');
grant update (carried) on change_request to almodeer_app;

create function app.change_is_signed() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.change_request set carried = '{}' where id = new.change_request_id and carried is null;
  return null;
end $$;
revoke execute on function app.change_is_signed() from public;
create trigger outgoing_change_signed after update of outcome on outgoing for each row
  when (new.change_request_id is not null and new.outcome = 'signed' and old.outcome is distinct from 'signed') execute function app.change_is_signed();

-- A change that both sides signed can join the backlog as a request in scope can, and its work is then in the plan.
create or replace function app.request_to_backlog(p_change uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.change_request;
  v_party uuid;
  v_id uuid;
begin
  select * into c from public.change_request where id = p_change and org_id = app.org_id() for update;
  if c.id is null or not app.manages_project(c.project_id) or not exists (select 1 from public.agile_setup a where a.project_id = c.project_id) then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(c.project_id) then raise exception 'only the project manager adds a request to the backlog' using errcode = '42501'; end if;
  if not exists (select 1 from public.decision d where d.change_request_id = c.id and d.status = 'decided' and d.chosen_option = 'in_scope')
    and not exists (select 1 from public.outgoing o where o.change_request_id = c.id and o.outcome = 'signed') then
    raise exception 'notInScope' using errcode = '22023';
  end if;
  if exists (select 1 from public.record_link l where l.from_type = 'change_request' and l.from_id = c.id and l.relation = 'became' and l.to_type = 'plan_task') then
    raise exception 'alreadyAdded' using errcode = '22023';
  end if;
  v_id := app.add_item(c.project_id, 'story', c.request, null, null, null, p_today);
  insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
  values (app.uuidv7(), c.org_id, c.project_id, 'change_request', c.id, 'plan_task', v_id, 'became', app.user_id());
  update public.change_request set carried = carried || jsonb_build_object('work', jsonb_build_object('as', 'done', 'on', p_today))
  where id = c.id and carried is not null;
  select pe.party_id into v_party from public.person pe join public.party pa on pa.id = pe.party_id
  where pe.id = c.from_person_id and pa.kind = 'client';
  if v_party is not null and exists (select 1 from public.agile_setup a where a.project_id = c.project_id and a.client_part = 'with_client') then
    perform app.share_backlog(c.project_id, v_party, 'item', v_id);
  end if;
  return v_id;
end $$;
