-- Whoever holds a live report link takes the report along as a PDF as well (docs/ui/pages/paper.md section 2): the frozen
-- content its approval is bound to, served while the link is live and its report still matches that approval. Taking the file
-- is no opening of the page, so it isn't counted as one. Anything else gives no row.
create function app.report_file_by_link(p_token text)
returns table (org_name text, project_name text, project_code text, party_name text, title text, report_kind report_kind,
  audience report_audience, language document_language, period_from date, period_to date, content jsonb, approved_by_name text, approved_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select g.name, pr.name, pr.code, pa.name, o.title, r.kind, r.audience, o.language, o.period_from, o.period_to, o.content, u.name, a.approved_at
  from public.report_link l
  join public.outgoing o on o.id = l.report_id
  join public.report r on r.outgoing_id = o.id
  join public.organisation g on g.id = o.org_id
  join public.project pr on pr.id = o.project_id
  join lateral (select x.content_hash, x.approved_by, x.approved_at from public.outgoing_approval x where x.outgoing_id = o.id order by x.approved_at desc, x.id desc limit 1) a on true
  left join public.party pa on pa.id = o.to_party_id
  left join public.app_user u on u.id = a.approved_by
  where coalesce(p_token, '') ~ '^[A-Za-z0-9_-]{43}$'
    and l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and l.revoked_at is null and l.expires_at > now() and o.status in ('approved', 'sent')
    and a.content_hash = l.approval_hash and o.content_hash = l.approval_hash
$$;

revoke execute on function app.report_file_by_link(text) from public;
grant execute on function app.report_file_by_link(text) to almodeer_app;
