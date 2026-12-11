-- Step 3c: the comment box on a report says exactly who can read its comments (docs/reports-and-
-- sponsor.md section 11.2): the project manager, the co-manager, and the team and the sponsor where
-- the report is shared with them. A team member or the sponsor reads a sent report without reading
-- `outgoing`, so this tells whoever reads the report's comments (app.reads_report) whether it is
-- shared with the team and with the sponsor, and nothing else.
create function app.report_comment_readers(p_report uuid, p_project uuid) returns table (team boolean, sponsor boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select 'team'::project_role = any (o.shared_with_roles), 'sponsor'::project_role = any (o.shared_with_roles)
  from public.outgoing o
  where o.id = p_report and o.project_id = p_project and app.reads_report(p_report, p_project)
$$;

revoke execute on function app.report_comment_readers(uuid, uuid) from public;
grant execute on function app.report_comment_readers(uuid, uuid) to almodeer_app;
