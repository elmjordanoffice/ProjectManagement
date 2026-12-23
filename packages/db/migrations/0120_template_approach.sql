-- How a project made from an organisation's template will run (docs/delivery-and-agile.md section 4.3).
-- Work in sprints and continuous flow are the same approach with a different cadence, and
-- app.project_templates() left the cadence out, so the New project sheet told a member that a template
-- saved from continuous flow runs in sprints. Members and portfolio leads read a template only through
-- this function, so nothing else could tell them. It adds the cadence and nothing more.

drop function app.project_templates();
create function app.project_templates()
returns table (id uuid, name text, line text, approach delivery_approach, cadence text, made_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id, t.name, t.line, t.approach, t.setup->>'cadence', t.made_at
  from public.project_template t
  where t.org_id = app.org_id() and t.status = 'active' and app.can_create_project()
  order by t.name, t.id
$$;
revoke execute on function app.project_templates() from public;
grant execute on function app.project_templates() to almodeer_app;
