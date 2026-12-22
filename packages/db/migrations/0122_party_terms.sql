-- What the contract gives the client (docs/ui/pages/roles.md section 3): how long they have to answer a
-- delivery, and what counts as accepting any of them. A representative reads the contract's words when
-- it is shared with their side, and not the facts the managers confirmed from it. So the database
-- answers for them, naming the passages; the words themselves are read under the reader's own access,
-- and a term whose passage they may not read is left out by the server (commitments.between).
-- Only what the managers have confirmed, from the last finished reading or typed in, and only to a
-- representative of the client: nobody else gets a row, a vendor's representative included.
create function app.my_party_terms(p_project uuid)
returns table (term text, days integer, passage_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with run as (
    select r.id from public.extraction_run r where r.project_id = p_project and r.status = 'succeeded' order by r.finished_at desc nulls last limit 1
  )
  select case i.kind when 'obligation' then 'answer' else 'accepted_when' end,
    case i.kind when 'obligation' then (i.fields->>'noticeDays')::numeric::integer end, c.passage_id
  from public.contract_item i
  join public.citation c on c.subject_type = 'contract_item' and c.subject_id = i.id and c.org_id = i.org_id
  join public.passage p on p.id = c.passage_id
  where i.project_id = p_project and i.org_id = app.org_id()
    and app.project_role(p_project) = 'client_rep' and app.guest_party(p_project) is not null
    and i.review_status in ('confirmed', 'corrected') and (i.origin = 'manual' or i.run_id = (select id from run))
    and ((i.kind = 'obligation' and i.fields->>'kind' = 'approval' and i.fields->>'owedBy' <> 'supplier' and i.fields->>'noticeDays' is not null)
         -- One that names no deliverable holds for all of them.
         or (i.kind = 'acceptance_criterion' and i.fields->>'deliverable' is null))
  order by 1 desc, i.ordinal, p.ordinal, c.start_offset
$$;
revoke all on function app.my_party_terms(uuid) from public;
grant execute on function app.my_party_terms(uuid) to almodeer_app;
