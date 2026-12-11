-- Step 3c: a saved custom report added to a draft report as a block (docs/reports-and-sponsor.md
-- section 12.3; docs/architecture.md section 3.9). The block's values are report figures, each with its
-- catalogue measure, the saved report and the group it counts as its source, so the approval's
-- fingerprint, hand edits and the budget checks of migration 0035 hold for them as for any figure.
--
-- Its rows follow the audience rules like any block: each measure follows the block whose records it
-- counts (packages/domain `MEASURE_BLOCK`, `customBlockRule`). A count cannot leave out the records an
-- audience may not read, so a block offered for entries marked safe to share outside, or for decisions
-- from that party's minutes, is flagged, and one offered only for the audience's own party, or for what
-- was sent to it, is never offered. The confidence count is in no report. Approval refuses a value its
-- audience never gets (notForAudience), and one flagged for it unless the custom block is included on
-- purpose (flaggedNotIncluded).
--
-- Sharing in the app: a custom report counting risks or issues takes in entries not marked safe to
-- share outside, one counting decisions or payments holds them, and one counting change requests,
-- client requests or documents sent holds the managers' change log; the team's and observers' ticks are
-- refused for them as for the blocks of the same records. Its amounts are budget figures already.

-- How an audience gets a value of a saved custom report, by its catalogue measure: 'in', 'flagged' or
-- 'never', as packages/domain `customBlockRule` gives it for one measure.
create function app.custom_measure_rule(m text, a report_audience) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case
    when m in ('tasks', 'tasks_late', 'working_days_late', 'work_done_days', 'commitments', 'commitments_overdue') then case a when 'client' then 'flagged' else 'in' end
    when m in ('milestones_due', 'milestones_missed') then 'in'
    when m in ('risks_open', 'risks_attention', 'risks_past_review', 'issues_open', 'decisions', 'decisions_overdue') then case a when 'sponsor' then 'in' else 'flagged' end
    when m in ('change_requests', 'client_requests', 'documents_sent') then case a when 'sponsor' then 'in' else 'never' end
    when m = 'deliveries' then case a when 'client' then 'never' else 'in' end
    when m in ('amount_requested', 'amount_paid', 'amount_overdue') then case a when 'client' then 'never' when 'team' then 'flagged' else 'in' end
    when m in ('budget', 'spent', 'work_done_value') then case a when 'client' then 'flagged' when 'team' then 'never' else 'in' end
    else 'never' end
$$;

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
  -- The catalogue measures of the saved custom reports the report holds: their counts take in what
  -- the role may not read.
  custom as (select distinct f.source->>'measure' as m from public.report_figure f where f.report_id = p_report and f.source ? 'savedReportId'),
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
    select 'team', case
        when c.m in ('risks_open', 'risks_attention', 'risks_past_review', 'issues_open') then 'internal_entries'
        when c.m in ('decisions', 'decisions_overdue') then 'decisions'
        when c.m in ('amount_requested', 'amount_paid', 'amount_overdue') then 'payments'
        else 'changes' end
    from h, custom c
    where c.m in ('risks_open', 'risks_attention', 'risks_past_review', 'issues_open', 'decisions', 'decisions_overdue',
                  'amount_requested', 'amount_paid', 'amount_overdue', 'change_requests', 'client_requests', 'documents_sent')
      and not (h.audience = 'team' and 'custom' = any (h.included) and c.m not in ('change_requests', 'client_requests', 'documents_sent'))
    union all
    select 'observer', case when c.m in ('change_requests', 'client_requests', 'documents_sent') then 'changes' else 'internal_entries' end
    from custom c
    where c.m in ('risks_open', 'risks_attention', 'risks_past_review', 'issues_open', 'change_requests', 'client_requests', 'documents_sent')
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

-- Approving a report (migrations 0027 and 0035), with the values of the saved custom reports it holds.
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
  -- A saved custom report's values follow its measures' rules: one its audience never gets is refused,
  -- and one flagged for it is approved only with the custom block included on purpose.
  if exists (select 1 from public.report_figure f where f.report_id = new.id and f.source ? 'savedReportId'
             and app.custom_measure_rule(f.source->>'measure', r.audience) = 'never') then
    raise exception 'notForAudience' using errcode = '22023';
  end if;
  if 'custom' <> all (v_included) and exists (
       select 1 from public.report_figure f where f.report_id = new.id and f.source ? 'savedReportId'
         and app.custom_measure_rule(f.source->>'measure', r.audience) = 'flagged') then
    raise exception 'flaggedNotIncluded' using errcode = '22023';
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

revoke execute on function app.custom_measure_rule(text, report_audience) from public;
