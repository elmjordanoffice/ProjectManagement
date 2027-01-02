-- A report that was given to somebody stands on their own pages until they have opened it (docs/ui/house-style.md section 8).
-- Nothing said whether they had: a report was on its own page alone, and whoever it was for had to look for it there.
--
-- No new table: the row of the space 'matters' in last_seen is one person's own on one project, read by them alone and written
-- only through functions. Its `opened`, which this space never used, holds the papers they have opened, the newest 200.
create function app.open_given(p_project uuid, p_outgoing uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if app.user_id() is null or not exists (select 1 from app.shared_outgoing(p_project) o where o.id = p_outgoing) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  insert into public.last_seen (org_id, project_id, user_id, space, seen_at)
  values (app.org_id(), p_project, app.user_id(), 'matters', now())
  on conflict (user_id, project_id, space) do nothing;
  update public.last_seen l
  set opened = (array_prepend(p_outgoing, l.opened))[1:200], updated_at = now()
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = 'matters' and not p_outgoing = any (l.opened);
end $$;
revoke all on function app.open_given(uuid, uuid) from public;
grant execute on function app.open_given(uuid, uuid) to almodeer_app;

-- The file of a report for whoever reads it in the app: the one its link gives (migration 0212), so a client who signs in keeps
-- hers as well as whoever only has the link. It names who approved it and nobody else of ours. No row where the report isn't
-- shared with the caller, nor for a guest where it was written for our own side, whose notes stay in its file.
create function app.given_report_file(p_project uuid, p_report uuid, p_language document_language)
returns table (org_id uuid, org_name text, project_name text, project_code text, time_zone text, party_name text, title text, report_kind report_kind,
  audience report_audience, language document_language, period_from date, period_to date, content jsonb, approval_id uuid, approved_by_name text,
  approved_at timestamptz, replaces_at timestamptz, file_key text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select g.id, g.name, pr.name, pr.code, pr.time_zone, pa.name, v.title, s.report_kind, s.audience, v.language, v.period_from, v.period_to, v.content, v.approval_id,
    v.approved_by_name, v.approved_at, v.replaces_at,
    (select f.file_key from public.report_file f where f.approval_id = v.approval_id and f.format = 'pdf' and f.language = p_language
       and f.template_id is null and f.for_link = (s.audience <> 'client'))
  from app.shared_outgoing(p_project) s
  cross join lateral app.approved_report(s.id) v
  join public.organisation g on g.id = app.org_id()
  join public.project pr on pr.id = p_project
  left join public.party pa on pa.id = s.to_party_id
  where s.id = p_report and s.kind = 'report' and (s.audience = 'client' or app.org_role() <> 'guest')
$$;

-- Keeps the file made for them, as `app.keep_linked_file` does, and says which is kept: none where another version stands by now.
create function app.keep_given_file(p_project uuid, p_report uuid, p_approval uuid, p_language document_language, p_key text, p_sha256 text) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s record;
  v_kept text;
begin
  if not starts_with(p_key, app.org_id()::text || '/') then raise exception 'not a file of this organisation' using errcode = '22023'; end if;
  select * into s from app.given_report_file(p_project, p_report, p_language);
  if s.approval_id = p_approval then
    insert into public.report_given (approval_id, org_id, project_id, report_id) values (p_approval, s.org_id, p_project, p_report) on conflict (approval_id) do nothing;
    insert into public.report_file (id, org_id, project_id, report_id, approval_id, format, language, for_link, file_key, sha256)
    values (app.uuidv7(), s.org_id, p_project, p_report, p_approval, 'pdf', p_language, s.audience <> 'client', p_key, p_sha256)
    on conflict (approval_id, format, language, template_id, for_link) do nothing;
    select f.file_key into v_kept from public.report_file f where f.approval_id = p_approval and f.format = 'pdf'
      and f.language = p_language and f.template_id is null and f.for_link = (s.audience <> 'client');
  end if;
  if v_kept is distinct from p_key then insert into public.conversation_file_removed (file_key) values (p_key) on conflict (file_key) do update set removed_at = now(); end if;
  return v_kept;
end $$;
revoke all on function app.given_report_file(uuid, uuid, document_language), app.keep_given_file(uuid, uuid, uuid, document_language, text, text) from public;
grant execute on function app.given_report_file(uuid, uuid, document_language), app.keep_given_file(uuid, uuid, uuid, document_language, text, text) to almodeer_app;
