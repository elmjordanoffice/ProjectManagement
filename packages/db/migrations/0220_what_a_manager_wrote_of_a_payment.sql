-- What a manager writes of a payment stays with the managers (docs/living-plans.md sections 6.3 and 7).
--
-- - A payment that no delivery releases is asked for from a day the project manager gives, with a note of what happened. That note named
--   the request, stood in it, and went from there into the client's reports: "Salma told me on the phone" reached Salma. A payment is
--   named by its share and by what releases it, in the contract's own words, and the document never holds the note.
-- - What was written so far keeps its approvals. The requests get their right names, the drafts lose the note, and whoever reads a request
--   sent earlier is given what released it in the note's place.

alter table outgoing disable trigger user;
update outgoing o set title = left(case
    when o.content->'basis'->>'method' <> 'percentage' or o.content->'basis'->>'percentage' is null then o.trigger_fact_label
    when o.language = 'ar' then (o.content->'basis'->>'percentage') || U&'\200E%\200E من الأتعاب: ' || o.trigger_fact_label
    else (o.content->'basis'->>'percentage') || '% of the fee: ' || o.trigger_fact_label end, 300)
where o.kind = 'payment_request' and o.trigger_on is not null and o.title = left(btrim(o.trigger_note), 300);
update outgoing set content = content #- '{event,note}', content_hash = encode(sha256(convert_to((content #- '{event,note}')::text, 'UTF8')), 'hex')
where kind = 'payment_request' and status = 'draft' and trigger_on is not null;
alter table outgoing enable trigger user;

-- What released a payment is given in its own words, and never what a manager wrote of it.
create or replace function app.shared_outgoing(p_project uuid)
returns table (id uuid, kind outgoing_kind, sequence integer, title text, language document_language, to_party_id uuid, sent_on date, sent_by_name text,
  invoice_received_on date, due_on date, outcome outgoing_outcome, outcome_on date, content jsonb, clauses jsonb, recipients jsonb,
  report_kind report_kind, audience report_audience, period_from date, period_to date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.id, o.kind, app.paper_number(o.kind, o.content, o.sequence), o.title, o.language, o.to_party_id, o.sent_on,
    (select u.name from public.app_user u where u.id = o.sent_by), o.invoice_received_on, o.due_on,
    o.outcome, o.outcome_on,
    case when o.kind = 'payment_request' and o.trigger_on is not null
      then jsonb_set(o.content #- '{basis,instalment}' #- '{due,term}', '{event}', jsonb_build_object('on', o.trigger_on, 'what', o.trigger_fact_label))
      else o.content #- '{basis,instalment}' #- '{due,term}' end,
    (select coalesce(jsonb_object_agg(c.id, p.clause_ref), '{}'::jsonb)
     from public.citation c join public.passage p on p.id = c.passage_id
     where c.org_id = o.org_id and c.project_id = o.project_id
       and c.id::text in (select app.outgoing_citation_ids(o.content))),
    o.recipients, r.kind, r.audience, o.period_from, o.period_to
  from public.outgoing o left join public.report r on r.outgoing_id = o.id
  where o.project_id = p_project and o.org_id = app.org_id() and o.status = 'sent'
    and ((app.org_role() <> 'guest' and app.project_role(p_project) = any (o.shared_with_roles))
         or app.guest_party(p_project) = o.to_party_id)
  order by o.kind, o.sequence
$$;

-- A request is approved only without the note. One approved before loses it when it is opened again.
create or replace function app.approve_outgoing(p_id uuid, p_version integer) returns integer
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  cs public.contract_setup;
  term public.contract_item;
  a public.acceptance;
  c jsonb;
  b jsonb;
  d jsonb;
  e jsonb;
  v_minor bigint;
  v_rounded boolean;
  v_days numeric;
  v_at timestamptz := clock_timestamp();
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager approves' using errcode = '42501';
  end if;
  if o.status <> 'draft' then raise exception 'notDraft' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if o.kind = 'payment_request' then
    c := o.content;
    b := c->'basis';
    d := c->'due';
    e := c->'acceptance';
    select * into cs from public.contract_setup where project_id = o.project_id and org_id = o.org_id;
    select * into term from public.contract_item where id = o.trigger_fact_id and project_id = o.project_id;
    select x.minor, x.rounded into v_minor, v_rounded from app.payment_amount(o.id) x;
    -- The instalment is a confirmed payment term, quoted, and the document states the fee, the
    -- instalment, the VAT basis and the amount exactly as they are, citing the current quotes.
    if cs.fee_minor is null or v_minor is null
       or term.kind is distinct from 'payment_term' or not coalesce(term.review_status in ('confirmed', 'corrected'), false)
       or b->>'feeMinor' is distinct from cs.fee_minor::text
       or b->>'currency' is distinct from cs.currency::text
       or b->>'digits' is distinct from cs.minor_digits::text
       or b->>'feeCitationId' is distinct from cs.fee_citation_id::text
       or b->'instalment'->>'id' is distinct from o.trigger_fact_id::text
       or b->'instalment'->>'key' is distinct from o.trigger_fact_key
       or b->'instalment'->>'hash' is distinct from o.trigger_fact_hash::text
       or not app.cites_fact(b->'instalmentCitationIds', o.project_id, o.trigger_fact_id)
       or app.jsonb_number(b->'percentage') is distinct from app.jsonb_number(term.fields->'percentage')
       or c->'vat'->>'basis' is distinct from cs.vat_basis
       or c->'vat'->>'citationId' is distinct from cs.vat_citation_id::text
       or c->>'amountMinor' is distinct from v_minor::text
       or c->'rounded' is distinct from to_jsonb(v_rounded) then
      raise exception 'amountMismatch' using errcode = '22023';
    end if;
    if o.acceptance_id is not null then
      select * into a from public.acceptance where id = o.acceptance_id and project_id = o.project_id;
    end if;
    -- The payment period confirmed in "About the contract": a payment term that gives days to pay.
    select app.jsonb_number(p.fields->'daysToPay') into v_days from public.contract_item p
    where p.id = cs.pay_fact_id and p.project_id = o.project_id and p.kind = 'payment_term'
      and p.review_status in ('confirmed', 'corrected');
    -- What the document says happened is still so, as it says it: the delivery is accepted, by the
    -- client, the way the document tells, and releases this instalment; or the event is on the date
    -- the project manager entered, without the note they wrote of it. It goes to the client, and
    -- states the payment period with its term and quotes.
    if o.to_party_id is distinct from cs.client_party_id
       or v_days is null or app.jsonb_number(d->'days') is distinct from v_days
       or not coalesce(d->>'unit' in ('calendar_days', 'working_days'), false)
       or d->'term'->>'id' is distinct from cs.pay_fact_id::text
       or d->'term'->>'key' is distinct from cs.pay_fact_key
       or d->'term'->>'hash' is distinct from cs.pay_fact_hash::text
       or not app.cites_fact(d->'citationIds', o.project_id, cs.pay_fact_id)
       or (o.acceptance_id is not null and (
            a.status is null or a.status not in ('accepted', 'deemed')
            or a.party_id is distinct from cs.client_party_id
            or a.pay_fact_id is distinct from o.trigger_fact_id
            or c->'milestone'->>'taskId' is distinct from a.task_id::text
            or jsonb_typeof(c->'event') is distinct from 'null'
            or e->>'id' is distinct from a.id::text
            or e->>'status' is distinct from a.status::text
            or e->>'on' is distinct from to_char(a.accepted_on, 'YYYY-MM-DD')
            -- A delivery counted as accepted has no evidence of its own: the document says 'other'
            -- and cites the clause that makes silence count.
            or e->>'evidence' is distinct from coalesce(a.evidence::text, 'other')
            or e->>'answeredBy' is distinct from (select u.name from public.app_user u where u.id = a.answered_by)
            or case when a.status = 'deemed' then not app.cites_fact(e->'silenceCitationIds', o.project_id, a.deemed_fact_id)
                    else e->'silenceCitationIds' is distinct from '[]'::jsonb end))
       or (o.trigger_on is not null and (
            jsonb_typeof(e) is distinct from 'null'
            or c->'event'->>'on' is distinct from to_char(o.trigger_on, 'YYYY-MM-DD')
            or c->'event' ? 'note')) then
      raise exception 'evidenceChanged' using errcode = '22023';
    end if;
  end if;
  -- The clock time, not the transaction's, so approvals in one transaction keep their order.
  insert into public.outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by, approved_at)
  values (app.uuidv7(), o.org_id, o.project_id, o.id, o.content_hash, app.user_id(), v_at);
  update public.outgoing set status = 'approved', approved_by = app.user_id(), approved_at = v_at, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  return v_version;
end $$;
