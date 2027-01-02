-- A payment request, a change request, a request for word and a closure pack downloaded again are the very paper that was given
-- (docs/living-plans.md section 6.2, docs/closure-and-portfolio.md section 4.5), as a report is since migration 0210 (E184). Each was
-- made anew for every download, so one given in March and taken again in June held whatever had changed since: the client's name, the
-- project's, that it was sent, or the way Almodeer sets a page. Now the first file made of an approval, in one format and language, is
-- kept and is given again from then on.

-- One file of one approval. A closure pack that was answered says so on its certificate, so the file made then is another paper and
-- is kept beside the one that was sent: `answer` is the fingerprint of what it says of the answer.
create table paper_file (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  outgoing_id uuid not null,
  approval_id uuid not null,
  format text not null check (format in ('pdf', 'docx')),
  language document_language not null,
  answer char(64) check (answer ~ '^[0-9a-f]{64}$'),
  file_key text not null check (length(file_key) between 1 and 300),
  sha256 char(64) not null check (sha256 ~ '^[0-9a-f]{64}$'),
  made_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, outgoing_id) references outgoing(project_id, id) on delete cascade,
  foreign key (org_id, approval_id) references outgoing_approval(org_id, id) on delete cascade,
  unique (org_id, id),
  unique nulls not distinct (approval_id, format, language, answer)
);
create index paper_file_outgoing_idx on paper_file(outgoing_id);
alter table paper_file enable row level security;
create policy paper_file_select on paper_file for select using (org_id = app.org_id() and app.manages_project(project_id));
grant select on paper_file to almodeer_app;

insert into file_key_column (table_name, column_name, json_key, is_array) values ('paper_file', 'file_key', null, false);
insert into archive_guard_exemption (table_name, reason) values
  ('paper_file', 'A paper that was approved may still be taken along from an archived project. The first file made of it is kept, which changes nothing of the paper.');

-- The approval of a paper that stands, for whoever may take its file along: its managers, whoever it was sent to in the app, and
-- whoever holds a live link to a closure pack, by its token. Null for anybody else, and where no approval stands.
create function app.standing_paper(p_outgoing uuid, p_token text) returns public.outgoing_approval
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.closure_pack_link;
  o public.outgoing;
  a public.outgoing_approval;
begin
  if p_token is null then
    select * into o from public.outgoing x where x.id = p_outgoing and x.org_id = app.org_id() and x.kind <> 'report'
      and (app.manages_project(x.project_id) or exists (select 1 from app.shared_outgoing(x.project_id) s where s.id = x.id));
  else
    l := app.live_pack_link(p_token);
    if l.id is null then return null; end if;
    select * into o from public.outgoing x where x.id = l.pack_id;
  end if;
  if o.id is null or o.status not in ('approved', 'sent') then return null; end if;
  a := app.report_approval(o.id);
  return case when a.content_hash = o.content_hash then a end;
end $$;

-- The approval that stands, and the file kept of it, if one was made.
create function app.kept_paper(p_outgoing uuid, p_token text, p_format text, p_language document_language, p_answer text) returns table (approval_id uuid, file_key text)
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  select a.id, (select f.file_key from public.paper_file f where f.approval_id = a.id and f.format = p_format and f.language = p_language
                  and f.answer is not distinct from p_answer)
  from app.standing_paper(p_outgoing, p_token) a where a.id is not null
$$;

-- Keeps a file made of an approval, and says which is kept: the first one made, also where two asked at once. None where that approval
-- stands no more: the paper was opened again, or its link was stopped, while the file was made. A file that isn't the one kept leaves
-- storage again.
create function app.keep_paper(p_outgoing uuid, p_token text, p_approval uuid, p_format text, p_language document_language, p_answer text, p_key text, p_sha256 text) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.outgoing_approval := app.standing_paper(p_outgoing, p_token);
  v_kept text;
begin
  if a.id is null or a.id is distinct from p_approval then return null; end if;
  if not starts_with(p_key, a.org_id::text || '/') then raise exception 'not a file of this organisation' using errcode = '22023'; end if;
  insert into public.paper_file (id, org_id, project_id, outgoing_id, approval_id, format, language, answer, file_key, sha256)
  values (app.uuidv7(), a.org_id, a.project_id, a.outgoing_id, a.id, p_format, p_language, p_answer, p_key, p_sha256)
  on conflict (approval_id, format, language, answer) do nothing;
  select f.file_key into v_kept from public.paper_file f where f.approval_id = a.id and f.format = p_format and f.language = p_language
    and f.answer is not distinct from p_answer;
  if v_kept <> p_key then insert into public.conversation_file_removed (file_key) values (p_key) on conflict (file_key) do update set removed_at = now(); end if;
  return v_kept;
end $$;

-- The files of an approval that another one replaced go, and so do a cancelled paper's.
create trigger paper_file_go after delete on paper_file for each row execute function app.let_report_file_go();
create or replace function app.drop_replaced_files() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.report_file f where f.report_id = new.outgoing_id and f.approval_id <> new.id;
  delete from public.paper_file f where f.outgoing_id = new.outgoing_id and f.approval_id <> new.id;
  return null;
end $$;
create function app.drop_cancelled_files() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.paper_file f where f.outgoing_id = new.id;
  return null;
end $$;
create trigger outgoing_cancelled_files after update of status on outgoing
  for each row when (new.status = 'cancelled' and old.status <> 'cancelled') execute function app.drop_cancelled_files();

revoke all on function app.standing_paper(uuid, text), app.kept_paper(uuid, text, text, document_language, text),
  app.keep_paper(uuid, text, uuid, text, document_language, text, text, text), app.drop_cancelled_files() from public;
grant execute on function app.kept_paper(uuid, text, text, document_language, text),
  app.keep_paper(uuid, text, uuid, text, document_language, text, text, text) to almodeer_app;
select app.install_archive_guards();
