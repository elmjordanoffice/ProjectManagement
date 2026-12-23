-- Custom reports count late work as every other page does (the truth-first work of 23 December 2026;
-- docs/reports-and-sponsor.md section 12.11, catalogue version 3). "Late tasks" and "Milestones missed"
-- counted everything that finished after its due date or was expected to, 27 tasks on the demo where the
-- Schedule calls 5 late. Those two keep their keys, which saved reports and recorded answers hold, under a
-- name that says what they count, and `tasks_overdue` and `milestones_overdue` count what is late: past its
-- due date and not done.
--
-- How an audience gets a value of a saved custom report (migration 0045), with the two new measures under
-- the rule of the measures beside them, as `MEASURE_BLOCK` in packages/domain/src/reports.ts has them.
create or replace function app.custom_measure_rule(m text, a report_audience) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case
    when m in ('tasks', 'tasks_overdue', 'tasks_late', 'working_days_late', 'work_done_days', 'commitments', 'commitments_overdue') then case a when 'client' then 'flagged' else 'in' end
    when m in ('milestones_due', 'milestones_overdue', 'milestones_missed') then 'in'
    when m in ('risks_open', 'risks_attention', 'risks_past_review', 'issues_open', 'decisions', 'decisions_overdue') then case a when 'sponsor' then 'in' else 'flagged' end
    when m in ('change_requests', 'client_requests', 'documents_sent') then case a when 'sponsor' then 'in' else 'never' end
    when m = 'deliveries' then case a when 'client' then 'never' else 'in' end
    when m in ('amount_requested', 'amount_paid', 'amount_overdue') then case a when 'client' then 'never' when 'team' then 'flagged' else 'in' end
    when m in ('budget', 'spent', 'work_done_value') then case a when 'client' then 'flagged' when 'team' then 'never' else 'in' end
    when m in ('items_done', 'points_done') then case a when 'client' then 'never' else 'in' end
    else 'never' end
$$;
