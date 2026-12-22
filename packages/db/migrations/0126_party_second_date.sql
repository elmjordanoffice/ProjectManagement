-- Both of the contract's dates on a client's or vendor's page (the truth-first work of 22 December
-- 2026; docs/architecture.md section 3.19). 0121 to 0125 are kept for work on another branch.
--
-- `app.my_party_deadlines(project)` names the pieces of a representative's page whose date is the
-- contract's. While the contract gives two dates for one and neither is settled, the page gave the
-- first as if it were agreed. The function now gives the second date too, null when there is one date.
-- It still gives no piece that is not on the page.

drop function app.my_party_deadlines(uuid);

create function app.my_party_deadlines(p_project uuid)
returns table (task_id uuid, other date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id, t.alt_deadline
  from app.my_party_commitments(p_project) m
  join public.plan_task t on t.id = m.task_id and t.org_id = app.org_id()
  where t.deadline is not null
  order by m.task_id
$$;
revoke all on function app.my_party_deadlines(uuid) from public;
grant execute on function app.my_party_deadlines(uuid) to almodeer_app;
