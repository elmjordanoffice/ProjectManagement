-- Step 3f-a: a request the client's product owner asks for opens its decision at once (docs/delivery-
-- and-agile.md section 13.3; docs/spaces-and-registers.md section 9). A request a manager records opens
-- its decision with the three options code words, in the same step; a request the client's product
-- owner sends through app.client_request (migration 0042) has to meet the same scope guard, so it opens
-- the same decision, with the same three options, as the request is sent. The client's product owner
-- reads neither the request's decision nor any decision (decision_select): only the managers do.
--
-- Who may do what (tested in apps/server/test/backlog.test.ts):
--   open the decision of a client request:  the client's product owner who sent the request, once,
--                                            right after sending it, with the three options of a
--                                            request in that order, as the server words them

-- Opens the decision of a client request the caller sent: kind `request`, the request's words as its
-- question, raised on the day the request was received, with the three options of a request (in scope,
-- a change, ask the client) as code words them in the asker's language. Returns the decision.
create function app.open_client_decision(p_change uuid, p_options jsonb) returns uuid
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
  insert into public.decision (id, org_id, project_id, kind, question, change_request_id, options, raised_on, created_by)
  values (v_id, c.org_id, c.project_id, 'request', left(btrim(c.request), 500), c.id, p_options, c.received_on, app.user_id());
  return v_id;
end $$;

revoke execute on function app.open_client_decision(uuid, jsonb) from public;
grant execute on function app.open_client_decision(uuid, jsonb) to almodeer_app;
