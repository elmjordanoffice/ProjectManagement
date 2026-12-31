-- The PDF kept for whoever holds a report's link is of the approval it was printed from (docs/reports-and-sponsor.md section 12.7,
-- decision E184).
--
-- A page takes a moment to print. `app.keep_linked_file` asked only then which approval the link shows, so where the report was
-- opened again and the next version approved meanwhile, the earlier version was kept as that one's file: for a client's report the
-- very file our own managers give. Now the file says which approval it was made of, as our own does, and it is kept while the link
-- still shows that one.

-- As migration 0210 has it, with the approval that the link shows.
drop function app.report_file_by_link(text, document_language);
create function app.report_file_by_link(p_token text, p_language document_language)
returns table (org_id uuid, org_name text, project_name text, project_code text, time_zone text, party_name text, title text, report_kind report_kind,
  audience report_audience, language document_language, period_from date, period_to date, content jsonb, approval_id uuid, approved_by_name text,
  approved_at timestamptz, replaces_at timestamptz, file_key text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select g.id, g.name, pr.name, pr.code, pr.time_zone, pa.name, s.title, r.kind, r.audience, s.language, s.period_from, s.period_to, s.content, s.approval_id,
    s.approved_by_name, s.approved_at, s.replaces_at,
    (select f.file_key from public.report_file f where f.approval_id = s.approval_id and f.format = 'pdf' and f.language = p_language
       and f.template_id is null and f.for_link = (r.audience <> 'client'))
  from app.linked_report(p_token) s
  join public.outgoing o on o.id = s.report_id
  join public.report r on r.outgoing_id = o.id
  join public.organisation g on g.id = s.org_id
  join public.project pr on pr.id = s.project_id
  left join public.party pa on pa.id = o.to_party_id
$$;

-- Keeps the PDF made for whoever holds a link, and says which is kept: none where the link shows another approval by now, or was
-- stopped while it was printed. That one leaves storage again, and since whoever asked for it has it, it is written down that they
-- may have read that approval.
drop function app.keep_linked_file(text, document_language, text, text);
create function app.keep_linked_file(p_token text, p_approval uuid, p_language document_language, p_key text, p_sha256 text) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.report_link;
  v_link boolean;
  v_kept text;
begin
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then return null; end if;
  select * into l from public.report_link x where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if l.id is null or not exists (select 1 from public.outgoing_approval a where a.id = p_approval and a.outgoing_id = l.report_id) then return null; end if;
  if not starts_with(p_key, l.org_id::text || '/') then raise exception 'not a file of this organisation' using errcode = '22023'; end if;
  insert into public.report_given (approval_id, org_id, project_id, report_id) values (p_approval, l.org_id, l.project_id, l.report_id) on conflict (approval_id) do nothing;
  if exists (select 1 from app.linked_report(p_token) s where s.approval_id = p_approval) then
    select r.audience <> 'client' into v_link from public.report r where r.outgoing_id = l.report_id;
    insert into public.report_file (id, org_id, project_id, report_id, approval_id, format, language, for_link, file_key, sha256)
    values (app.uuidv7(), l.org_id, l.project_id, l.report_id, p_approval, 'pdf', p_language, v_link, p_key, p_sha256)
    on conflict (approval_id, format, language, template_id, for_link) do nothing;
    select f.file_key into v_kept from public.report_file f where f.approval_id = p_approval and f.format = 'pdf'
      and f.language = p_language and f.template_id is null and f.for_link = v_link;
  end if;
  if v_kept is distinct from p_key then insert into public.conversation_file_removed (file_key) values (p_key) on conflict (file_key) do update set removed_at = now(); end if;
  return v_kept;
end $$;

revoke all on function app.report_file_by_link(text, document_language), app.keep_linked_file(text, uuid, document_language, text, text) from public;
grant execute on function app.report_file_by_link(text, document_language), app.keep_linked_file(text, uuid, document_language, text, text) to almodeer_app;
