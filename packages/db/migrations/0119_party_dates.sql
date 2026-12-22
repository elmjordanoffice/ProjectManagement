-- What a client's or vendor's date rests on (the truth-first work of 22 December 2026;
-- docs/architecture.md section 3.19).
--
-- `app.my_party_commitments(project)` gives each piece on a representative's page one date: the
-- contract's deadline, else the finish in the saved baseline. Nothing said which, and a guest reads
-- neither the plan nor its baseline, so their page called both "due": a date from our own plan read as
-- the contract's. `app.my_party_deadlines(project)` names the pieces of that same page whose date is
-- the contract's, and gives nothing else: no date, no name, no piece that is not on the page.

create function app.my_party_deadlines(p_project uuid)
returns table (task_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id
  from app.my_party_commitments(p_project) m
  join public.plan_task t on t.id = m.task_id and t.org_id = app.org_id()
  where t.deadline is not null
  order by m.task_id
$$;
revoke all on function app.my_party_deadlines(uuid) from public;
grant execute on function app.my_party_deadlines(uuid) to almodeer_app;
