-- Whether the milestone on the contract's finish date is done, and the day, for those who read no forecast
-- (docs/ui/pages/sheets-states.md section 9): the project's menu drew a project that had gone live as still
-- running to its owner and to its client. For whoever reads the plan or leads the organisation, and for a
-- representative when that milestone is on their own page; nothing for anyone else, who then reads nothing
-- of it. The branch truth gives the same function in its migration 0127, by its own rule of what is done:
-- when the two are joined that one stays and this file goes, and until it does the two can't both be made.
create function app.key_date_done(p_project uuid) returns table (done boolean, done_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.status = 'done' or t.percent_complete >= 100, app.milestone_done_day(t.id)
  from public.plan_task t
  where t.id = app.benefit_key_milestone(p_project) and t.org_id = app.org_id() and app.can_see_project(p_project)
    and (app.sees_plan(p_project) or app.leads_organisation() or t.id in (select m.task_id from app.my_party_commitments(p_project) m))
$$;
revoke all on function app.key_date_done(uuid) from public;
grant execute on function app.key_date_done(uuid) to almodeer_app;
