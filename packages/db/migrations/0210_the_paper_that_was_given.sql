-- A paper that was given stays the paper that was given (docs/reports-and-sponsor.md sections 12.5, 12.7 and 12.8, decisions E184
-- and E186).
--
-- - A file was made anew each time somebody downloaded it, so a report given in March and downloaded again in June held whatever had
--   changed since: the organisation's name or that of whoever approved it, and the way Almodeer sets a page. Now the first file made
--   of an approval, in one format and language, is kept and is given again from then on.
-- - A live link opened nothing as soon as its report was opened again, though whoever has it was given a paper that was approved,
--   and nothing ever after. Now it is bound to the report's latest approval, for the company and the audience it was made for: it
--   shows what was approved last until something else is, and then that.
-- - Whoever has read an earlier version is told by the paper itself that this one replaces it. So it is written down which approvals
--   somebody may have read.

-- One file of one approval: its format, its language, and the organisation's template it was made with, if any.
create table report_file (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  report_id uuid not null,
  approval_id uuid not null,
  format text not null check (format in ('pdf', 'docx', 'pptx')),
  language document_language not null,
  template_id uuid,
  -- The one that a live link gives, where it says less than our own: who prepared it is not for whoever has only a link.
  for_link boolean not null default false,
  file_key text not null check (length(file_key) between 1 and 300),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  made_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, report_id) references report(project_id, outgoing_id) on delete cascade,
  foreign key (org_id, approval_id) references outgoing_approval(org_id, id) on delete cascade,
  foreign key (org_id, template_id) references report_template(org_id, id),
  unique (org_id, id),
  unique nulls not distinct (approval_id, format, language, template_id, for_link)
);
create index report_file_report_idx on report_file(report_id);

-- What a report said when it was approved, while it is open again: what its live links show.
create table report_reopened (
  report_id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  approval_id uuid not null,
  title text not null,
  language document_language not null,
  period_from date,
  period_to date,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  logo_key text generated always as (content->'logo'->>'key') stored,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, report_id) references report(project_id, outgoing_id) on delete cascade,
  foreign key (org_id, approval_id) references outgoing_approval(org_id, id) on delete cascade
);

-- An approval that somebody may have read: a file was made of it, or a link opened on it.
create table report_given (
  approval_id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  report_id uuid not null,
  first_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, report_id) references report(project_id, outgoing_id) on delete cascade,
  foreign key (org_id, approval_id) references outgoing_approval(org_id, id) on delete cascade
);
create index report_given_report_idx on report_given(report_id);

alter table report_file enable row level security;
create policy report_file_select on report_file for select using (org_id = app.org_id() and app.manages_project(project_id));
alter table report_reopened enable row level security;
create policy report_reopened_select on report_reopened for select using (org_id = app.org_id() and app.manages_project(project_id));
alter table report_given enable row level security;
create policy report_given_select on report_given for select using (org_id = app.org_id() and app.manages_project(project_id));
grant select on report_file, report_reopened, report_given to almodeer_app;

insert into file_key_column (table_name, column_name, json_key, is_array) values
  ('report_file', 'file_key', null, false),
  ('report_reopened', 'logo_key', null, false);
insert into archive_guard_exemption (table_name, reason) values
  ('report_file', 'An approved report may still be taken along from an archived project. The first file made of it is kept, which changes nothing of the report.'),
  ('report_given', 'That somebody may have read an approval, by its file or by a link, both of which an archived project still gives.');

-- Whom a link was made for, and the approval that its last opening showed. A link whose approval another had already replaced opened
-- nothing, and its manager was told so: it has no audience here, and stays shut.
alter table report_link add column audience report_audience, add column to_party_id uuid, add column shown_approval_id uuid;
alter table report_link add foreign key (project_id, to_party_id) references party(project_id, id);

-- A report's latest approval.
create function app.report_approval(p_report uuid) returns public.outgoing_approval
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select a from public.outgoing_approval a where a.outgoing_id = p_report order by a.approved_at desc, a.id desc limit 1
$$;

alter table report_link disable trigger report_link_audit;
update report_link l set audience = r.audience, to_party_id = o.to_party_id
from report r join outgoing o on o.id = r.outgoing_id
where r.outgoing_id = l.report_id and (app.report_approval(o.id)).content_hash = l.approval_hash;
alter table report_link enable trigger report_link_audit;
insert into report_given (approval_id, org_id, project_id, report_id, first_at)
select distinct on (a.id) a.id, a.org_id, a.project_id, a.outgoing_id, l.first_opened_at
from report_link l join outgoing_approval a on a.outgoing_id = l.report_id and a.content_hash = l.approval_hash and a.approved_at <= l.created_at
where l.first_opened_at is not null order by a.id, l.first_opened_at;

-- The version of a report that whoever may read what was approved gets now: the one that stands approved or, while the report is open
-- again, the one approved before. No row for a report that was never approved, was cancelled, or was changed under its approval.
-- `replaces_at`: when the last version before it that somebody may have read was approved, where it said something else.
create function app.approved_report(p_report uuid)
returns table (approval_id uuid, title text, language document_language, period_from date, period_to date, content jsonb, approved_by_name text, approved_at timestamptz,
  replaces_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select a.id, coalesce(r.title, o.title), coalesce(r.language, o.language), case when r.report_id is null then o.period_from else r.period_from end,
    case when r.report_id is null then o.period_to else r.period_to end, coalesce(r.content, o.content), u.name, a.approved_at,
    (select max(e.approved_at) from public.outgoing_approval e join public.report_given g on g.approval_id = e.id
     where e.outgoing_id = o.id and e.content_hash <> a.content_hash and (e.approved_at, e.id) < (a.approved_at, a.id))
  from public.outgoing o
  join lateral (select (app.report_approval(o.id)).*) a on a.id is not null
  left join public.report_reopened r on r.report_id = o.id and o.status = 'draft'
  left join public.app_user u on u.id = a.approved_by
  where o.id = p_report and o.kind = 'report'
    and (r.approval_id = a.id or (o.status in ('approved', 'sent') and o.content_hash = a.content_hash))
$$;

-- When a report that the caller reads in the app was corrected, and when the version it replaces was approved. No row where it
-- replaces none.
create function app.report_corrected(p_report uuid) returns table (corrected_at timestamptz, replaces_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select v.approved_at, v.replaces_at
  from public.outgoing o cross join lateral app.approved_report(o.id) v
  where o.id = p_report and o.org_id = app.org_id() and v.replaces_at is not null
    and (app.manages_project(o.project_id) or exists (select 1 from app.shared_outgoing(o.project_id) s where s.id = o.id))
$$;

-- Opened again, what was approved is kept for whoever has a link to it. Approved again, or cancelled, that goes, and with it the
-- files of every approval but the one that stands: of a cancelled report, all of them.
create function app.keep_what_was_given() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.outgoing_approval := app.report_approval(new.id);
begin
  if new.status = 'draft' then
    if a.content_hash = old.content_hash then
      insert into public.report_reopened (report_id, org_id, project_id, approval_id, title, language, period_from, period_to, content)
      values (old.id, old.org_id, old.project_id, a.id, old.title, old.language, old.period_from, old.period_to, old.content);
    end if;
  else
    delete from public.report_reopened r where r.report_id = new.id;
    if new.status = 'cancelled' then delete from public.report_file f where f.report_id = new.id; end if;
  end if;
  return null;
end $$;
create trigger outgoing_report_given after update of status on outgoing
  for each row when (new.kind = 'report' and old.status is distinct from new.status) execute function app.keep_what_was_given();

create function app.drop_replaced_files() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.report_file f where f.report_id = new.outgoing_id and f.approval_id <> new.id;
  return null;
end $$;
create trigger outgoing_approval_files after insert on outgoing_approval for each row execute function app.drop_replaced_files();

-- A file whose row goes leaves storage once nothing else holds it, as a removed comment's does (migration 0185).
create function app.let_report_file_go() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  insert into public.conversation_file_removed (file_key) values (old.file_key) on conflict (file_key) do update set removed_at = now();
  return null;
end $$;
create trigger report_file_go after delete on report_file for each row execute function app.let_report_file_go();

-- Keeps a file made of the approval that stands, and says which is kept: the first one made, also where two asked at once. From here
-- on somebody may have read it.
create function app.keep_report_file(p_report uuid, p_approval uuid, p_format text, p_language document_language, p_template uuid, p_key text, p_sha256 text) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_kept text;
begin
  select * into o from public.outgoing x where x.id = p_report and x.org_id = app.org_id() and x.kind = 'report';
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'report not found' using errcode = 'P0002'; end if;
  if o.status not in ('approved', 'sent') or not exists (select 1 from app.approved_report(o.id) x where x.approval_id = p_approval) then
    raise exception 'approvalStale' using errcode = '22023';
  end if;
  if not starts_with(p_key, o.org_id::text || '/') then raise exception 'not a file of this organisation' using errcode = '22023'; end if;
  insert into public.report_file (id, org_id, project_id, report_id, approval_id, format, language, template_id, file_key, sha256)
  values (app.uuidv7(), o.org_id, o.project_id, o.id, p_approval, p_format, p_language, p_template, p_key, p_sha256)
  on conflict (approval_id, format, language, template_id, for_link) do nothing;
  insert into public.report_given (approval_id, org_id, project_id, report_id) values (p_approval, o.org_id, o.project_id, o.id) on conflict (approval_id) do nothing;
  select f.file_key into v_kept from public.report_file f where f.approval_id = p_approval and f.format = p_format
    and f.language = p_language and f.template_id is not distinct from p_template and not f.for_link;
  -- Made at the same moment as the one that is kept, it leaves storage again.
  if v_kept <> p_key then insert into public.conversation_file_removed (file_key) values (p_key) on conflict (file_key) do update set removed_at = now(); end if;
  return v_kept;
end $$;

-- What a live link shows, by its token: its report's latest approved version, for the company and the audience the link was made for,
-- until its last day. No row for a link that is stopped, past its day, or shows nothing.
create function app.linked_report(p_token text)
returns table (link_id uuid, org_id uuid, project_id uuid, report_id uuid, approval_id uuid, title text, language document_language, period_from date,
  period_to date, content jsonb, approved_by_name text, approved_at timestamptz, replaces_at timestamptz, sent_on date, expires_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select l.id, l.org_id, l.project_id, o.id, v.approval_id, v.title, v.language, v.period_from, v.period_to, v.content, v.approved_by_name, v.approved_at, v.replaces_at, o.sent_on, l.expires_at
  from public.report_link l
  join public.outgoing o on o.id = l.report_id
  join public.report r on r.outgoing_id = o.id
  cross join lateral app.approved_report(o.id) v
  where coalesce(p_token, '') ~ '^[A-Za-z0-9_-]{43}$'
    and l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and l.revoked_at is null and l.expires_at > now() and l.audience = r.audience and l.to_party_id is not distinct from o.to_party_id
$$;

-- As migration 0027 has it; the link says whom it is for.
create or replace function app.make_report_link(p_report uuid, p_token text, p_days integer default 30)
returns table (link_id uuid, expires_at timestamptz)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
  v_id uuid := app.uuidv7();
  v_expires timestamptz;
begin
  select * into o from public.outgoing x where x.id = p_report and x.org_id = app.org_id() and x.kind = 'report';
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'report not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then raise exception 'only the project manager makes a live link' using errcode = '42501'; end if;
  if o.status not in ('approved', 'sent') then raise exception 'notApproved' using errcode = '22023'; end if;
  select a.content_hash into v_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if v_hash is distinct from o.content_hash::text then raise exception 'approvalStale' using errcode = '22023'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'badToken' using errcode = '22023'; end if;
  if p_days is null or p_days not between 1 and 90 then raise exception 'linkDays' using errcode = '22023'; end if;
  v_expires := now() + make_interval(days => p_days);
  insert into public.report_link (id, org_id, project_id, report_id, token_hash, approval_hash, expires_at, created_by, created_at, audience, to_party_id)
  select v_id, o.org_id, o.project_id, o.id, encode(sha256(convert_to(p_token, 'UTF8')), 'hex'), v_hash, v_expires, app.user_id(), now(), r.audience, o.to_party_id
  from public.report r where r.outgoing_id = o.id;
  return query select v_id, v_expires;
end $$;

-- As migration 0027 has it, of what the link shows now, with the time zone that its days are told in and the version it replaces.
-- The log says which approval each opening showed.
drop function app.report_by_link(text);
create function app.report_by_link(p_token text)
returns table (available boolean, org_name text, project_name text, party_name text, title text, report_kind report_kind,
  audience report_audience, language document_language, period_from date, period_to date, content jsonb, clauses jsonb,
  approved_by_name text, approved_at timestamptz, sent_on date, expires_at timestamptz, time_zone text, replaces_at timestamptz)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.report_link;
  s record;
begin
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then return; end if;
  select * into l from public.report_link x where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if l.id is null then return; end if;
  select * into s from app.linked_report(p_token);
  if s.link_id is null then
    return query select false, g.name, null::text, null::text, null::text, null::report_kind, null::report_audience, null::document_language,
      null::date, null::date, null::jsonb, null::jsonb, null::text, null::timestamptz, null::date, null::timestamptz, null::text, null::timestamptz
    from public.organisation g where g.id = l.org_id;
    return;
  end if;
  update public.report_link x
  set open_count = x.open_count + 1, first_opened_at = coalesce(x.first_opened_at, now()), last_opened_at = now(), shown_approval_id = s.approval_id
  where x.id = l.id;
  insert into public.report_given (approval_id, org_id, project_id, report_id) values (s.approval_id, s.org_id, s.project_id, s.report_id) on conflict (approval_id) do nothing;
  return query
  select true, g.name, pr.name, pa.name, s.title, r.kind, r.audience, s.language, s.period_from, s.period_to, s.content,
    (select coalesce(jsonb_object_agg(c.id, p.clause_ref), '{}'::jsonb)
     from public.citation c join public.passage p on p.id = c.passage_id
     where c.org_id = s.org_id and c.project_id = s.project_id and c.id::text in (select app.outgoing_citation_ids(s.content))),
    s.approved_by_name, s.approved_at, s.sent_on, s.expires_at, pr.time_zone::text, s.replaces_at
  from public.organisation g
  join public.project pr on pr.id = s.project_id
  join public.report r on r.outgoing_id = s.report_id
  join public.outgoing o on o.id = s.report_id
  left join public.party pa on pa.id = o.to_party_id
  where g.id = s.org_id;
end $$;

-- As migration 0156 has it, of what the link shows now, with the file that is kept of it in a language: a client's is the very one
-- our own managers give, and any other's its own, since theirs says who prepared it.
drop function app.report_file_by_link(text);
create function app.report_file_by_link(p_token text, p_language document_language)
returns table (org_id uuid, org_name text, project_name text, project_code text, time_zone text, party_name text, title text, report_kind report_kind,
  audience report_audience, language document_language, period_from date, period_to date, content jsonb, approved_by_name text, approved_at timestamptz,
  replaces_at timestamptz, file_key text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select g.id, g.name, pr.name, pr.code, pr.time_zone, pa.name, s.title, r.kind, r.audience, s.language, s.period_from, s.period_to, s.content, s.approved_by_name, s.approved_at,
    s.replaces_at,
    (select f.file_key from public.report_file f where f.approval_id = s.approval_id and f.format = 'pdf' and f.language = p_language
       and f.template_id is null and f.for_link = (r.audience <> 'client'))
  from app.linked_report(p_token) s
  join public.outgoing o on o.id = s.report_id
  join public.report r on r.outgoing_id = o.id
  join public.organisation g on g.id = s.org_id
  join public.project pr on pr.id = s.project_id
  left join public.party pa on pa.id = o.to_party_id
$$;

-- Keeps the PDF made for whoever holds a link, and says which is kept.
create function app.keep_linked_file(p_token text, p_language document_language, p_key text, p_sha256 text) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s record;
  v_link boolean;
  v_kept text;
begin
  select * into s from app.linked_report(p_token);
  if s.link_id is null then return null; end if;
  if not starts_with(p_key, s.org_id::text || '/') then raise exception 'not a file of this organisation' using errcode = '22023'; end if;
  select r.audience <> 'client' into v_link from public.report r where r.outgoing_id = s.report_id;
  insert into public.report_file (id, org_id, project_id, report_id, approval_id, format, language, for_link, file_key, sha256)
  values (app.uuidv7(), s.org_id, s.project_id, s.report_id, s.approval_id, 'pdf', p_language, v_link, p_key, p_sha256)
  on conflict (approval_id, format, language, template_id, for_link) do nothing;
  insert into public.report_given (approval_id, org_id, project_id, report_id) values (s.approval_id, s.org_id, s.project_id, s.report_id) on conflict (approval_id) do nothing;
  select f.file_key into v_kept from public.report_file f where f.approval_id = s.approval_id and f.format = 'pdf'
    and f.language = p_language and f.template_id is null and f.for_link = v_link;
  if v_kept <> p_key then insert into public.conversation_file_removed (file_key) values (p_key) on conflict (file_key) do update set removed_at = now(); end if;
  return v_kept;
end $$;

-- As migration 0027 has it, with the approval that an opening of a link showed.
create or replace function app.audit_reports() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
  v_project uuid;
  v_subject uuid;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'version' - 'updated_at') = (to_jsonb(old) - 'version' - 'updated_at') then
    return null;
  end if;
  if tg_table_name = 'report' then
    v_project := rec.project_id;
    v_subject := rec.outgoing_id;
    action := 'report.' || case tg_op when 'INSERT' then 'compose' else 'change' end;
    details := jsonb_build_object('kind', rec.kind, 'audience', rec.audience, 'version', rec.version);
  elsif tg_table_name = 'report_figure' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'report_figure.' || case
      when tg_op = 'INSERT' then 'add'
      when tg_op = 'DELETE' then 'remove'
      when new.edited is distinct from old.edited then 'edit'
      else 'compose' end;
    details := jsonb_build_object('report', rec.report_id, 'version', rec.version);
  elsif tg_table_name = 'report_link' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'report_link.' || case
      when tg_op = 'INSERT' then 'make'
      when new.revoked_at is not null and old.revoked_at is null then 'revoke'
      else 'open' end;
    details := jsonb_build_object('report', rec.report_id, 'approval', case when action = 'report_link.open' then rec.shown_approval_id end);
  elsif tg_table_name = 'report_template' then
    v_subject := rec.id;
    action := 'report_template.' || case
      when tg_op = 'INSERT' then 'upload'
      when new.status is distinct from old.status then 'retire'
      else 'change' end;
    details := jsonb_build_object('type', rec.file_type, 'status', rec.status, 'version', rec.version);
  elsif tg_table_name = 'saved_report' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'saved_report.' || case tg_op when 'INSERT' then 'save' when 'DELETE' then 'delete' else 'change' end;
    details := jsonb_build_object('version', rec.version);
  elsif tg_table_name = 'comment' then
    v_project := rec.project_id;
    v_subject := rec.id;
    action := 'comment.add';
    details := jsonb_build_object('subject_type', rec.subject_type, 'subject', rec.subject_id, 'reply_to', rec.reply_to_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, v_project, app.user_id(), action, tg_table_name, v_subject, jsonb_strip_nulls(details));
  return null;
end $$;

revoke all on function app.report_approval(uuid), app.approved_report(uuid), app.report_corrected(uuid), app.keep_what_was_given(), app.drop_replaced_files(), app.let_report_file_go(),
  app.keep_report_file(uuid, uuid, text, document_language, uuid, text, text), app.linked_report(text),
  app.report_by_link(text), app.report_file_by_link(text, document_language), app.keep_linked_file(text, document_language, text, text) from public;
grant execute on function app.keep_report_file(uuid, uuid, text, document_language, uuid, text, text),
  app.report_corrected(uuid), app.report_by_link(text), app.report_file_by_link(text, document_language), app.keep_linked_file(text, document_language, text, text) to almodeer_app;
grant select (audience, to_party_id) on report_link to almodeer_app;
select app.install_archive_guards();
