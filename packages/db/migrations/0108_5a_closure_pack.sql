-- Phase 5a: the closure pack, handover and acceptance (docs/closure-and-portfolio.md sections 4 and 10;
-- docs/architecture.md section 3.17; decisions E109 to E117).
--
-- A closure pack is an outgoing document of the new kind `closure_pack`, addressed to one party owed at
-- least one milestone. It follows the outgoing lifecycle exactly: draft, approved, sent, cancelled, an
-- outcome; approved only by the project manager; nothing exported, linked or marked sent unless the latest
-- approval's fingerprint matches. What it adds:
-- - `closure_pack`: the document's party, its number for that party, the day an answer is asked by, where
--   its letter came from, the pack it was prepared from, and how its answer came (in the app by the party,
--   or recorded from paper by the project manager). One live pack per party, by a partial unique index.
-- - `closure_pack_item`: each archive item the pack holds, with its identity (the SHA-256 of a stored file,
--   or the fingerprint of an approved plan version's or sent document's content), whether the party had it
--   before, and whether it is flagged. The pack's content lists every identity, so the approval's
--   fingerprint covers the files; the approval is refused when an item's identity no longer matches, or a
--   flagged item is not included on purpose; and export, the link, the package and "Mark as sent" refuse
--   while an item is gone or changed (app.pack_items_hold).
-- - `closure_pack_link`: the pack link, as a report's live link: a token's hash, the approval it serves,
--   expiry, revocation and counts of openings and downloads. Archiving does not stop it; reopening or
--   cancelling the pack does, and no new link is made on an archived project.
-- - `closure_pack_export`: the package, a ZIP the worker builds, as the archive export, bound to the approval
--   it was asked for: built and served only while that approval is the pack's latest and its content's and
--   every item holds; a reopen, a cancel or a new approval marks it stale.
--
-- The new enum value is compared as text throughout this migration: a value added to an enum cannot be used
-- in the transaction that adds it (as migration 0104 did for `word_request`).

alter type outgoing_kind add value 'closure_pack';

-- ---------------------------------------------------------------------------------------------
-- The outgoing document admits the new kind: in English, Arabic or both side by side, as reports; addressed
-- to a party; its outcome signed (accepted or signed) or declined (returned).

do $$
declare
  v_name text;
begin
  -- The outcome check of migration 0013 has no name of its own: it is found by what it says.
  select c.conname into v_name from pg_constraint c
  where c.conrelid = 'public.outgoing'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%''paid''%';
  if v_name is null then raise exception 'the outcome check of outgoing was not found'; end if;
  execute format('alter table public.outgoing drop constraint %I', v_name);
end $$;

alter table outgoing
  drop constraint outgoing_kind_4b,
  add constraint outgoing_kind_5a check (kind::text in ('payment_request', 'change_request', 'report', 'word_request', 'closure_pack')),
  drop constraint outgoing_language_3c,
  add constraint outgoing_language_5a check (language <> 'both' or kind::text in ('report', 'closure_pack')),
  add constraint outgoing_outcome_5a check (outcome is null
    or (kind::text = 'payment_request' and outcome = 'paid')
    or (kind::text = 'change_request' and outcome in ('signed', 'declined', 'withdrawn'))
    or (kind::text = 'closure_pack' and outcome in ('signed', 'declined'))),
  add constraint outgoing_closure_pack check (kind::text <> 'closure_pack' or to_party_id is not null);

-- ---------------------------------------------------------------------------------------------
-- Tables.

create table closure_pack (
  outgoing_id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  party_id uuid not null,
  -- Pack 1, 2... for each party.
  number integer not null check (number > 0),
  -- The day an answer is asked by: 10 working days after it is prepared, on the project's calendar, by default.
  answer_by date not null,
  -- Where its letter came from: Deputy's draft as checked, code's own words, or a manager's edit.
  letter_from text not null default 'code' check (letter_from in ('deputy', 'code', 'manager')),
  -- The pack it was prepared from, after that one was returned.
  prepared_from uuid,
  -- How its answer came: the party's own tap in the app, or the project manager recording paper.
  answer_via text check (answer_via in ('app', 'paper')),
  answer_reason text check (answer_reason is null or length(btrim(answer_reason)) between 1 and 1000),
  -- Cancelled or answered: no longer the party's live pack.
  settled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, outgoing_id) references outgoing(project_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id),
  unique (org_id, outgoing_id),
  unique (project_id, outgoing_id),
  unique (project_id, party_id, number),
  foreign key (project_id, prepared_from) references closure_pack(project_id, outgoing_id)
);
-- One live pack per party: a draft, an approved pack, or a sent one with no answer.
create unique index closure_pack_live_idx on closure_pack(project_id, party_id) where not settled;

-- Each item a pack holds: one version of one record of the archive's index, as it was when picked.
create table closure_pack_item (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  pack_id uuid not null,
  place integer not null check (place >= 0),
  item_type text not null check (item_type in ('source', 'file', 'plan', 'outgoing', 'task_file')),
  item_id uuid not null,
  -- The SHA-256 of the stored file, or the fingerprint of the approved content of a plan version or a sent document.
  identity char(64) not null check (identity ~ '^[0-9a-f]{64}$'),
  title text not null check (length(btrim(title)) between 1 and 300),
  description text check (description is null or length(btrim(description)) between 1 and 500),
  kind text not null check (kind ~ '^[a-z_]{1,40}$'),
  -- An outgoing document's number among its kind.
  label text check (label is null or label ~ '^[0-9]{1,6}$'),
  version_number integer check (version_number is null or version_number > 0),
  version_count integer check (version_count is null or version_count > 0),
  lifecycle text not null check (lifecycle in ('received', 'draft', 'approved', 'sent', 'signed', 'replaced')),
  dated_on date not null,
  -- Whether the party had it already: shared with it, or sent to it. An item it did not have is flagged.
  shared_before boolean not null,
  flagged boolean not null,
  file_name text check (file_name is null or length(file_name) between 1 and 300),
  content_type text check (content_type is null or length(content_type) between 1 and 120),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, pack_id) references closure_pack(project_id, outgoing_id) on delete cascade,
  unique (org_id, id),
  unique (pack_id, item_type, item_id),
  check (flagged = not shared_before)
);
create index closure_pack_item_pack_idx on closure_pack_item(pack_id, place);

-- The pack link: as report_link (migration 0027), with downloads counted as well as openings.
create table closure_pack_link (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  pack_id uuid not null,
  token_hash char(64) not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  approval_hash char(64) not null check (approval_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_by uuid references app_user(id),
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  open_count integer not null default 0 check (open_count >= 0),
  first_opened_at timestamptz,
  last_opened_at timestamptz,
  download_count integer not null default 0 check (download_count >= 0),
  last_downloaded_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, pack_id) references closure_pack(project_id, outgoing_id) on delete cascade,
  unique (org_id, id),
  check (expires_at between created_at + interval '1 day' and created_at + interval '90 days'),
  check ((revoked_at is null) = (revoked_by is null)),
  check ((open_count = 0) = (first_opened_at is null) and (first_opened_at is null) = (last_opened_at is null)),
  check ((download_count = 0) = (last_downloaded_at is null))
);
create index closure_pack_link_pack_idx on closure_pack_link(pack_id, created_at desc);

-- The package: a ZIP the worker builds, kept seven days.
create table closure_pack_export (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  pack_id uuid not null,
  requested_by uuid not null references app_user(id),
  language archive_export_language not null,
  -- The fingerprint of the approval it was asked for: it is built and served only while that approval is the
  -- pack's latest and its content's.
  approval_hash char(64) not null check (approval_hash ~ '^[0-9a-f]{64}$'),
  -- When a reopen, a cancel or a new approval ended that approval: a package queued or ready then is never
  -- built or offered again.
  stale_at timestamptz,
  state archive_export_state not null default 'queued',
  file_key text,
  sha256 char(64) check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes bigint check (size_bytes is null or size_bytes > 0),
  item_count integer check (item_count is null or item_count >= 0),
  error text check (error is null or length(error) between 1 and 120),
  created_at timestamptz not null default now(),
  made_at timestamptz,
  expires_at timestamptz,
  check ((state = 'ready') = (file_key is not null and made_at is not null and expires_at is not null)),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, pack_id) references closure_pack(project_id, outgoing_id) on delete cascade,
  unique (org_id, id)
);
create index closure_pack_export_pack_idx on closure_pack_export(pack_id, created_at);

-- The pack link outlives archiving, and the package can be asked for on an archived project.
insert into archive_guard_exemption (table_name, reason) values
  ('closure_pack_link', 'Archiving does not stop a pack link: the party may still be fetching what was handed over, each opening and download is counted, and the project manager may still stop it.'),
  ('closure_pack_export', 'The package of a closure pack, a manager may ask for it on an archived project as for the archive export.');

-- ---------------------------------------------------------------------------------------------
-- What a pack can hold.

-- Whether a party of the project is owed at least one milestone (a task of no duration owed to it, as the
-- archive check counts milestones), so there is something to hand over to it. For the pack's own functions
-- only, which check the caller first: it reads tasks as no one, so the app role never calls it.
create function app.pack_party_owed(p_project uuid, p_party uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.plan_task t where t.project_id = p_project and t.owed_to_party_id = p_party and t.duration = 0)
$$;

-- One record of the archive's index as a pack would hold it, read from the records themselves, not as any
-- caller reads them: for the pack's own functions and checks only, never granted. `offered` follows
-- section 4.2: sources and files with a stored file, approved and replaced plan versions but never the
-- stakeholder register's, sent documents but never another pack, and task files only once kept in the
-- archive. `shared_before`: a file shared with the party, or a document sent to it; plan versions are
-- shared with no party. `current`: the latest version of its chain.
create function app.pack_item_facts(p_project uuid, p_party uuid, p_type text, p_id uuid)
returns table (identity text, title text, description text, kind text, label text, version_number integer, version_count integer,
  lifecycle text, dated_on date, shared_before boolean, offered boolean, current boolean, file_name text, content_type text, file_key text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if p_type in ('source', 'file', 'task_file') then
    return query
    with recursive chain_back as (
      select d.id, d.supersedes_id, 1 as depth from public.source_document d where d.id = p_id
      union all
      select s.id, s.supersedes_id, b.depth + 1 from public.source_document s join chain_back b on s.id = b.supersedes_id),
    chain_forward as (
      select d.id, 0 as depth from public.source_document d where d.id = p_id
      union all
      select s.id, f.depth + 1 from public.source_document s join chain_forward f on s.supersedes_id = f.id)
    select d.sha256::text, d.title, d.description, case when d.purpose = 'archive' then d.file_kind::text else d.kind::text end, null::text,
      (select max(depth) from chain_back)::integer, ((select max(depth) from chain_back) + (select max(depth) from chain_forward))::integer,
      coalesce(d.lifecycle::text, 'received'), coalesce(d.lifecycle_on, d.dated_on, d.added_on, d.created_at::date),
      p_party = any (d.shared_with_parties),
      d.kind <> 'answer' and d.sha256 is not null and d.file_key is not null and d.status <> 'refused'
        and ((p_type = 'task_file') = (d.from_attachment_id is not null))
        and ((p_type = 'source') = (d.purpose = 'source')),
      not exists (select 1 from public.source_document n where n.supersedes_id = d.id),
      d.file_name, d.content_type, d.file_key
    from public.source_document d where d.id = p_id and d.project_id = p_project;
  elsif p_type = 'plan' then
    return query
    select encode(sha256(convert_to(v.content::text, 'UTF8')), 'hex'), pd.kind::text, null::text, pd.kind::text, null::text,
      v.number, (select count(*)::integer from public.plan_version w where w.document_id = v.document_id),
      case v.status when 'approved' then 'approved' when 'superseded' then 'replaced' else 'draft' end,
      coalesce(case when v.status = 'superseded' then v.replaced_on end, v.approved_on, v.approved_at::date, v.created_at::date),
      false,
      v.status in ('approved', 'superseded') and pd.kind::text <> 'stakeholders',
      v.status = 'approved',
      null::text, null::text, null::text
    from public.plan_version v join public.plan_document pd on pd.id = v.document_id
    where v.id = p_id and v.project_id = p_project;
  elsif p_type = 'outgoing' then
    return query
    select (select a.content_hash::text from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1),
      o.title, null::text, o.kind::text, o.sequence::text, null::integer, null::integer,
      case when o.outcome = 'signed' then 'signed' when o.status = 'sent' then 'sent' else o.status::text end,
      coalesce(case when o.outcome = 'signed' then o.outcome_on end, o.sent_on, o.approved_at::date, o.created_at::date),
      o.to_party_id is not distinct from p_party and o.status = 'sent',
      o.status = 'sent' and o.kind::text <> 'closure_pack'
        and (select a.content_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1) = o.content_hash,
      true,
      null::text, null::text, null::text
    from public.outgoing o where o.id = p_id and o.project_id = p_project;
  end if;
end $$;

-- Whether an item of the archive's index may go in a pack to a party, as `app.set_pack_items` checks it: the
-- server offers only these, so "What goes in" never offers what picking would refuse (a source with no stored
-- file, a document whose latest approval no longer matches). The managers' alone; false for anyone else.
create function app.pack_offerable(p_project uuid, p_party uuid, p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.manages_project(p_project) and coalesce((select f.offered from app.pack_item_facts(p_project, p_party, p_type, p_id) f), false)
$$;

-- The first item of a pack that is gone or no longer what was picked, named as the pack names it (an image or
-- a scan by its description), or null while every item holds. Export, the link, the package and "Mark as
-- sent" refuse while one does not hold.
create function app.pack_changed_item(p_pack uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(i.description, i.title)
  from public.closure_pack_item i join public.closure_pack c on c.outgoing_id = i.pack_id
  left join lateral app.pack_item_facts(i.project_id, c.party_id, i.item_type, i.item_id) f on true
  where i.pack_id = p_pack and (f.identity is null or f.identity is distinct from i.identity::text or not f.offered)
  order by i.place, i.id limit 1
$$;

-- Whoever reads a pack: its managers, and the readers app.shared_outgoing gives a sent pack to.
create function app.reads_pack(p_pack uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.closure_pack c
    where c.outgoing_id = p_pack and c.org_id = app.org_id()
      and (app.manages_project(c.project_id) or exists (select 1 from app.shared_outgoing(c.project_id) s where s.id = p_pack)))
$$;

-- The named item for a reader of the pack, as the server shows it in the error when one changed; nothing for anyone else.
create function app.pack_items_hold(p_pack uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.reads_pack(p_pack) then return null; end if;
  return app.pack_changed_item(p_pack);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Preparing and picking.

-- A manager prepares a pack for a party owed a milestone: number 1, 2... for that party, the answer asked 10
-- working days after the project's day, and content to be composed by the server. Preparing another while
-- one is live is refused, naming it. `p_from` names the returned pack this one is prepared from.
create function app.prepare_closure_pack(p_project uuid, p_party uuid, p_title text, p_language document_language, p_from uuid)
returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_number integer;
  v_live record;
  v_day date := app.project_day(p_project);
begin
  if not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.manages_project(p_project) then raise exception 'only the managers prepare a closure pack' using errcode = '42501'; end if;
  if not exists (select 1 from public.party pa where pa.id = p_party and pa.project_id = p_project) then raise exception 'unknownParty' using errcode = '22023'; end if;
  if not app.pack_party_owed(p_project, p_party) then raise exception 'notOwed' using errcode = '22023'; end if;
  if p_from is not null and not exists (
    select 1 from public.closure_pack c join public.outgoing o on o.id = c.outgoing_id
    where c.outgoing_id = p_from and c.project_id = p_project and c.party_id = p_party and o.outcome = 'declined') then
    raise exception 'notReturned' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('closure_pack:' || p_project::text || p_party::text, 0));
  select c.number, o.status::text as status into v_live
  from public.closure_pack c join public.outgoing o on o.id = c.outgoing_id
  where c.project_id = p_project and c.party_id = p_party and not c.settled;
  if v_live.number is not null then raise exception 'packLive' using errcode = '22023', detail = v_live.number::text; end if;
  select coalesce(max(c.number), 0) + 1 into v_number from public.closure_pack c where c.project_id = p_project and c.party_id = p_party;
  insert into public.outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, created_by)
  values (v_id, app.org_id(), p_project, 'closure_pack', 1, p_title, p_language, p_party, '{"kind": "closure_pack"}'::jsonb, repeat('0', 64), app.user_id());
  insert into public.closure_pack (outgoing_id, org_id, project_id, party_id, number, answer_by, prepared_from)
  values (v_id, app.org_id(), p_project, p_party, v_number, coalesce(app.add_working_days(p_project, v_day, 10), v_day + 14), p_from);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p_project, app.user_id(), 'closure_pack.prepare', 'outgoing', v_id, jsonb_build_object('number', v_number));
  return v_id;
end $$;

-- A manager sets what a draft pack holds, in order: [{type, id}]. Each must be an item a pack may hold
-- (section 4.2); what each holds is read from the record itself, never from the caller. Returns the pack's
-- new version.
create function app.set_pack_items(p_pack uuid, p_version integer, p_items jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.closure_pack;
  o public.outgoing;
  x jsonb;
  f record;
  v_place integer := 0;
  v_version integer;
begin
  select * into c from public.closure_pack where outgoing_id = p_pack and org_id = app.org_id();
  if c.outgoing_id is null or not app.manages_project(c.project_id) then raise exception 'pack not found' using errcode = 'P0002'; end if;
  select * into o from public.outgoing where id = p_pack for update;
  if o.status <> 'draft' then raise exception 'notDraft' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 500 then raise exception 'unknownItem' using errcode = '22023'; end if;
  delete from public.closure_pack_item where pack_id = p_pack;
  for x in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(x) <> 'object' or coalesce(x->>'type', '') not in ('source', 'file', 'plan', 'outgoing', 'task_file')
       or coalesce(x->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'unknownItem' using errcode = '22023';
    end if;
    select * into f from app.pack_item_facts(c.project_id, c.party_id, x->>'type', (x->>'id')::uuid);
    if f.identity is null or not f.offered then raise exception 'unknownItem' using errcode = '22023'; end if;
    insert into public.closure_pack_item (id, org_id, project_id, pack_id, place, item_type, item_id, identity, title, description, kind, label,
      version_number, version_count, lifecycle, dated_on, shared_before, flagged, file_name, content_type)
    values (app.uuidv7(), c.org_id, c.project_id, p_pack, v_place, x->>'type', (x->>'id')::uuid, f.identity, coalesce(nullif(btrim(f.title), ''), f.kind),
      f.description, f.kind, f.label, f.version_number, f.version_count, f.lifecycle, f.dated_on, f.shared_before, not f.shared_before, f.file_name, f.content_type)
    on conflict (pack_id, item_type, item_id) do nothing;
    v_place := v_place + 1;
  end loop;
  update public.outgoing set updated_at = now(), version = version + 1 where id = p_pack returning version into v_version;
  return v_version;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Triggers.

-- What a pack holds changes only while it is a draft, for every role.
create function app.freeze_pack_items() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_pack uuid := case when tg_op = 'DELETE' then old.pack_id else new.pack_id end;
begin
  if tg_op = 'UPDATE' then raise exception 'a pack''s item is replaced, not changed' using errcode = '42501'; end if;
  if exists (select 1 from public.outgoing o where o.id = v_pack and o.status <> 'draft') then
    -- Removing a whole project takes its packs with it: the cascade runs once the outgoing row is gone.
    raise exception 'only a draft pack''s items change' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger closure_pack_item_freeze before insert or update or delete on closure_pack_item for each row execute function app.freeze_pack_items();

-- A pack's own row: its answer-by day and where its letter came from change only while it is a draft; its
-- answer is recorded once, by its functions; it is settled once cancelled or answered.
create function app.freeze_pack() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_status text := (select o.status::text from public.outgoing o where o.id = old.outgoing_id);
begin
  if (new.outgoing_id, new.org_id, new.project_id, new.party_id, new.number, new.prepared_from, new.created_at)
     is distinct from (old.outgoing_id, old.org_id, old.project_id, old.party_id, old.number, old.prepared_from, old.created_at) then
    raise exception 'a pack keeps its party and number' using errcode = '42501';
  end if;
  if v_status is distinct from 'draft' and (new.answer_by, new.letter_from) is distinct from (old.answer_by, old.letter_from) then
    raise exception 'only a draft pack changes' using errcode = '42501';
  end if;
  if old.answer_via is not null and (new.answer_via, new.answer_reason) is distinct from (old.answer_via, old.answer_reason) then
    raise exception 'the answer is recorded once' using errcode = '42501';
  end if;
  if old.settled and not new.settled then raise exception 'a settled pack stays settled' using errcode = '42501'; end if;
  return new;
end $$;
create trigger closure_pack_freeze before update on closure_pack for each row execute function app.freeze_pack();
create trigger closure_pack_version before update on closure_pack for each row execute function app.bump_version();

-- A pack cancelled or answered is no longer the party's live pack.
create function app.settle_pack() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.status = 'cancelled' or new.outcome is not null then
    update public.closure_pack set settled = true, updated_at = now() where outgoing_id = new.id and not settled;
  end if;
  return new;
end $$;
create trigger outgoing_settle_pack after update of status, outcome on outgoing
  for each row when (new.kind::text = 'closure_pack') execute function app.settle_pack();

-- A pack document has its pack row by the end of the transaction that made it.
create function app.check_pack_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not exists (select 1 from public.closure_pack c where c.outgoing_id = new.id) then
    raise exception 'a closure pack is made with its pack row' using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger outgoing_pack_row after insert on outgoing deferrable initially deferred
  for each row when (new.kind::text = 'closure_pack') execute function app.check_pack_row();

-- Approving a pack (app.approve_outgoing makes the approval, so this runs whoever the function runs as): its
-- content says it is a pack for its party, still owed a milestone; it lists exactly the items the pack holds,
-- each with its identity; every item is still one a pack may hold and still what was picked, read from the
-- record itself; and every flagged item is included on purpose. The approval's fingerprint then covers each
-- item's identity (E111). Register entries are checked by app.check_outgoing_entries, as for any document.
create function app.check_pack_approval() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.closure_pack;
  i record;
  f record;
  v_included text[] := app.included_on_purpose(new.content);
  v_listed jsonb;
  v_rows jsonb;
begin
  select * into c from public.closure_pack where outgoing_id = new.id;
  if c.outgoing_id is null or new.content->>'kind' is distinct from 'closure_pack' or new.to_party_id is distinct from c.party_id then
    raise exception 'a closure pack is approved with its pack row, and says it is a pack' using errcode = '23514';
  end if;
  if not app.pack_party_owed(new.project_id, c.party_id) then raise exception 'notOwed' using errcode = '22023'; end if;
  if new.content->'items' is not null and jsonb_typeof(new.content->'items') <> 'array' then raise exception 'unknownItem' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('type', x->>'type', 'id', x->>'id', 'identity', x->>'identity') order by x->>'type', x->>'id'), '[]')
  into v_listed from jsonb_array_elements(coalesce(new.content->'items', '[]')) x;
  select coalesce(jsonb_agg(jsonb_build_object('type', r.item_type, 'id', r.item_id::text, 'identity', r.identity::text) order by r.item_type, r.item_id::text), '[]')
  into v_rows from public.closure_pack_item r where r.pack_id = new.id;
  if v_listed is distinct from v_rows then raise exception 'itemsChanged' using errcode = '22023'; end if;
  for i in select * from public.closure_pack_item r where r.pack_id = new.id order by r.place loop
    select * into f from app.pack_item_facts(new.project_id, c.party_id, i.item_type, i.item_id);
    if f.identity is null or not f.offered or f.identity is distinct from i.identity::text or f.shared_before is distinct from i.shared_before then
      raise exception 'itemChanged' using errcode = '22023', detail = coalesce(i.description, i.title);
    end if;
    if i.flagged and i.item_id::text <> all (v_included) then raise exception 'flaggedNotIncluded' using errcode = '22023'; end if;
  end loop;
  return new;
end $$;
create trigger outgoing_pack_approval before update of status on outgoing
  for each row when (old.status = 'draft' and new.status = 'approved' and new.kind::text = 'closure_pack') execute function app.check_pack_approval();

-- ---------------------------------------------------------------------------------------------
-- Sending, and who reads a sent pack.

-- The items of a pack the team or observers do not read on their own (section 4.7), for its managers: a file
-- not shared with the role; a plan version the role does not read (observers read no plan, the team none of the
-- stakeholder, risk and communication plans, as `app.reads_plan_version` keeps them); a sent document not shared
-- with the role. Payment requests and change requests are refused for what they are, not counted here again.
-- Ticking the role is refused while the pack holds one, and the sheet names each.
create function app.pack_items_unread(p_pack uuid) returns table (role project_role, item_id uuid, title text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select r.role, i.item_id, coalesce(i.description, i.title)
  from public.closure_pack_item i
  join public.closure_pack c on c.outgoing_id = i.pack_id
  cross join (values ('team'::project_role), ('observer'::project_role)) as r(role)
  where i.pack_id = p_pack and c.org_id = app.org_id() and app.manages_project(c.project_id)
    and not (i.item_type = 'outgoing' and i.kind in ('payment_request', 'change_request'))
    and not coalesce(case i.item_type
      when 'plan' then (select r.role = 'team' and d.kind::text not in ('stakeholders', 'risks', 'communication')
                        from public.plan_version v join public.plan_document d on d.id = v.document_id where v.id = i.item_id)
      when 'outgoing' then (select r.role = any (o.shared_with_roles) from public.outgoing o where o.id = i.item_id)
      else (select r.role = any (d.shared_with_roles) from public.source_document d where d.id = i.item_id)
    end, false)
  order by r.role, i.place, i.id
$$;

-- Who besides the party may be ticked to read a pack in the app (section 4.7): the team is refused while it
-- holds payments, change requests or register entries not marked safe to share outside; observers while it
-- holds payments or change requests; both while it holds an item they do not read on their own
-- (`app.pack_items_unread`); the sponsor reads everything a pack can hold. Lines a manager removed are not
-- held. Reports keep the rules of migration 0039, renamed.
alter function app.share_refusals(uuid) rename to share_refusals_report;
revoke execute on function app.share_refusals_report(uuid) from almodeer_app;

create function app.share_refusals(p_report uuid) returns table (role project_role, reason text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with o as (select x.* from public.outgoing x where x.id = p_report),
  removed as (
    select r->>'id' as id from o, jsonb_array_elements(case when jsonb_typeof(o.content->'removed') = 'array' then o.content->'removed' else '[]' end) r),
  pack as (
    select
      exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o.content->'payments') = 'array' then o.content->'payments' else '[]' end) l
              where l->>'id' not in (select id from removed))
        or exists (select 1 from public.closure_pack_item i where i.pack_id = o.id and i.item_type = 'outgoing' and i.kind = 'payment_request') as payments,
      exists (select 1 from public.closure_pack_item i where i.pack_id = o.id and i.item_type = 'outgoing' and i.kind = 'change_request')
        or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o.content->'open') = 'array' then o.content->'open' else '[]' end) l
                   where l->>'type' = 'change' and l->>'id' not in (select id from removed))
        as changes,
      exists (select 1 from public.register_entry e
              where e.project_id = o.project_id and e.sharing = 'internal' and e.id::text not in (select id from removed)
                and e.id::text in (select jsonb_array_elements_text(case when jsonb_typeof(o.content->'entries') = 'array' then o.content->'entries' else '[]' end)))
        as internal
    from o where o.kind::text = 'closure_pack'),
  unread as (select distinct u.role from o, app.pack_items_unread(o.id) u where o.kind::text = 'closure_pack'),
  refused as (
    select 'team'::project_role as role, 'payments' as reason from pack where pack.payments
    union all select 'team', 'changes' from pack where pack.changes
    union all select 'team', 'internal_entries' from pack where pack.internal
    union all select 'observer', 'payments' from pack where pack.payments
    union all select 'observer', 'changes' from pack where pack.changes
    union all select u.role, 'items' from unread u)
  select f.role, f.reason from refused f
  union
  select s.role, s.reason from o, app.share_refusals_report(p_report) s where o.kind::text <> 'closure_pack'
  order by 1, 2
$$;

-- The project manager sent it from their own mail (migration 0027). A pack also needs who it went to, each
-- of the party it is addressed to, refuses the ticks app.share_refusals refuses, and refuses while one of
-- its items is gone or changed.
create or replace function app.mark_outgoing_sent(p_id uuid, p_version integer, p_sent_on date, p_shared_roles project_role[],
  p_invoice_received_on date, p_due_on date, p_recipients jsonb default null) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
  v_refused text;
  v_changed text;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager marks a document sent' using errcode = '42501';
  end if;
  if o.status <> 'approved' then raise exception 'notApproved' using errcode = '22023'; end if;
  select a.content_hash into v_hash from public.outgoing_approval a
  where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if v_hash is distinct from o.content_hash::text then raise exception 'approvalStale' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_sent_on is null then raise exception 'the date it was sent is required' using errcode = '23502'; end if;
  if p_recipients is not null and not app.valid_recipients(p_recipients) then raise exception 'badRecipients' using errcode = '22023'; end if;
  if o.kind::text in ('report', 'closure_pack') then
    if p_recipients is null then raise exception 'recipientsRequired' using errcode = '22023'; end if;
    select string_agg(s.role || ':' || s.reason, ', ' order by s.role, s.reason) into v_refused
    from app.share_refusals(o.id) s where s.role = any (coalesce(p_shared_roles, '{}'));
    if v_refused is not null then raise exception 'shareRefused' using errcode = '22023', detail = v_refused; end if;
  end if;
  if o.kind::text = 'closure_pack' then
    if exists (select 1 from jsonb_array_elements(p_recipients) r where r->>'partyId' is distinct from o.to_party_id::text) then
      raise exception 'badRecipients' using errcode = '22023';
    end if;
    v_changed := app.pack_changed_item(o.id);
    if v_changed is not null then raise exception 'itemChanged' using errcode = '22023', detail = v_changed; end if;
  end if;
  if o.kind::text = 'payment_request' and p_invoice_received_on is not null then
    perform app.check_due_on(o.content, p_invoice_received_on, p_due_on);
  end if;
  update public.outgoing
  set status = 'sent', sent_by = app.user_id(), sent_at = now(), sent_on = p_sent_on,
      shared_with_roles = coalesce(p_shared_roles, '{}'), invoice_received_on = p_invoice_received_on, due_on = p_due_on,
      recipients = p_recipients, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  if o.rule_id is not null then
    delete from public.due_mark m where m.rule_id = o.rule_id and m.occurs_on = o.occurs_on and m.status <> 'done';
    insert into public.due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by)
    values (app.uuidv7(), o.org_id, o.project_id, o.rule_id, o.occurs_on, 'done', app.user_id())
    on conflict (rule_id, occurs_on) do nothing;
  end if;
  return v_version;
end $$;

-- The items of a pack, for whoever reads it: its managers, and the readers of the sent pack (section 4.7), each
-- with its state as `app.pack_item_access` would find it: `ready`, `changed` since it was picked, or `gone`
-- (its record or its stored file no longer there), so a reader's page says so before anyone downloads it.
create function app.pack_items(p_pack uuid)
returns table (id uuid, item_type text, item_id uuid, place integer, title text, description text, kind text, label text,
  version_number integer, version_count integer, lifecycle text, dated_on date, flagged boolean, file_name text, content_type text, identity text, state text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.reads_pack(p_pack) then return; end if;
  return query
  select i.id, i.item_type, i.item_id, i.place, i.title, i.description, i.kind, i.label, i.version_number, i.version_count, i.lifecycle, i.dated_on,
    i.flagged, i.file_name, i.content_type, i.identity::text,
    case when f.identity is null or (i.item_type <> 'plan' and i.item_type <> 'outgoing' and f.file_key is null) then 'gone'
         when f.identity is distinct from i.identity::text or not f.offered then 'changed' else 'ready' end
  from public.closure_pack_item i join public.closure_pack c on c.outgoing_id = i.pack_id
  left join lateral app.pack_item_facts(i.project_id, c.party_id, i.item_type, i.item_id) f on true
  where i.pack_id = p_pack order by i.place, i.id;
end $$;

-- One item of a pack, for a reader of the pack, to download through it: for a stored file its key, name and
-- type; for a plan version or a sent document, who approved the pack, as whom the server prints its frozen
-- copy. Reading an item through a pack changes nothing about the item's own sharing. Refused while the item
-- is gone (`itemGone`: its record or its stored file no longer there) or changed (`itemChanged`), each named,
-- so the reader is told which; nothing for anyone who does not read the pack, as `app.pack_items` gives them.
create function app.pack_item_access(p_pack uuid, p_item uuid)
returns table (item_type text, item_id uuid, title text, file_key text, file_name text, content_type text, approver uuid)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  i public.closure_pack_item;
  f record;
begin
  if not app.reads_pack(p_pack) then return; end if;
  select * into o from public.outgoing x where x.id = p_pack;
  if o.status not in ('approved', 'sent') or (select a.content_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1)
     is distinct from o.content_hash then
    raise exception 'notApproved' using errcode = '22023';
  end if;
  select * into i from public.closure_pack_item x where x.id = p_item and x.pack_id = p_pack;
  if i.id is null then raise exception 'item not found' using errcode = 'P0002'; end if;
  select * into f from app.pack_item_facts(i.project_id, o.to_party_id, i.item_type, i.item_id);
  if f.identity is null or (i.item_type not in ('plan', 'outgoing') and f.file_key is null) then
    raise exception 'itemGone' using errcode = '22023', detail = coalesce(i.description, i.title);
  end if;
  if f.identity is distinct from i.identity::text or not f.offered then
    raise exception 'itemChanged' using errcode = '22023', detail = coalesce(i.description, i.title);
  end if;
  return query select i.item_type, i.item_id, i.title, f.file_key, f.file_name, f.content_type, o.approved_by;
end $$;

-- How a sent pack was answered, for whoever reads it: in the app or on paper, who recorded it and the party's
-- reason for a return, so each reader's page says what the managers' says.
create function app.pack_answer(p_pack uuid) returns table (via text, by_name text, reason text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.answer_via, u.name, c.answer_reason
  from public.closure_pack c join public.outgoing o on o.id = c.outgoing_id left join public.app_user u on u.id = o.outcome_by
  where c.outgoing_id = p_pack and o.outcome is not null and app.reads_pack(p_pack)
$$;

-- ---------------------------------------------------------------------------------------------
-- The answer (section 4.8).

-- The party's own answer in the app: a representative of the party the pack is addressed to accepts the
-- handover or returns it with a reason, while the pack is sent with no answer and the project is not
-- archived. Recorded as the outcome, with them as who recorded it, on the project's day.
create function app.answer_closure_pack(p_pack uuid, p_accept boolean, p_reason text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_day date;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_version integer;
begin
  select * into o from public.outgoing where id = p_pack and org_id = app.org_id() and kind::text = 'closure_pack' for update;
  if o.id is null or not exists (select 1 from app.shared_outgoing(o.project_id) s where s.id = o.id) then
    raise exception 'pack not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.project_member pm where pm.project_id = o.project_id and pm.user_id = app.user_id() and pm.access_ended_at is null
                 and pm.role in ('client_rep', 'vendor_rep') and pm.party_id = o.to_party_id) then
    raise exception 'only the party it is addressed to answers it' using errcode = '42501';
  end if;
  if app.project_archived(o.project_id) then raise exception 'projectArchived' using errcode = '22023'; end if;
  if o.status <> 'sent' then raise exception 'notSent' using errcode = '22023'; end if;
  -- The party reads no version of the document: an answer already recorded is the conflict that matters.
  if o.outcome is not null then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if p_accept is null or (not p_accept and (v_reason is null or length(v_reason) > 1000)) or (p_accept and v_reason is not null) then
    raise exception 'reasonNeeded' using errcode = '22023';
  end if;
  v_day := greatest(app.project_day(o.project_id), o.sent_on);
  update public.outgoing set outcome = case when p_accept then 'signed'::outgoing_outcome else 'declined'::outgoing_outcome end,
    outcome_on = v_day, outcome_by = app.user_id(), updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  update public.closure_pack set answer_via = 'app', answer_reason = v_reason, updated_at = now() where outgoing_id = o.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.answer', 'outgoing', o.id, jsonb_build_object('accepted', p_accept));
  return v_version;
end $$;

-- The project manager records an answer that came on paper: signed on a day, or returned with the party's
-- reason. A manager never records the party's own tap.
create function app.record_pack_answer(p_pack uuid, p_version integer, p_signed boolean, p_on date, p_reason text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_version integer;
begin
  select * into o from public.outgoing where id = p_pack and org_id = app.org_id() and kind::text = 'closure_pack' for update;
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'pack not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then raise exception 'only the project manager records the answer' using errcode = '42501'; end if;
  if o.status <> 'sent' then raise exception 'notSent' using errcode = '22023'; end if;
  if o.outcome is not null then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_on is null or p_on < o.sent_on or p_on > app.project_day(o.project_id) then raise exception 'invalid' using errcode = '23514'; end if;
  if p_signed is null or (not p_signed and (v_reason is null or length(v_reason) > 1000)) or (p_signed and v_reason is not null) then
    raise exception 'reasonNeeded' using errcode = '22023';
  end if;
  update public.outgoing set outcome = case when p_signed then 'signed'::outgoing_outcome else 'declined'::outgoing_outcome end,
    outcome_on = p_on, outcome_by = app.user_id(), updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  update public.closure_pack set answer_via = 'paper', answer_reason = v_reason, updated_at = now() where outgoing_id = o.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.record_answer', 'outgoing', o.id, jsonb_build_object('signed', p_signed));
  return v_version;
end $$;

-- ---------------------------------------------------------------------------------------------
-- The pack link (section 4.6), made as a report's live link is. A link already made outlives archiving
-- (E112), so the party can still fetch what was handed over; a new one is not made on an archived project,
-- whose records no longer change (E122).

create function app.make_pack_link(p_pack uuid, p_token text, p_days integer default 30)
returns table (link_id uuid, expires_at timestamptz)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
  v_changed text;
  v_id uuid := app.uuidv7();
  v_expires timestamptz;
begin
  select * into o from public.outgoing x where x.id = p_pack and x.org_id = app.org_id() and x.kind::text = 'closure_pack';
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'pack not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then raise exception 'only the project manager makes a pack link' using errcode = '42501'; end if;
  if app.project_archived(o.project_id) then raise exception 'projectArchived' using errcode = '22023'; end if;
  if o.status not in ('approved', 'sent') then raise exception 'notApproved' using errcode = '22023'; end if;
  select a.content_hash into v_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if v_hash is distinct from o.content_hash::text then raise exception 'approvalStale' using errcode = '22023'; end if;
  v_changed := app.pack_changed_item(o.id);
  if v_changed is not null then raise exception 'itemChanged' using errcode = '22023', detail = v_changed; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'badToken' using errcode = '22023'; end if;
  if p_days is null or p_days not between 1 and 90 then raise exception 'linkDays' using errcode = '22023'; end if;
  v_expires := now() + make_interval(days => p_days);
  insert into public.closure_pack_link (id, org_id, project_id, pack_id, token_hash, approval_hash, expires_at, created_by, created_at)
  values (v_id, o.org_id, o.project_id, o.id, encode(sha256(convert_to(p_token, 'UTF8')), 'hex'), v_hash, v_expires, app.user_id(), now());
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.link', 'outgoing', o.id, jsonb_build_object('days', p_days));
  return query select v_id, v_expires;
end $$;

create function app.revoke_pack_link(p_link uuid) returns timestamptz
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.closure_pack_link;
begin
  select * into l from public.closure_pack_link x where x.id = p_link and x.org_id = app.org_id() for update;
  if l.id is null or not app.manages_project(l.project_id) then raise exception 'link not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(l.project_id) then raise exception 'only the project manager stops a pack link' using errcode = '42501'; end if;
  if l.revoked_at is null then
    update public.closure_pack_link set revoked_at = now(), revoked_by = app.user_id() where id = l.id;
    return now();
  end if;
  return l.revoked_at;
end $$;

-- The link that still serves a token: neither revoked nor expired, and the pack still the approval it was
-- made for, with every item still what was approved. Locked, as an opening or a download is counted on it.
create function app.live_pack_link(p_token text) returns public.closure_pack_link
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.closure_pack_link;
  o public.outgoing;
  v_hash text;
begin
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then return null; end if;
  select * into l from public.closure_pack_link x where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if l.id is null then return null; end if;
  select * into o from public.outgoing x where x.id = l.pack_id;
  select a.content_hash into v_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if l.revoked_at is not null or l.expires_at <= now() or o.status not in ('approved', 'sent')
     or v_hash is distinct from l.approval_hash::text or o.content_hash is distinct from l.approval_hash
     or app.pack_changed_item(o.id) is not null then
    l.id := null;
  end if;
  return l;
end $$;

-- The /p/[token] page, which needs no session: the frozen, approved pack a link serves, with the names it is
-- shown with, and its items. Each opening is counted, with ids only, never the reader's address. A known
-- link that no longer serves gives the organisation's name alone, for "Ask {organisation} for a new one";
-- an unknown token gives nothing. The project's time zone comes with it, so the page's days are the
-- project's, as its managers read them.
create function app.pack_by_link(p_token text)
returns table (available boolean, org_name text, project_name text, party_name text, title text, language document_language, content jsonb,
  items jsonb, approved_by_name text, approved_at timestamptz, sent_on date, expires_at timestamptz, time_zone text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.closure_pack_link;
  o public.outgoing;
  v_org uuid;
begin
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then return; end if;
  select x.org_id into v_org from public.closure_pack_link x where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if v_org is null then return; end if;
  l := app.live_pack_link(p_token);
  if l.id is null then
    return query select false, g.name, null::text, null::text, null::text, null::document_language, null::jsonb, null::jsonb, null::text,
      null::timestamptz, null::date, null::timestamptz, null::text
    from public.organisation g where g.id = v_org;
    return;
  end if;
  select * into o from public.outgoing x where x.id = l.pack_id;
  update public.closure_pack_link x
  set open_count = x.open_count + 1, first_opened_at = coalesce(x.first_opened_at, now()), last_opened_at = now()
  where x.id = l.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, null, 'closure_pack.link_open', 'closure_pack_link', l.id, '{}'::jsonb);
  return query
  select true, g.name, pr.name, pa.name, o.title, o.language, o.content,
    (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'type', i.item_type, 'title', i.title, 'description', i.description, 'kind', i.kind,
       'label', i.label, 'version', i.version_number, 'versions', i.version_count, 'lifecycle', i.lifecycle, 'datedOn', i.dated_on,
       'fileName', i.file_name, 'contentType', i.content_type) order by i.place, i.id), '[]'::jsonb)
     from public.closure_pack_item i where i.pack_id = o.id),
    u.name, o.approved_at, o.sent_on, l.expires_at, pr.time_zone
  from public.organisation g, public.project pr, public.party pa, public.app_user u
  where g.id = o.org_id and pr.id = o.project_id and pa.id = o.to_party_id and u.id = o.approved_by;
end $$;

-- One item of the pack a token serves, to download: as app.pack_item_access, counted as a download. A token
-- never opens an item of another pack, or anything else in the project.
create function app.pack_item_by_link(p_token text, p_item uuid)
returns table (org_id uuid, project_id uuid, pack_id uuid, item_type text, item_id uuid, title text, file_key text, file_name text, content_type text, approver uuid)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.closure_pack_link;
  o public.outgoing;
  i public.closure_pack_item;
  f record;
begin
  l := app.live_pack_link(p_token);
  if l.id is null then return; end if;
  select * into i from public.closure_pack_item x where x.id = p_item and x.pack_id = l.pack_id;
  if i.id is null then return; end if;
  select * into o from public.outgoing x where x.id = l.pack_id;
  select * into f from app.pack_item_facts(i.project_id, o.to_party_id, i.item_type, i.item_id);
  update public.closure_pack_link x set download_count = x.download_count + 1, last_downloaded_at = now() where x.id = l.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, null, 'closure_pack.link_download', 'closure_pack_link', l.id, jsonb_build_object('item', i.id));
  return query select o.org_id, o.project_id, o.id, i.item_type, i.item_id, i.title, f.file_key, f.file_name, f.content_type, o.approved_by;
end $$;

-- The pack itself, for the link's page to print its PDF: the frozen content, its language and the names it is
-- shown with, served while the link is live, counted as a download.
create function app.pack_document_by_link(p_token text)
returns table (org_id uuid, project_id uuid, pack_id uuid, language document_language, content jsonb, project_code text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.closure_pack_link;
  o public.outgoing;
begin
  l := app.live_pack_link(p_token);
  if l.id is null then return; end if;
  select * into o from public.outgoing x where x.id = l.pack_id;
  update public.closure_pack_link x set download_count = x.download_count + 1, last_downloaded_at = now() where x.id = l.id;
  return query select o.org_id, o.project_id, o.id, o.language, o.content, (select pr.code from public.project pr where pr.id = o.project_id);
end $$;

-- ---------------------------------------------------------------------------------------------
-- The package (section 4.5): asked for by the project manager, built by the worker as them, bound to the
-- approval it was asked for (E111).

create function app.request_pack_export(p_pack uuid, p_language archive_export_language) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_hash text;
  v_changed text;
  v_id uuid := app.uuidv7();
begin
  select * into o from public.outgoing x where x.id = p_pack and x.org_id = app.org_id() and x.kind::text = 'closure_pack';
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'pack not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then raise exception 'only the project manager downloads the package' using errcode = '42501'; end if;
  if o.status not in ('approved', 'sent') then raise exception 'notApproved' using errcode = '22023'; end if;
  select a.content_hash into v_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1;
  if v_hash is distinct from o.content_hash::text then raise exception 'approvalStale' using errcode = '22023'; end if;
  v_changed := app.pack_changed_item(o.id);
  if v_changed is not null then raise exception 'itemChanged' using errcode = '22023', detail = v_changed; end if;
  if p_language is null or (p_language = 'both' and o.language <> 'both') or (p_language <> 'both' and o.language <> 'both' and p_language::text <> o.language::text) then
    raise exception 'invalid' using errcode = '23514';
  end if;
  insert into public.closure_pack_export (id, org_id, project_id, pack_id, requested_by, language, approval_hash)
  values (v_id, o.org_id, o.project_id, o.id, app.user_id(), p_language, v_hash);
  insert into public.job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), o.org_id, 'export_closure_pack', v_id, app.user_id());
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.export', 'closure_pack_export', v_id, jsonb_build_object('language', p_language));
  return v_id;
end $$;

-- Why a package no longer serves the approval it was asked for, for the manager who asked, as the worker builds
-- it, the download route serves it and the pack's page offers it: `approvalStale` once a reopen, a cancel or a
-- new approval ended that approval, or the pack is not approved or sent, or its latest approval is not the
-- package's or its content's; `itemChanged` once an item is gone or changed; null while it serves. Anyone
-- else, and an unknown package, gets `notFound`.
create function app.pack_export_problem(p_export uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  x public.closure_pack_export;
  o public.outgoing;
begin
  select * into x from public.closure_pack_export e where e.id = p_export and e.org_id = app.org_id() and e.requested_by = app.user_id();
  if x.id is null or not app.manages_project(x.project_id) then return 'notFound'; end if;
  select * into o from public.outgoing w where w.id = x.pack_id;
  if x.stale_at is not null or o.status not in ('approved', 'sent') or o.content_hash is distinct from x.approval_hash
     or (select a.content_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1) is distinct from x.approval_hash then
    return 'approvalStale';
  end if;
  if app.pack_changed_item(o.id) is not null then return 'itemChanged'; end if;
  return null;
end $$;

-- The worker's end of a package, as the manager who asked: failed with its reason, or ready with its file. The
-- file is the organisation's own, under the SHA-256 of its bytes (`{org}/{sha256}`, as the file store keys
-- it). A package whose approval ended while it was built is failed as `approvalStale`, never made ready.
create function app.finish_pack_export(e uuid, p_key text, p_sha256 text, p_size bigint, p_items integer, p_error text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  x public.closure_pack_export;
  v_problem text;
begin
  select * into x from public.closure_pack_export w where w.id = e and w.requested_by = app.user_id() and w.org_id = app.org_id() for update;
  if x.id is null or not app.manages_project(x.project_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_key is null then
    update public.closure_pack_export set state = 'failed', error = coalesce(p_error, 'internal') where id = e and state = 'queued';
    return;
  end if;
  if coalesce(p_sha256, '') !~ '^[0-9a-f]{64}$' or p_key is distinct from x.org_id::text || '/' || p_sha256 then
    raise exception 'badFile' using errcode = '22023';
  end if;
  v_problem := app.pack_export_problem(e);
  if v_problem is not null then
    update public.closure_pack_export set state = 'failed', error = v_problem where id = e and state = 'queued';
    return;
  end if;
  update public.closure_pack_export set state = 'ready', file_key = p_key, sha256 = p_sha256, size_bytes = p_size, item_count = p_items,
    made_at = now(), expires_at = now() + interval '7 days'
  where id = e and state = 'queued';
end $$;

-- A pack's approval ends when it is reopened or cancelled, or when a new one replaces it: its packages asked for
-- under another approval are marked stale, so the worker builds none of them and no page offers them, and on a
-- reopen or a cancel its links stop, so approving the same content again revives none of them (section 4.4).
create function app.end_pack_approval() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.closure_pack_export set stale_at = now()
  where pack_id = new.id and state in ('queued', 'ready') and stale_at is null
    and (new.status in ('draft', 'cancelled') or approval_hash is distinct from new.content_hash);
  if new.status in ('draft', 'cancelled') then
    update public.closure_pack_link set revoked_at = now(), revoked_by = coalesce(app.user_id(), new.approved_by, new.created_by)
    where pack_id = new.id and revoked_at is null;
  end if;
  return null;
end $$;
create trigger outgoing_pack_approval_ends after update of status on outgoing
  for each row when (new.kind::text = 'closure_pack' and old.status is distinct from new.status and new.status in ('draft', 'approved', 'cancelled'))
  execute function app.end_pack_approval();

-- A package's ZIP is a stored file: deleting its project removes it, and the sweep removes it after its seven days.
insert into file_key_column (table_name, column_name, json_key, is_array) values ('closure_pack_export', 'file_key', null, false);

-- Packages past their seven days, for the worker's sweep only, as app.expire_archive_exports: each marked
-- expired, and its file handed back to remove, or null when another row still holds the same bytes.
create function app.expire_pack_exports(p_now timestamptz) returns table (export_id uuid, file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_ids uuid[];
  v_keys text[];
begin
  if app.user_id() is not null then raise exception 'only the sweep expires exports' using errcode = '42501'; end if;
  with due as (
    select x.id, x.file_key from public.closure_pack_export x where x.state = 'ready' and x.expires_at <= p_now for update skip locked),
  gone as (
    update public.closure_pack_export x set state = 'expired', file_key = null from due where x.id = due.id returning x.id, due.file_key)
  select coalesce(array_agg(g.id), '{}'), coalesce(array_agg(g.file_key), '{}') into v_ids, v_keys from gone g;
  return query select t.i, case when exists (select 1 from app.file_keys_in_use(v_keys) u where u = t.k) then null else t.k end
    from unnest(v_ids, v_keys) as t(i, k);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Readiness (migrations 0023, 0045 and 0103) with `handover`: how many parties are owed a milestone, for how
-- many of them a pack was ever prepared, and for each the day its latest pack was accepted or signed and how.
-- Closing's handover is met from this evidence once every such party has one (E115); on a project with no
-- party owed a milestone it stays the project manager's mark, and the mark still counts for a party for whom
-- no pack was ever prepared, such as one handed over on paper before packs existed.
alter function app.readiness_evidence(uuid, date) rename to readiness_evidence_4b;
revoke execute on function app.readiness_evidence_4b(uuid, date) from almodeer_app;

create function app.readiness_evidence(p uuid, p_today date default null) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with b as (select app.readiness_evidence_4b(p, p_today) as e),
  owed as (select distinct t.owed_to_party_id as party_id from public.plan_task t where t.project_id = p and t.owed_to_party_id is not null and t.duration = 0),
  answered as (
    select distinct on (c.party_id) c.party_id, pa.name, o.outcome_on, c.answer_via
    from public.closure_pack c join public.outgoing o on o.id = c.outgoing_id join public.party pa on pa.id = c.party_id
    where c.project_id = p and o.outcome = 'signed' and c.party_id in (select party_id from owed)
    order by c.party_id, o.outcome_on desc, c.number desc)
  select case when b.e is null then null else b.e || jsonb_build_object('handover', jsonb_build_object(
    'owed', (select count(*) from owed),
    'prepared', (select count(distinct c.party_id) from public.closure_pack c where c.project_id = p and c.party_id in (select party_id from owed)),
    'answered', coalesce((select jsonb_agg(jsonb_build_object('party', a.name, 'on', a.outcome_on, 'via', a.answer_via) order by a.outcome_on, a.name) from answered a), '[]'::jsonb)))
  end
  from b
$$;

-- ---------------------------------------------------------------------------------------------
-- The queue and What Deputy did: the pack's letter, and its package.

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive', 'rehearse_failures', 'suggest_habit',
  'draft_handover_letter', 'export_closure_pack'));
insert into job_subject_table (kind, table_name) values ('draft_handover_letter', 'outgoing'), ('export_closure_pack', 'closure_pack_export');

alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers',
  'custom_report_query', 'suggest_approach', 'answer_question', 'rehearse_failures', 'suggest_habit', 'draft_handover_letter'));
alter table assistant_action drop constraint assistant_action_4b;
alter table assistant_action add constraint assistant_action_5a check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
    'rehearse_failures', 'suggest_habit', 'draft_handover_letter')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing', 'organisation')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task not in ('draft_registers', 'custom_report_query', 'suggest_approach', 'rehearse_failures', 'suggest_habit')
       or (subject_type = 'project' and subject_id = project_id))
  and (task not in ('draft_report', 'draft_handover_letter') or subject_type = 'outgoing')
  and (task <> 'answer_question'
       or (subject_type = 'project' and subject_id = project_id)
       or (subject_type = 'organisation' and subject_id = org_id and project_id is null))
  and ((project_id is null) = (subject_type = 'organisation'))
  and (subject_type not in ('decision', 'project', 'outgoing', 'organisation')
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
                   'rehearse_failures', 'suggest_habit', 'draft_handover_letter'))
  and (proposal is null
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
                   'rehearse_failures', 'suggest_habit', 'draft_handover_letter')));
-- One letter drafted at a time for each pack.
create unique index job_draft_handover_letter_idx on job (subject_id) where kind = 'draft_handover_letter' and status in ('queued', 'running');

-- ---------------------------------------------------------------------------------------------
-- Rules for the new tables (section 10.3): the managers; everyone else reaches a sent pack only through
-- app.shared_outgoing, app.pack_items and app.pack_item_access, and a link holder through the token.

alter table closure_pack enable row level security;
alter table closure_pack_item enable row level security;
alter table closure_pack_link enable row level security;
alter table closure_pack_export enable row level security;

create policy closure_pack_select on closure_pack for select using (org_id = app.org_id() and app.manages_project(project_id));
-- Its answer-by day and where its letter came from, while a draft; app.freeze_pack refuses the rest.
create policy closure_pack_update on closure_pack for update
  using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));
create policy closure_pack_item_select on closure_pack_item for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy closure_pack_link_select on closure_pack_link for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy closure_pack_export_select on closure_pack_export for select using (
  org_id = app.org_id() and requested_by = app.user_id() and app.manages_project(project_id));

grant select on closure_pack, closure_pack_item, closure_pack_link, closure_pack_export to almodeer_app;
grant update (answer_by, letter_from, updated_at, version) on closure_pack to almodeer_app;

revoke execute on function app.pack_party_owed(uuid, uuid), app.pack_item_facts(uuid, uuid, text, uuid), app.pack_changed_item(uuid),
  app.reads_pack(uuid), app.pack_items_hold(uuid), app.pack_offerable(uuid, uuid, text, uuid), app.prepare_closure_pack(uuid, uuid, text, document_language, uuid),
  app.set_pack_items(uuid, integer, jsonb), app.freeze_pack_items(), app.freeze_pack(), app.settle_pack(), app.check_pack_row(), app.check_pack_approval(),
  app.pack_items_unread(uuid), app.share_refusals(uuid), app.pack_items(uuid), app.pack_item_access(uuid, uuid), app.pack_answer(uuid),
  app.answer_closure_pack(uuid, boolean, text), app.record_pack_answer(uuid, integer, boolean, date, text), app.make_pack_link(uuid, text, integer),
  app.revoke_pack_link(uuid), app.live_pack_link(text), app.pack_by_link(text), app.pack_item_by_link(text, uuid), app.pack_document_by_link(text),
  app.request_pack_export(uuid, archive_export_language), app.pack_export_problem(uuid), app.finish_pack_export(uuid, text, text, bigint, integer, text),
  app.end_pack_approval(), app.readiness_evidence(uuid, date), app.expire_pack_exports(timestamptz) from public;
-- The internal helpers (whether a party is owed a milestone, the facts of an item, the changed item, the live
-- link) are called only by the functions above, which check the caller first; the app role calls none of them.
grant execute on function app.reads_pack(uuid), app.pack_items_hold(uuid), app.pack_offerable(uuid, uuid, text, uuid),
  app.prepare_closure_pack(uuid, uuid, text, document_language, uuid), app.set_pack_items(uuid, integer, jsonb), app.pack_items_unread(uuid), app.pack_items(uuid),
  app.pack_item_access(uuid, uuid), app.pack_answer(uuid), app.answer_closure_pack(uuid, boolean, text), app.record_pack_answer(uuid, integer, boolean, date, text),
  app.make_pack_link(uuid, text, integer), app.revoke_pack_link(uuid), app.pack_by_link(text), app.pack_item_by_link(text, uuid),
  app.pack_document_by_link(text), app.request_pack_export(uuid, archive_export_language), app.pack_export_problem(uuid),
  app.finish_pack_export(uuid, text, text, bigint, integer, text), app.readiness_evidence(uuid, date), app.expire_pack_exports(timestamptz) to almodeer_app;

select app.install_archive_guards();
