-- Step 3c: a reason that had to hold, still counting on the days it no longer holds
-- (docs/reports-and-sponsor.md section 9.4). The likely finish and the cost forecast count once they
-- have held for 10 working days, and stop counting once they have not held for 5 working days in a
-- row. Both rest on figures the snapshot does not keep (the likely finish against a contract date
-- that can change, the cost forecast in amounts a reason never holds), so the rule cannot tell from
-- an earlier snapshot since when such a reason stopped holding. A counting figure reason now also
-- keeps `absent`: the first working day it did not hold, while it still counts. It is a day only, as
-- `from` is: no amount, name or word. Every other check of migration 0026 stands.

create or replace function app.valid_status_reasons(r jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(r) = 'array' and jsonb_array_length(r) <= 8
    and (select count(distinct x->>'key') = count(*) from jsonb_array_elements(r) x)
    and not exists (
      select 1 from jsonb_array_elements(r) x
      where jsonb_typeof(x) <> 'object'
         or exists (select 1 from jsonb_object_keys(x) k where k not in ('key', 'count', 'counting', 'from', 'ids', 'absent'))
         or coalesce(x->>'key', '') not in ('key_date_missed', 'spent_over_budget', 'likely_after_contract', 'contract_date_missed', 'duty_missed',
              'payment_overdue', 'cost_forecast_over', 'owed_work_at_risk')
         or jsonb_typeof(x->'count') is distinct from 'number' or (x->>'count') !~ '^\d{1,4}$'
         or jsonb_typeof(x->'counting') is distinct from 'boolean'
         or app.jsonb_date(x->'from') is null
         or (x->>'counting' = 'false' and x->>'key' not in ('likely_after_contract', 'cost_forecast_over', 'owed_work_at_risk'))
         or (x ? 'ids' and (x->>'key' not in ('key_date_missed', 'contract_date_missed', 'duty_missed', 'payment_overdue')
              or jsonb_typeof(x->'ids') <> 'array' or jsonb_array_length(x->'ids') > 50
              or exists (select 1 from jsonb_array_elements(x->'ids') i
                         where jsonb_typeof(i) <> 'string' or (i #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')))
         or (x ? 'absent' and (x->>'key' not in ('likely_after_contract', 'cost_forecast_over') or x->>'counting' <> 'true'
              or app.jsonb_date(x->'absent') is null or (x->>'absent') < (x->>'from'))))
$$;
