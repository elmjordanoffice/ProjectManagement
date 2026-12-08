-- Step 3b: change request documents (docs/living-plans.md sections 7 and 8.3, docs/spaces-and-registers.md
-- section 9, docs/architecture.md section 3.8). Migration 0021 lets `outgoing` hold change requests, each
-- naming its request and the decision that treated it as a change. This adds what the database checks
-- of them:
--   * a change request is approved only for a request the project manager decided to treat as a
--     change, addressed to a party, saying it is that request, and only once the change itself and its
--     effect on scope, dates and fee are written (section 8.3: "All three are required before
--     approval"); refused with the named reason changeIncomplete;
--   * the quotes it cites (why it is a change, and how changes are agreed) reach a reader who is not a
--     manager as clause numbers, through app.shared_outgoing, as a payment request's quotes do;
--   * Deputy's reading of a request, asked for again, replaces the earlier reading's quotes
--     (app.clear_reading_quotes), while the decision is open.
-- The budget, the finance import and its undo, the decision log and the change log need nothing more
-- than migration 0021: an import is undone by deleting it, which takes its costs with it, and a
-- request's status is read from its decision and its document, never stored.

-- The citations an outgoing document refers to, for app.shared_outgoing's clause numbers: those of a
-- payment request, and those of a change request.
create or replace function app.outgoing_citation_ids(p_content jsonb) returns setof text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select v #>> '{}' from (
    select jsonb_path_query(p_content, 'lax $.basis.instalmentCitationIds[*]') as v
    union all select jsonb_path_query(p_content, 'lax $.basis.feeCitationId')
    union all select jsonb_path_query(p_content, 'lax $.vat.citationId')
    union all select jsonb_path_query(p_content, 'lax $.due.citationIds[*]')
    union all select jsonb_path_query(p_content, 'lax $.acceptance.silenceCitationIds[*]')
    union all select jsonb_path_query(p_content, 'lax $.why.citationIds[*]')
    union all select jsonb_path_query(p_content, 'lax $.procedure.citationIds[*]')) ids
  where jsonb_typeof(v) = 'string'
$$;

-- A change request is approved only as the paper of a request the project manager decided to treat
-- as a change: it names that request by its number, it is addressed to a party, and the change and
-- its three effects are written (docs/living-plans.md section 8.3). app.approve_outgoing makes the
-- approval, so this runs whoever the function runs as.
create function app.check_change_request_approval() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.decision;
  cr public.change_request;
  c jsonb := new.content;
begin
  if new.kind <> 'change_request' or new.status <> 'approved' or old.status <> 'draft' then return new; end if;
  select * into d from public.decision where id = new.decision_id and project_id = new.project_id;
  select * into cr from public.change_request where id = new.change_request_id and project_id = new.project_id;
  if d.id is null or cr.id is null or d.kind <> 'request' or d.change_request_id is distinct from cr.id
     or d.status <> 'decided' or d.chosen_option is distinct from 'change'
     or new.to_party_id is null or c->>'kind' is distinct from 'change_request'
     or (c->'request'->>'number') is distinct from cr.number::text then
    raise exception 'a change request is approved for a request decided as a change, and names it' using errcode = '23514';
  end if;
  if btrim(coalesce(c->>'change', '')) = ''
     or btrim(coalesce(c->'effects'->>'scope', '')) = ''
     or btrim(coalesce(c->'effects'->>'dates', '')) = ''
     or btrim(coalesce(c->'effects'->>'fee', '')) = '' then
    raise exception 'changeIncomplete' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger outgoing_change_request_approval before update of status on outgoing
  for each row execute function app.check_change_request_approval();

-- Asked again, Deputy's reading of a client request replaces the earlier one, and the earlier
-- reading's quotes go with it. The managers, on a decision still open: once decided, the quotes stay
-- with the decision and its change request. The app role deletes no citation itself.
create function app.clear_reading_quotes(p_decision uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.decision;
begin
  select * into d from public.decision where id = p_decision and org_id = app.org_id();
  if d.id is null or not app.manages_project(d.project_id) then raise exception 'decision not found' using errcode = 'P0002'; end if;
  if d.status <> 'open' or d.kind <> 'request' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
  delete from public.citation where subject_type = 'decision' and subject_id = d.id and project_id = d.project_id;
end $$;

-- Like every function in the app schema, the new ones are not executable by everyone.
revoke execute on function app.check_change_request_approval(), app.clear_reading_quotes(uuid) from public;
grant execute on function app.clear_reading_quotes(uuid) to almodeer_app;
