-- Step 3f-a, after review: who saves a project's outline as a template (docs/delivery-and-agile.md
-- sections 4.3 and 4.7; docs/prd.md section 2.2).
--
-- Saving a project's outline as an organisation template is done by that project's managers, its
-- project manager or co-manager (app.manages_project), because sharing the outline organisation-wide is
-- their decision: a task name can say what the project's team would not tell others, and an owner or
-- admin with no role on the project reads its row and status only (docs/architecture.md section 4.1).
-- Owners and admins keep managing the templates once saved: they read them whole and retire them in
-- Organisation → Templates.

-- As migration 0043, saved by the project's managers.
create or replace function app.save_project_template(p_project uuid, p_name text, p_line text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_name text := btrim(coalesce(p_name, ''));
  v_line text := nullif(btrim(coalesce(p_line, '')), '');
  v_approach delivery_approach;
  v_setup jsonb;
  v_outline jsonb;
  v_links jsonb;
  v_id uuid := app.uuidv7();
begin
  select * into pr from public.project where id = p_project and org_id = app.org_id();
  if pr.id is null or not app.can_see_project(pr.id) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.manages_project(pr.id) then
    raise exception 'only the project’s managers save its outline as a template' using errcode = '42501';
  end if;
  if length(v_name) not between 1 and 80 or length(coalesce(v_line, '')) > 300 then
    raise exception 'invalid template' using errcode = '23514';
  end if;
  if exists (select 1 from public.agile_setup a where a.project_id = pr.id) then
    v_approach := pr.approach;
    select jsonb_build_object('cadence', a.cadence, 'sprintWeeks', a.sprint_weeks, 'estimates', a.estimates,
        'definitionOfDone', a.definition_of_done,
        'columns', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', c.name, 'preset', c.preset, 'category', c.category, 'limit', c.item_limit))
                                     order by c.position)
                    from public.board_column c where c.project_id = pr.id))
    into v_setup from public.agile_setup a where a.project_id = pr.id;
  else
    v_approach := 'predictive';
  end if;
  with recursive tree(id, level, path) as (
    select t.id, 0, lpad(t.position::text, 10, '0') || t.id::text
    from public.plan_task t
    where t.project_id = pr.id and t.parent_id is null and ((t.kind = 'task' and t.backlog_rank is null) or t.kind = 'epic')
    union all
    select c.id, tr.level + 1, tr.path || '/' || lpad(c.position::text, 10, '0') || c.id::text
    from tree tr
    join public.plan_task p on p.id = tr.id and p.kind = 'task' and p.backlog_rank is null
    join public.plan_task c on c.parent_id = p.id and ((c.kind = 'task' and c.backlog_rank is null) or c.kind = 'epic')
    where tr.level < 20),
  rows as (select tr.id, tr.level, (row_number() over (order by tr.path collate "C") - 1)::integer as i from tree tr)
  select
    coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', t.name, 'level', r.level, 'kind', t.kind, 'duration', t.duration,
                'sprints', case when t.in_sprints then t.planned_sprints end)) order by r.i)
              from rows r join public.plan_task t on t.id = r.id), '[]'),
    coalesce((select jsonb_agg(jsonb_build_object('from', a.i, 'to', b.i, 'type', l.type, 'lag', l.lag, 'unit', l.lag_unit) order by a.i, b.i)
              from public.task_link l join rows a on a.id = l.predecessor_id join rows b on b.id = l.successor_id), '[]')
  into v_outline, v_links;
  insert into public.project_template (id, org_id, name, line, approach, setup, outline, links, made_from, made_by)
  values (v_id, pr.org_id, v_name, v_line, v_approach, v_setup, v_outline, v_links, pr.id, app.user_id());
  return v_id;
end $$;
