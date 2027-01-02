-- A fact of the contract that a new reading finds in other words is found again by what rests on it (docs/living-plans.md 4.4).
--
-- A date, a payment request, a test or a letter of the matrix keeps the key of the fact it rests on: its fields as they were read. A
-- changed contract that gave an instalment another share, or a milestone another name, gave its fact another key, so what rested on the
-- old one had lost it. The reading now gives such a fact the key of the one it took the place of (apps/server/src/pipeline.ts, keepKeys),
-- and what rests on it says that it changed.
alter table contract_item
  add column known_as text check (length(known_as) between 1 and 1000),
  add constraint contract_item_known_as_read check (known_as is null or origin <> 'manual');

grant update (known_as) on contract_item to almodeer_app;

create or replace function app.confirmed_facts(p_project uuid)
returns table (id uuid, kind text, fields jsonb, key text, hash text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select ci.id, ci.kind::text, ci.fields, coalesce(ci.known_as, app.fact_key(ci.kind::text, coalesce(ci.extracted_fields, ci.fields))), app.fact_hash(ci.kind::text, ci.fields)
  from public.contract_item ci
  where ci.project_id = p_project and ci.review_status in ('confirmed', 'corrected')
    and (ci.origin = 'manual' or ci.run_id = (
      select r.id from public.extraction_run r where r.project_id = p_project and r.status = 'succeeded' order by r.finished_at desc nulls last limit 1))
$$;
