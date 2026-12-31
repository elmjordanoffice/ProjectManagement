-- The contract a person chooses before its project exists (docs/delivery-and-agile.md section 4.2, decision E187).
--
-- A new project starts from its contract, and the page used to hold the file in the browser: it was sent once to be read for the
-- details and again once the project existed, and it was gone when the page was left. Now it goes up once and is read once, to a
-- place of its own, and moves into the project in the change that makes the project.
--
-- It is a contract nobody has agreed to share yet, so its rules are stricter than a project's:
-- - Only the person who chose it reaches it, and only in the organisation they chose it in: no administrator, no other member, and
--   no function that searches, counts, exports or asks Deputy. It leaves no line in the audit trail, whose readers are others.
-- - It goes when they start over, when they may no longer start a project here, when they leave the organisation, and 14 days
--   after they last opened it. The stored file goes with it, as every file does that nothing holds (docs/architecture.md section 3.15).

-- Who starts projects, asked of any member: the same rule for the person who presses and for what a change of role takes with it.
create function app.may_start_projects(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select m.role in ('owner', 'admin')
        or (m.role in ('member', 'portfolio_lead') and (o.project_creation = 'members' or m.may_create_projects))
    from public.membership m join public.organisation o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = p_user), false)
$$;
create or replace function app.can_create_project() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.may_start_projects(app.org_id(), app.user_id())
$$;

-- "05/06/2027" is 5 June or 6 May. Where nothing in a contract shows which it writes, somebody who knows it says so once, and it is
-- kept with each of its files: before its project exists and after. So is the day of what looks like a date and isn't read
-- ("31/04/2027"), by how the contract writes it.
alter table source_document add column day_order text check (day_order in ('day_first', 'month_first')), add column days_said jsonb not null default '{}' check (jsonb_typeof(days_said) = 'object');
grant update (day_order, days_said) on source_document to almodeer_app;

create table new_project_file (
  -- The document's own id once its project exists, so a second press finds the project that the first one made.
  id uuid primary key,
  org_id uuid not null,
  person uuid not null,
  kind document_kind not null check (kind in ('contract', 'annex')),
  title text not null check (length(title) between 1 and 200),
  file_name text not null check (length(file_name) between 1 and 255),
  file_size bigint not null check (file_size > 0),
  file_key text not null check (length(file_key) between 1 and 300),
  sha256 char(64) not null,
  -- What it says, read once: as document_text and passage will hold it.
  language locale not null,
  page_count integer not null check (page_count > 0),
  text text not null,
  page_starts integer[] not null,
  passages jsonb not null check (jsonb_typeof(passages) = 'array'),
  day_order text check (day_order in ('day_first', 'month_first')),
  days_said jsonb not null default '{}' check (jsonb_typeof(days_said) = 'object'),
  created_at timestamptz not null default now(),
  opened_at timestamptz not null default now(),
  foreign key (org_id, person) references membership(org_id, user_id) on delete cascade,
  unique (org_id, person, sha256)
);
create unique index new_project_file_contract_idx on new_project_file(org_id, person) where kind = 'contract';
create index new_project_file_opened_idx on new_project_file(opened_at);

alter table new_project_file enable row level security;
create policy new_project_file_own on new_project_file for all
  using (org_id = app.org_id() and person = app.user_id())
  with check (org_id = app.org_id() and person = app.user_id() and app.can_create_project() and starts_with(file_key, app.org_id()::text || '/'));
grant select, insert, delete, update (day_order, days_said) on new_project_file to almodeer_app;

insert into file_key_column (table_name, column_name, json_key, is_array) values ('new_project_file', 'file_key', null, false);

-- One change to a person's files at a time, so that a file that arrives while their project is being made is refused, and doesn't
-- stay behind without its contract. A contract and nine annexes are the most a project starts with.
create function app.new_project_file_joins() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.org_id::text || new.person::text || ':new-project', 0));
  if new.kind = 'annex' and not exists (select 1 from public.new_project_file f where f.org_id = new.org_id and f.person = new.person and f.kind = 'contract')
     or (select count(*) from public.new_project_file f where f.org_id = new.org_id and f.person = new.person) >= 10 then
    raise exception 'filesChanged' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger new_project_file_joins before insert on new_project_file for each row execute function app.new_project_file_joins();

-- However it goes, its stored file is let go. The sweep takes out of storage what nothing holds then, so a file that went into its
-- project stays.
create function app.let_new_project_file_go() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  insert into public.conversation_file_removed (file_key) values (old.file_key) on conflict (file_key) do update set removed_at = now();
  return null;
end $$;
create trigger new_project_file_gone after delete on new_project_file for each row execute function app.let_new_project_file_go();

create function app.new_project_file_over(p_opened timestamptz) returns boolean
language sql stable set search_path = pg_catalog, pg_temp as $$ select p_opened <= now() - interval '14 days' $$;

-- Their person opens them, which starts the 14 days anew. What is past its days is gone at that moment, whether or not the sweep has been.
create function app.open_new_project_files() returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.new_project_file f where f.org_id = app.org_id() and f.person = app.user_id() and app.new_project_file_over(f.opened_at);
  update public.new_project_file f set opened_at = now() where f.org_id = app.org_id() and f.person = app.user_id();
end $$;

-- Whoever may no longer start a project keeps none of its files: a change of role, of the list of those who may, or of the
-- organisation's rule.
create function app.drop_new_project_files() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_table_name = 'membership' then
    delete from public.new_project_file f where f.org_id = new.org_id and f.person = new.user_id and not app.may_start_projects(f.org_id, f.person);
  else
    delete from public.new_project_file f where f.org_id = new.id and not app.may_start_projects(f.org_id, f.person);
  end if;
  return null;
end $$;
create trigger membership_new_project_files after update of role, may_create_projects on membership for each row execute function app.drop_new_project_files();
create trigger organisation_new_project_files after update of project_creation on organisation for each row
  when (old.project_creation is distinct from new.project_creation) execute function app.drop_new_project_files();

-- Holds the files a project is about to be made with, so that a second press, or one in another window, waits for the first. Those
-- pressed with have to be the ones that are kept now, no more and no fewer: otherwise somebody would start with files they didn't
-- see, or lose one. Returns the project that was already made with them, if one was, and null otherwise.
create function app.hold_new_project_files(p_files uuid[]) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_files uuid[] := array(select distinct x from unnest(p_files) x order by x);
  v_kept uuid[];
  v_project uuid;
begin
  if app.user_id() is null or not app.can_create_project() then raise exception 'notAllowed' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(app.org_id()::text || app.user_id()::text || ':new-project', 0));
  perform 1 from public.new_project_file f where f.org_id = app.org_id() and f.person = app.user_id() order by f.id for update;
  select coalesce(array_agg(f.id order by f.id), '{}') into v_kept from public.new_project_file f where f.org_id = app.org_id() and f.person = app.user_id();
  if v_kept = v_files then return null; end if;
  select d.project_id into v_project from public.source_document d join public.project p on p.id = d.project_id
  where d.org_id = app.org_id() and d.id = any(v_files) and d.uploaded_by = app.user_id() and p.created_by = app.user_id() limit 1;
  if v_project is null then raise exception 'filesChanged' using errcode = '22023'; end if;
  return v_project;
end $$;

-- Moves a person's files into the project they are making, in the change that makes it and in no other: with their text and their
-- passages, so nothing is read again. Whoever starts a project for another manager gives it its contract too. The contract is the
-- oldest, as documents are listed. Returns how many there are.
create function app.move_new_project_files(p_project uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_moved integer;
begin
  if not exists (select 1 from public.project p where p.id = p_project and p.org_id = app.org_id() and p.created_by = app.user_id() and p.created_at = now()) then
    raise exception 'files go into a project with its making' using errcode = '42501';
  end if;
  insert into public.source_document (id, org_id, project_id, kind, title, language, file_key, sha256, page_count, status, uploaded_by, file_name, file_size, day_order, days_said, parsed_at, created_at)
  select f.id, f.org_id, p_project, f.kind, f.title, f.language, f.file_key, f.sha256, f.page_count, 'parsed', f.person, f.file_name, f.file_size, f.day_order, f.days_said, now(),
         now() - interval '1 millisecond' * row_number() over (order by f.kind desc, f.created_at desc, f.id desc)
  from public.new_project_file f where f.org_id = app.org_id() and f.person = app.user_id();
  get diagnostics v_moved = row_count;
  insert into public.document_text (document_id, org_id, text, page_starts)
  select f.id, f.org_id, f.text, f.page_starts from public.new_project_file f where f.org_id = app.org_id() and f.person = app.user_id();
  insert into public.passage (id, org_id, document_id, ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset)
  select app.uuidv7(), f.org_id, f.id, x.ordinal, x."pageStart", x."pageEnd", x."clauseRef", x.heading, x.text, x.start, x."end"
  from public.new_project_file f
  cross join lateral jsonb_to_recordset(f.passages) as x(ordinal integer, "pageStart" integer, "pageEnd" integer, "clauseRef" text, heading text, text text, start integer, "end" integer)
  where f.org_id = app.org_id() and f.person = app.user_id();
  delete from public.new_project_file f where f.org_id = app.org_id() and f.person = app.user_id();
  return v_moved;
end $$;

-- As migration 0195 has it, and the files of a project that was never started go once their 14 days have passed.
create or replace function app.sweep_conversation(p_before timestamptz) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  v_keys text[];
begin
  if app.user_id() is not null then raise exception 'only the worker sweeps the conversation' using errcode = '42501'; end if;
  delete from public.announcement_read r using public.message m where m.id = r.message_id and not app.announcement_stands(m);
  delete from public.removed_line r where r.removed_at <= now() - interval '1 day';
  delete from public.plan_trash t where t.deleted_at <= now() - interval '1 day';
  delete from public.new_project_file f where app.new_project_file_over(f.opened_at);
  with unsent as (
    delete from public.message_file f using public.project pr
    where pr.id = f.project_id and pr.archived_at is null and f.message_id is null and f.uploaded_at < now() - interval '1 day'
    returning f.file_key, f.thumbnail_key),
  unwritten as (
    delete from public.task_attachment a using public.project pr
    where pr.id = a.project_id and pr.archived_at is null and a.comment_id is null and a.created_at < now() - interval '7 days'
    returning a.file_key),
  unmade as (delete from public.import_upload i where i.uploaded_at < now() - interval '7 days' returning i.file_key),
  unsaved as (delete from public.knowledge_upload u where u.created_at < now() - interval '7 days' returning u.file_key),
  gone as (
    select f.file_key as k from unsent f union select f.thumbnail_key from unsent f
    union select a.file_key from unwritten a union select i.file_key from unmade i union select u.file_key from unsaved u)
  insert into public.conversation_file_removed (file_key) select g.k from gone g where g.k is not null
  on conflict (file_key) do nothing;
  with taken as (delete from public.conversation_file_removed x where x.removed_at <= p_before returning x.file_key)
  select coalesce(array_agg(t.file_key), '{}') into v_keys from taken t;
  return query select k from unnest(v_keys) k where not exists (select 1 from app.file_keys_in_use(v_keys) u where u = k);
end $$;

revoke all on function app.may_start_projects(uuid, uuid), app.new_project_file_joins(), app.let_new_project_file_go(), app.new_project_file_over(timestamptz), app.open_new_project_files(),
  app.drop_new_project_files(), app.hold_new_project_files(uuid[]), app.move_new_project_files(uuid) from public;
grant execute on function app.open_new_project_files(), app.hold_new_project_files(uuid[]), app.move_new_project_files(uuid) to almodeer_app;
