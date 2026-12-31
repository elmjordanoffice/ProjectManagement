-- What a client's representative is asked about when a delivery waits for them (docs/ui/pages/roles.md section 3).
-- A milestone is often named for its end, "Solution design accepted", which reads as if it had been: the deliverable
-- of the contract that it hands over says what came. Its name is given once a manager has tied the two together, and
-- never guessed. With it, how many working days the contract gives them from the delivery, and whether their silence
-- counts as accepting it. Only of what `app.my_party_acceptances` gives them: a delivery they were asked about.
create function app.my_party_asked(p_project uuid)
returns table (task_id uuid, things text[], review_days integer, silence_accepts boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id,
    coalesce((
      select array_agg(distinct coalesce(k.from_fact_label, k.to_fact_label) order by coalesce(k.from_fact_label, k.to_fact_label))
      from public.record_link k
      where k.project_id = p_project and k.org_id = app.org_id()
        and ((k.from_type = 'deliverable' and k.to_type = 'plan_task' and k.to_id = m.task_id)
             or (k.to_type = 'deliverable' and k.from_type = 'plan_task' and k.from_id = m.task_id))), '{}'),
    case when r.mode = 'on_event' and r.offset_unit = 'working_days' and r.offset_direction = 'after' then r.offset_n end,
    coalesce(r.on_silence = 'deemed_accepted', false)
  from app.my_party_acceptances(p_project) m
  join public.acceptance a on a.id = m.id
  left join public.due_rule r on r.id = a.review_rule_id
  where m.status = 'delivered'
  order by m.task_id
$$;
revoke all on function app.my_party_asked(uuid) from public;
grant execute on function app.my_party_asked(uuid) to almodeer_app;
