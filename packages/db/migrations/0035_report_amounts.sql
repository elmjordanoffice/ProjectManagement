-- Step 3c: budget figures never reach team members or observers, even on purpose
-- (docs/reports-and-sponsor.md sections 2 and 12.5; docs/architecture.md section 4.1), and change
-- requests, the managers' data, reach neither.
--
-- What counts as budget figures when a report is shared in the app: any amount of money the report
-- holds. That is the budget block; a figure of the budget summary or of a budget measure of the
-- custom report catalogue; any figure in an amount, such as a payment's; and any amount written into
-- the content, such as those the status's cost reasons name in a report for the sponsor (an amount's
-- key ends in "Minor" wherever code writes one into a report's content). Migration 0027 counted only
-- the budget block and the budget measures, so a sponsor's report whose status named the costs entered
-- against the budget could be shared with the team and observers. The team and observer ticks are now
-- refused while a report holds any of these, and while it holds change requests.
--
-- A report for the team never holds budget figures, even on purpose (`notForAudience`): they now
-- include the amounts its status block names. Payments stay flagged for a team report, as section 12.3
-- sets: a team report may hold them on purpose, and is then refused to the team's and observers' ticks
-- for its amounts.

-- Whether a report's status block names an amount: only a report for the sponsor composed by a reader
-- of the budget keeps the cost reasons' amounts.
create function app.status_names_amounts(c jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(jsonb_path_exists(c, 'lax $.blocks[*] ? (@.key == "status").reasons.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "Minor$")'), false)
$$;

-- Budget figures that never go in a report for the team: the budget block, a figure of a budget
-- measure, and the amounts the status names.
create function app.report_budget_figures(p_report uuid, c jsonb) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.report_blocks(c), '{}') && array['budget']
    or exists (select 1 from public.report_figure f where f.report_id = p_report and app.budget_measure(f.source->>'measure'))
    or app.status_names_amounts(c)
$$;

-- Any amount of money a report holds: its budget figures, any figure in an amount, as its row or its
-- content gives the figure's unit, and any amount written anywhere in its content.
create function app.report_amounts(p_report uuid, c jsonb) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.report_budget_figures(p_report, c)
    or exists (select 1 from public.report_figure f where f.report_id = p_report and f.unit = 'minor')
    or exists (select 1 from jsonb_each(case when jsonb_typeof(c->'figures') = 'object' then c->'figures' else '{}' end) e
               where jsonb_typeof(e.value) = 'object' and e.value->>'unit' = 'minor')
    or coalesce(jsonb_path_exists(c, 'lax $.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "Minor$")'), false)
$$;

-- What a report holds that keeps a role from reading it in the app, by role and reason (docs/reports-
-- and-sponsor.md section 12.5): for the team, budget figures (any amount), register entries not
-- marked safe to share outside, decisions, payments, change requests and what the project manager
-- needs from the sponsor; for observers, budget figures, such entries, change requests and what the
-- project manager needs. What was included on purpose for the report's own audience does not count
-- against it, apart from budget figures. The sponsor reads everything a report can hold. Not granted:
-- app.report_share_refusals and app.mark_outgoing_sent read it.
create or replace function app.share_refusals(p_report uuid) returns table (role project_role, reason text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with h as (
    select r.audience, coalesce(app.report_blocks(o.content), '{}') as blocks, app.included_on_purpose(o.content) as included,
      app.report_amounts(o.id, o.content) as budget,
      array(select e.id::text from public.register_entry e
            where e.project_id = o.project_id and e.sharing = 'internal'
              and e.id::text in (select jsonb_array_elements_text(case when jsonb_typeof(o.content->'entries') = 'array' then o.content->'entries' else '[]' end)))
        as internal
    from public.outgoing o join public.report r on r.outgoing_id = o.id
    where o.id = p_report),
  refused as (
    select 'team'::project_role as role, 'budget' as reason from h where h.budget
    union all
    select 'team', 'internal_entries' from h where exists (select 1 from unnest(h.internal) i where not (h.audience = 'team' and i = any (h.included)))
    union all
    select 'team', case when b = 'final_payments' then 'payments' else b end from h, unnest(h.blocks) b
    where b in ('decisions', 'payments', 'final_payments', 'needs_from_sponsor') and not (h.audience = 'team' and b <> 'needs_from_sponsor' and b = any (h.included))
    union all
    select 'team', 'changes' from h where 'changes' = any (h.blocks)
    union all
    select 'observer', 'budget' from h where h.budget
    union all
    select 'observer', 'internal_entries' from h where cardinality(h.internal) > 0
    union all
    select 'observer', 'changes' from h where 'changes' = any (h.blocks)
    union all
    select 'observer', 'needs_from_sponsor' from h where 'needs_from_sponsor' = any (h.blocks))
  select distinct f.role, f.reason from refused f order by 1, 2
$$;

-- Approving a report (migration 0027), with the team's budget figures counting the amounts its
-- status block names.
create or replace function app.check_report_approval() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  r public.report;
  c jsonb := new.content;
  v_party party_kind;
  v_blocks text[] := app.report_blocks(new.content);
  v_included text[] := app.included_on_purpose(new.content);
  v_shown jsonb;
  v_rows jsonb;
begin
  select * into r from public.report where outgoing_id = new.id;
  if r.outgoing_id is null or c->>'kind' is distinct from 'report' then
    raise exception 'a report is approved with its report row, and says it is a report' using errcode = '23514';
  end if;
  select pa.kind into v_party from public.party pa where pa.id = new.to_party_id and pa.project_id = new.project_id;
  if (r.audience = 'client' and v_party is distinct from 'client') or (r.audience <> 'client' and new.to_party_id is not null) then
    raise exception 'audienceParty' using errcode = '22023';
  end if;
  if r.template_id is not null and not exists (select 1 from public.report_template t where t.id = r.template_id and t.status = 'active') then
    raise exception 'templateRetired' using errcode = '22023';
  end if;
  if v_blocks is null or exists (select 1 from unnest(v_blocks) b where b <> all (app.report_block_keys())) then
    raise exception 'unknownBlock' using errcode = '22023';
  end if;
  -- Each figure as shown: its value, and whether it was edited by hand to differ from the value computed.
  select coalesce(jsonb_object_agg(f.key, jsonb_build_object('value', coalesce(f.edited, f.computed, 'null'::jsonb),
           'edited', f.edited is not null and f.edited is distinct from coalesce(f.computed, 'null'::jsonb))), '{}')
  into v_rows from public.report_figure f where f.report_id = new.id;
  if c->'figures' is not null and jsonb_typeof(c->'figures') <> 'object' then
    raise exception 'figuresChanged' using errcode = '22023';
  end if;
  select coalesce(jsonb_object_agg(e.key, jsonb_build_object('value', coalesce(e.value->'value', 'null'::jsonb), 'edited', e.value->'edited')), '{}')
  into v_shown from jsonb_each(coalesce(c->'figures', '{}')) e;
  if v_shown is distinct from v_rows then raise exception 'figuresChanged' using errcode = '22023'; end if;
  if (r.audience = 'team' and (app.report_budget_figures(new.id, c) or v_blocks && array['changes', 'needs_from_sponsor']))
     or (r.audience = 'client' and v_blocks && array['needs_from_sponsor', 'changed_since']) then
    raise exception 'notForAudience' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_blocks) b
    where b = any (case r.audience
                     when 'client' then array['status', 'milestones_expected', 'work', 'budget', 'decisions']
                     when 'team' then array['decisions', 'payments', 'final_payments']
                     else '{}'::text[] end)
      and b <> all (v_included)) then
    raise exception 'flaggedNotIncluded' using errcode = '22023';
  end if;
  return new;
end $$;

revoke execute on function app.status_names_amounts(jsonb), app.report_budget_figures(uuid, jsonb), app.report_amounts(uuid, jsonb) from public;
