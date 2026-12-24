-- Whether Deputy is at work on something that both managers read, whoever asked (docs/architecture.md section 4.2).
--
-- A person reads their own jobs alone (job_select, migration 0003). So while a report's words were being drafted for the project
-- manager, the co-manager read that nothing was, and could start a second run beside the first; a second press on a closure pack's
-- letter ended in an error; and the suggested approach, which always runs as the project manager, never said to the co-manager that
-- it was on its way. Decisions, the registers and the team's conversation have a function of their own already (0025, 0023, 0113);
-- plans, kick-off drafts, readings, rehearsals and a brief's topic keep their state in a row that both managers read.

-- Yes or no, never whose run it is or since when. It answers those who may read the draft itself, as outgoing_select and the
-- approach's page have it; anyone else, and any other kind of job, is told no. What a person asks for themselves stays theirs:
-- their check-in's draft, a private review's habit, a question, a report of their own.
create function app.deputy_at_work(p_kind text, p_subject uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.job j
    where j.kind = p_kind and j.subject_id = p_subject and j.org_id = app.org_id() and j.status in ('queued', 'running')
      and case
        when j.kind in ('draft_report', 'draft_handover_letter') then exists (
          select 1 from public.outgoing o where o.id = j.subject_id and o.org_id = j.org_id and app.manages_project(o.project_id))
        when j.kind = 'suggest_approach' then app.manages_project(j.subject_id)
        else false
      end)
$$;
revoke execute on function app.deputy_at_work(text, uuid) from public;
grant execute on function app.deputy_at_work(text, uuid) to almodeer_app;

-- One run at a time for a report's words, as a pack's letter has it (0108). A second one queued before this rule, if any, is ended.
update job set status = 'failed', last_error = 'run.duplicate', locked_until = null, updated_at = now()
where id in (
  select id from (
    select id, row_number() over (partition by subject_id order by created_at, id) as n
    from job where kind = 'draft_report' and status in ('queued', 'running')) ranked
  where n > 1);
create unique index job_draft_report_idx on job (subject_id) where kind = 'draft_report' and status in ('queued', 'running');
