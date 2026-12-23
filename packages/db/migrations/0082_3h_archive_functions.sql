-- Step 3h-a, the archive (docs/knowledge-and-archive.md sections 4 to 12 and 19; docs/architecture.md
-- sections 3.15 and 4.1): the functions and the rules over migration 0081's tables.
--
-- - The index is app.archive_items, which runs as the caller: each record's own row-level security
--   decides what it lists, so the archive adds no reader to any record.
-- - Only the managers add files to the archive and set their lifecycle, tags, details and sharing, each
--   through a function here; the app role has no grant on the new columns.
-- - The project manager archives a project in Closing and restores it; an owner or admin may restore it
--   by naming its project manager, without joining it. A guest's access ends at archiving and comes back
--   only when ticked on restoring.
-- - Owners and admins set the keeping period; only an owner asks for a deletion, which waits 30 days;
--   the worker's own connection finds the deletions due and deletes, leaving a tombstone.
-- - A membership whose access ended gives no role, so every policy refuses it.

-- A membership whose access ended at archiving gives no role on the project, and no party.
create or replace function app.project_role(p uuid) returns project_role
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.role
  from public.project_member pm
  join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id() and pm.access_ended_at is null
$$;

create or replace function app.guest_party(p uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.party_id
  from public.project_member pm
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id() and pm.access_ended_at is null
    and (app.org_role() = 'guest' or pm.role in ('client_rep', 'vendor_rep'))
$$;

-- Whether a project is archived, for anyone who sees it.
create function app.project_archived(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select pr.archived_at is not null from public.project pr where pr.id = p and app.can_see_project(p)), false)
$$;

-- The report sweep leaves archived projects out (section 10.2).
create or replace function app.report_rules_to_sweep() returns table (rule_id uuid, project_id uuid, org_id uuid, confirmed_by uuid, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select r.id, r.project_id, r.org_id, r.confirmed_by, r.version
  from public.due_rule r
  where app.user_id() is null and r.kind = 'report' and r.status = 'active'
    and not exists (select 1 from public.project pr where pr.id = r.project_id and pr.archived_at is not null)
    and exists (
      select 1 from public.project_member pm join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
      where pm.project_id = r.project_id and pm.user_id = r.confirmed_by and pm.role in ('manager', 'co_manager') and m.role <> 'guest')
  order by r.org_id, r.project_id, r.id
$$;

-- ---------------------------------------------------------------------------------------------
-- The days the archive dates its items by, in the project's day (app.project_day, migration 0042).

create function app.plan_version_days() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    new.approved_on := coalesce(new.approved_on, case when tg_op = 'INSERT' and new.approved_at is not null then new.approved_at::date else app.project_day(new.project_id) end);
  end if;
  if new.status = 'superseded' and (tg_op = 'INSERT' or old.status is distinct from 'superseded') then
    new.replaced_on := coalesce(new.replaced_on, case when tg_op = 'INSERT' then new.updated_at::date else app.project_day(new.project_id) end);
  end if;
  return new;
end $$;
create trigger plan_version_days before insert or update of status on plan_version for each row execute function app.plan_version_days();

create function app.task_attachment_day() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.added_on := coalesce(new.added_on, app.project_day(new.project_id));
  return new;
end $$;
create trigger task_attachment_day before insert on task_attachment for each row execute function app.task_attachment_day();

-- A document takes the project's day it was added and the stage the project was in.
create function app.source_document_day() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.added_on := coalesce(new.added_on, app.project_day(new.project_id));
  new.stage := coalesce(new.stage, (select pr.phase from public.project pr where pr.id = new.project_id));
  return new;
end $$;
create trigger source_document_day before insert on source_document for each row execute function app.source_document_day();

-- The stage a project was in at a moment, from its stage moves (app.set_stage records each), for anyone who sees it.
create function app.stage_at(p uuid, p_at timestamptz) returns stage
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when not app.can_see_project(p) then null else coalesce(
    (select (e.details->>'to')::stage from public.audit_event e
      where e.project_id = p and e.action = 'project.stage' and e.at <= p_at order by e.at desc, e.id desc limit 1),
    (select (e.details->>'from')::stage from public.audit_event e
      where e.project_id = p and e.action = 'project.stage' and e.at > p_at order by e.at, e.id limit 1),
    (select pr.phase from public.project pr where pr.id = p)) end
$$;

-- A file's place in its chain of versions: its number, counting from the first, and how many there are.
create function app.file_versions(d uuid) returns table (number integer, total integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive back as (
    select sd.id, sd.supersedes_id, 1 as depth from public.source_document sd where sd.id = d and app.document_access(sd.id) in ('metadata', 'content')
    union all
    select s.id, s.supersedes_id, b.depth + 1 from public.source_document s join back b on s.id = b.supersedes_id),
  forward as (
    select sd.id, 0 as depth from public.source_document sd where sd.id = d and app.document_access(sd.id) in ('metadata', 'content')
    union all
    select s.id, f.depth + 1 from public.source_document s join forward f on s.supersedes_id = f.id)
  select (select max(depth) from back)::integer, ((select max(depth) from back) + (select max(depth) from forward))::integer
  where exists (select 1 from back)
$$;

-- ---------------------------------------------------------------------------------------------
-- The index (section 4): one union over the records the archive holds, read under each one's own rules.

create function app.archive_items(p uuid)
returns table (
  item_type text, id uuid, title text, sub_kind text, label text, stage stage, lifecycle text, dated_on date, version_number integer,
  version_count integer, tags text[], added_by_name text, added_on date, access text, text_state text, content_type text, size_bytes bigint,
  task_id uuid, task_name text, linked_id uuid, has_thumbnail boolean, description text, file_name text, created_at timestamptz)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  with me as (select app.manages_project(p) as manages)
  -- The contract and the other sources, and the files people add.
  select case when d.purpose = 'archive' then 'file' else 'source' end, d.id, d.title,
    case when d.purpose = 'archive' then d.file_kind::text else d.kind::text end, null::text,
    coalesce(d.stage, app.stage_at(p, d.created_at)),
    coalesce(d.lifecycle::text, 'received'),
    coalesce(d.lifecycle_on, d.dated_on, d.added_on, d.created_at::date),
    v.number, v.total,
    d.tags, (select u.name from public.app_user u where u.id = d.uploaded_by), coalesce(d.added_on, d.created_at::date),
    app.document_access(d.id), coalesce(d.text_state::text, case when d.status = 'parsed' then 'text' else 'none' end), d.content_type,
    d.file_size, ta.task_id, t.name, coalesce(d.signed_copy_of, d.from_attachment_id), d.thumbnail_key is not null, d.description, d.file_name, d.created_at
  from public.source_document d
  left join lateral app.file_versions(d.id) v on true
  left join public.task_attachment ta on ta.id = d.from_attachment_id
  left join public.plan_task t on t.id = ta.task_id
  where d.project_id = p and d.kind <> 'answer'
  union all
  -- The plan set's versions: drafts for the managers alone, as plan_version's own policy reads them.
  select 'plan', v.id, null, pd.kind::text, null,
    app.stage_at(p, coalesce(v.approved_at, v.created_at)),
    case v.status when 'approved' then 'approved' when 'superseded' then 'replaced' else 'draft' end,
    coalesce(case when v.status = 'superseded' then v.replaced_on end, v.approved_on, v.approved_at::date, v.created_at::date),
    v.number, (select count(*)::integer from public.plan_version w where w.document_id = v.document_id),
    '{}'::text[], (select u.name from public.app_user u where u.id = coalesce(v.approved_by, v.created_by)), coalesce(v.approved_on, v.created_at::date),
    'content', 'text', null, null, null::uuid, null, pd.id, false, null, null, v.created_at
  from public.plan_version v join public.plan_document pd on pd.id = v.document_id
  where v.project_id = p
  union all
  -- Outgoing documents: every one for the managers, as outgoing's policy reads them.
  select 'outgoing', o.id, o.title, o.kind::text, o.sequence::text,
    app.stage_at(p, coalesce(o.sent_at, o.approved_at, o.created_at)),
    case when o.outcome = 'signed' then 'signed' when o.status = 'sent' then 'sent' else o.status::text end,
    coalesce(case when o.outcome = 'signed' then o.outcome_on end, o.sent_on, o.approved_at::date, o.created_at::date),
    null, null, '{}'::text[], (select u.name from public.app_user u where u.id = coalesce(o.sent_by, o.approved_by, o.created_by)), o.created_at::date,
    'content', 'text', null, null, null::uuid, null, o.change_request_id, false, null, null, o.created_at
  from public.outgoing o, me
  where o.project_id = p and me.manages
  union all
  -- For everyone else, the documents sent and shared with them, or sent to their party.
  select 'outgoing', s.id, s.title, s.kind::text, s.sequence::text,
    app.stage_at(p, s.sent_at),
    case when s.outcome = 'signed' then 'signed' else 'sent' end,
    coalesce(case when s.outcome = 'signed' then s.outcome_on end, s.sent_on),
    null, null, '{}'::text[], s.sent_by_name, s.sent_on, 'content', 'text', null, null, null::uuid, null, null, false, null, null, s.sent_at
  from me, (select so.*, sa.sent_at from app.shared_outgoing(p) so join app.shared_outgoing_sent_at(p) sa on sa.id = so.id) s
  where not me.manages
  union all
  -- Files on tasks, as task_attachment's policy reads them, unless the reader finds the same file kept in the archive.
  select 'task_file', a.id, a.file_name, null, null,
    app.stage_at(p, a.created_at), 'on_task', coalesce(a.added_on, a.created_at::date), null, null, '{}'::text[],
    (select u.name from public.app_user u where u.id = a.uploaded_by), coalesce(a.added_on, a.created_at::date),
    'content', 'none', null, a.file_size::bigint, a.task_id, t.name, null, false, null, a.file_name, a.created_at
  from public.task_attachment a join public.plan_task t on t.id = a.task_id
  where a.project_id = p and a.comment_id is not null
    and not exists (select 1 from public.source_document k where k.from_attachment_id = a.id)
$$;

-- ---------------------------------------------------------------------------------------------
-- Files in the archive (sections 5 and 6). Each function is for the project's managers.

create function app.require_managed_file(d uuid) returns public.source_document
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  doc public.source_document;
begin
  select * into doc from public.source_document sd where sd.id = d and sd.org_id = app.org_id();
  if doc.id is null or not app.can_see_project(doc.project_id) then raise exception 'not found' using errcode = 'P0002'; end if;
  if not app.manages_project(doc.project_id) then raise exception 'only the managers change a file in the archive' using errcode = '42501'; end if;
  return doc;
end $$;

-- Adds a file to the archive, a new version of one, a signed copy of a sent document, or a task's file kept
-- in the archive. `f` holds the stored file (key, sha256, name, size, content type, text state) and what the
-- manager chose (kind, title, date, lifecycle, description, tags, roles, parties). A new version takes the
-- old one's kind, title, tags and sharing, and the old one becomes Replaced. Returns the new document's id.
create function app.add_archive_file(p_project uuid, f jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_old public.source_document;
  v_kind archive_file_kind := (f->>'kind')::archive_file_kind;
  v_title text := f->>'title';
  v_tags text[] := coalesce(array(select jsonb_array_elements_text(f->'tags')), '{}');
  v_roles project_role[] := coalesce(array(select jsonb_array_elements_text(f->'roles'))::project_role[], '{}');
  v_parties uuid[] := coalesce(array(select jsonb_array_elements_text(f->'parties'))::uuid[], '{}');
  v_lifecycle file_lifecycle := (f->>'lifecycle')::file_lifecycle;
  v_state text_state := (f->>'textState')::text_state;
  v_signed uuid := nullif(f->>'signedCopyOf', '')::uuid;
  v_attachment uuid := nullif(f->>'fromAttachment', '')::uuid;
  v_today date := app.project_day(p_project);
begin
  if not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.manages_project(p_project) then raise exception 'only the managers add files to the archive' using errcode = '42501'; end if;
  if nullif(f->>'supersedes', '') is not null then
    select * into v_old from public.source_document sd where sd.id = (f->>'supersedes')::uuid and sd.project_id = p_project and sd.purpose = 'archive';
    if v_old.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    if v_old.lifecycle = 'replaced' or exists (select 1 from public.source_document n where n.supersedes_id = v_old.id) then
      raise exception 'alreadyReplaced' using errcode = '22023', detail = 'Only the latest version takes a new one.';
    end if;
    v_kind := v_old.file_kind; v_title := v_old.title; v_tags := v_old.tags; v_roles := v_old.shared_with_roles; v_parties := v_old.shared_with_parties;
  end if;
  if v_signed is not null then
    if not exists (select 1 from public.outgoing o where o.id = v_signed and o.project_id = p_project and o.status = 'sent') then
      raise exception 'notSent' using errcode = '22023', detail = 'A signed copy is attached to a document that was sent.';
    end if;
    v_kind := 'signed_copy'; v_lifecycle := 'signed';
  end if;
  if v_attachment is not null and not exists (select 1 from public.task_attachment a where a.id = v_attachment and a.project_id = p_project) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if v_state in ('scan', 'image') and nullif(btrim(f->>'description'), '') is null then
    raise exception 'descriptionNeeded' using errcode = '22023', detail = 'A scan or an image is found by its description.';
  end if;
  insert into public.source_document (id, org_id, project_id, kind, title, language, file_key, sha256, file_name, file_size, status, uploaded_by,
    purpose, file_kind, lifecycle, lifecycle_set_by, lifecycle_set_at, lifecycle_on, dated_on, tags, description, content_type, text_state,
    shared_with_roles, shared_with_parties, supersedes_id, signed_copy_of, from_attachment_id)
  values (v_id, app.org_id(), p_project, 'other', v_title, coalesce((select locale from public.app_user where id = app.user_id()), 'en'),
    f->>'fileKey', f->>'sha256', f->>'fileName', (f->>'size')::bigint,
    case when v_state = 'text' then 'uploaded'::document_status else 'stored'::document_status end, app.user_id(),
    'archive', v_kind, v_lifecycle, app.user_id(), now(), v_today, nullif(f->>'datedOn', '')::date, v_tags, nullif(btrim(f->>'description'), ''),
    f->>'contentType', v_state, v_roles, v_parties, v_old.id, v_signed, v_attachment);
  if v_old.id is not null then
    update public.source_document set lifecycle = 'replaced', lifecycle_set_by = app.user_id(), lifecycle_set_at = now(), lifecycle_on = v_today,
      updated_at = now(), version = version + 1
    where id = v_old.id;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p_project, app.user_id(), 'archive.file_add', 'source_document', v_id,
    jsonb_strip_nulls(jsonb_build_object('kind', v_kind, 'lifecycle', v_lifecycle, 'supersedes', v_old.id, 'signed_copy_of', v_signed, 'from_attachment', v_attachment)));
  return v_id;
end $$;

-- A file's lifecycle, set by a manager, with who and when; the contract may also be marked Signed.
create function app.set_lifecycle(d uuid, p_version integer, p_lifecycle file_lifecycle) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  doc public.source_document := app.require_managed_file(d);
  v_version integer;
begin
  if p_lifecycle = 'replaced' then raise exception 'replacedByVersion' using errcode = '22023', detail = 'A file is replaced by adding its next version.'; end if;
  if doc.purpose = 'source' and not (doc.kind = 'contract' and p_lifecycle in ('received', 'signed')) then
    raise exception 'notAFile' using errcode = '22023', detail = 'A source keeps Received; the contract may be marked Signed.';
  end if;
  if doc.lifecycle = 'replaced' then raise exception 'alreadyReplaced' using errcode = '22023'; end if;
  if doc.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.source_document set lifecycle = p_lifecycle, lifecycle_set_by = app.user_id(), lifecycle_set_at = now(),
    lifecycle_on = app.project_day(doc.project_id), updated_at = now(), version = version + 1
  where id = d returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), doc.org_id, doc.project_id, app.user_id(), 'archive.lifecycle', 'source_document', d,
    jsonb_build_object('from', coalesce(doc.lifecycle::text, 'received'), 'to', p_lifecycle));
  return v_version;
end $$;

-- A file's tags: at most 10, each 1 to 40 characters, none twice once folded.
create function app.set_file_tags(d uuid, p_version integer, p_tags text[]) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  doc public.source_document := app.require_managed_file(d);
  v_tags text[] := array(select btrim(t) from unnest(coalesce(p_tags, '{}')) t);
  v_version integer;
begin
  if not app.valid_tags(v_tags) then raise exception 'badTags' using errcode = '22023', detail = 'At most 10 tags, each 1 to 40 characters, none twice.'; end if;
  if doc.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.source_document set tags = v_tags, updated_at = now(), version = version + 1 where id = d returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), doc.org_id, doc.project_id, app.user_id(), 'archive.tags', 'source_document', d, jsonb_build_object('count', cardinality(v_tags)));
  return v_version;
end $$;

-- Who a file is shared with: roles and the project's parties, none by default.
create function app.set_file_sharing(d uuid, p_version integer, p_roles project_role[], p_parties uuid[]) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  doc public.source_document := app.require_managed_file(d);
  v_version integer;
begin
  if exists (select 1 from unnest(coalesce(p_parties, '{}')) x where not exists (select 1 from public.party pa where pa.id = x and pa.project_id = doc.project_id)) then
    raise exception 'unknownParty' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(coalesce(p_roles, '{}')) r where r in ('manager', 'co_manager', 'client_rep', 'vendor_rep')) then
    raise exception 'badRoles' using errcode = '22023', detail = 'Managers read every file; parties are chosen by name.';
  end if;
  if doc.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.source_document set shared_with_roles = coalesce(p_roles, '{}'), shared_with_parties = coalesce(p_parties, '{}'), updated_at = now(), version = version + 1
  where id = d returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), doc.org_id, doc.project_id, app.user_id(), 'archive.sharing', 'source_document', d,
    jsonb_build_object('roles', coalesce(p_roles, '{}'), 'parties', cardinality(coalesce(p_parties, '{}'))));
  return v_version;
end $$;

-- A file's title, kind, date, description and stage. A scan or an image keeps a description.
create function app.set_file_details(d uuid, p_version integer, p_title text, p_kind archive_file_kind, p_dated_on date, p_description text, p_stage stage)
returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  doc public.source_document := app.require_managed_file(d);
  v_version integer;
begin
  if doc.purpose <> 'archive' then raise exception 'notAFile' using errcode = '22023'; end if;
  if doc.signed_copy_of is not null and p_kind <> 'signed_copy' then raise exception 'signedCopy' using errcode = '22023'; end if;
  if doc.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.source_document set title = btrim(p_title), file_kind = p_kind, dated_on = p_dated_on, description = nullif(btrim(p_description), ''),
    stage = p_stage, updated_at = now(), version = version + 1
  where id = d returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), doc.org_id, doc.project_id, app.user_id(), 'archive.details', 'source_document', d, jsonb_build_object('kind', p_kind, 'stage', p_stage));
  return v_version;
end $$;

-- A scanned contract offered as a source is refused (Phase 1a); the managers may keep it in the archive
-- instead, as a scan of kind Correspondence or Other, stored and shown, never read (section 5.2).
create function app.keep_refused_source(d uuid, p_version integer, p_kind archive_file_kind, p_description text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  doc public.source_document := app.require_managed_file(d);
  v_version integer;
begin
  if doc.purpose <> 'source' or doc.status <> 'refused' or doc.refusal_reason is distinct from 'scanned' then
    raise exception 'notAScan' using errcode = '22023', detail = 'Only a source refused as a scan is kept in the archive instead.';
  end if;
  if p_kind not in ('correspondence', 'other') then raise exception 'badKind' using errcode = '22023'; end if;
  if nullif(btrim(p_description), '') is null then raise exception 'descriptionNeeded' using errcode = '22023'; end if;
  if doc.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.source_document set purpose = 'archive', file_kind = p_kind, lifecycle = 'received', lifecycle_set_by = app.user_id(), lifecycle_set_at = now(),
    lifecycle_on = app.project_day(doc.project_id), text_state = 'scan', status = 'stored', description = btrim(p_description), content_type = 'application/pdf',
    updated_at = now(), version = version + 1
  where id = d returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), doc.org_id, doc.project_id, app.user_id(), 'archive.keep_scan', 'source_document', d, jsonb_build_object('kind', p_kind));
  return v_version;
end $$;

-- The worker records a file's thumbnail and the pictures of its pages once they are drawn.
create function app.set_file_thumbnail(d uuid, p_key text, p_pages text[]) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.manages_document_project(d) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.source_document set thumbnail_key = p_key, page_keys = coalesce(p_pages, '{}'), updated_at = now() where id = d;
end $$;

-- ---------------------------------------------------------------------------------------------
-- The archive export (section 12): asked for by a manager, built by the worker as the person who asked.

create function app.request_archive_export(p uuid, p_language archive_export_language) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
begin
  if not app.can_see_project(p) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.manages_project(p) then raise exception 'only the managers export the archive' using errcode = '42501'; end if;
  insert into public.archive_export (id, org_id, project_id, requested_by, language) values (v_id, app.org_id(), p, app.user_id(), p_language);
  insert into public.job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), app.org_id(), 'export_archive', v_id, app.user_id());
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p, app.user_id(), 'archive.export', 'archive_export', v_id, jsonb_build_object('language', p_language));
  return v_id;
end $$;

create function app.finish_archive_export(e uuid, p_key text, p_sha256 text, p_size bigint, p_items integer, p_error text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not exists (select 1 from public.archive_export x where x.id = e and x.requested_by = app.user_id() and x.org_id = app.org_id() and app.manages_project(x.project_id)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_key is null then
    update public.archive_export set state = 'failed', error = coalesce(p_error, 'internal') where id = e and state = 'queued';
  else
    update public.archive_export set state = 'ready', file_key = p_key, sha256 = p_sha256, size_bytes = p_size, item_count = p_items,
      made_at = now(), expires_at = now() + interval '7 days'
    where id = e and state = 'queued';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Archiving and restoring (section 10). The read-only guard (migration 0083) lets these write while
-- their grant row stands, and refuses everything else.

create function app.open_archive_writes() returns void
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  insert into public.archive_write_grant (txid) values (txid_current()) on conflict do nothing
$$;
create function app.close_archive_writes() returns void
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  delete from public.archive_write_grant where txid = txid_current()
$$;
revoke execute on function app.open_archive_writes(), app.close_archive_writes() from public;

-- The project manager archives a project in Closing. With gaps, a reason is required; the counts are kept.
-- Guests' access ends, recorded on their memberships and on the event. Returns the event's id.
create function app.archive_project(p uuid, p_note text, p_gaps jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_guests uuid[];
  v_event uuid := app.uuidv7();
  v_today date;
begin
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null or not app.can_see_project(p) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(p) then raise exception 'only the project manager archives the project' using errcode = '42501'; end if;
  if pr.archived_at is not null then raise exception 'alreadyArchived' using errcode = '22023'; end if;
  if pr.phase <> 'closing' then raise exception 'notClosing' using errcode = '22023', detail = 'A project is archived from Closing.'; end if;
  if exists (select 1 from jsonb_each_text(coalesce(p_gaps, '{}')) g where g.value::integer > 0) and nullif(btrim(p_note), '') is null then
    raise exception 'reasonNeeded' using errcode = '22023', detail = 'Archiving with gaps keeps a reason.';
  end if;
  v_today := app.project_day(p);
  perform app.open_archive_writes();
  update public.project set archived_at = now(), archived_on = v_today, archived_by = app.user_id(), updated_at = now(), version = version + 1 where id = p;
  with ended as (
    update public.project_member pm set access_ended_at = now()
    where pm.project_id = p and pm.access_ended_at is null
      and (pm.role in ('client_rep', 'vendor_rep') or exists (select 1 from public.membership m where m.org_id = pm.org_id and m.user_id = pm.user_id and m.role = 'guest'))
    returning pm.user_id)
  select coalesce(array_agg(user_id), '{}') into v_guests from ended;
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day, note, gaps, guests)
  values (v_event, pr.org_id, p, 'archived', app.user_id(), v_today, nullif(btrim(p_note), ''), coalesce(p_gaps, '{}'), v_guests);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.archive', 'project', p, jsonb_build_object('guests', cardinality(v_guests), 'gaps', coalesce(p_gaps, '{}')));
  perform app.close_archive_writes();
  return v_event;
end $$;

-- The guests whose access ended at the project's last archiving, for the restore sheet.
create function app.archived_guests(p uuid)
returns table (user_id uuid, name text, party_id uuid, party_name text, role project_role)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.user_id, u.name, pm.party_id, pa.name, pm.role
  from public.project_member pm join public.app_user u on u.id = pm.user_id left join public.party pa on pa.id = pm.party_id
  where pm.project_id = p and pm.access_ended_at is not null and app.can_see_project(p)
    and (app.is_project_manager(p) or app.org_role() in ('owner', 'admin'))
  order by u.name
$$;

-- Restores an archived project to Closing: its project manager, or an owner or admin naming the project
-- manager from the people on our side of it, without joining it. A reason is required; only the guests
-- ticked come back. Returns the event's id.
create function app.restore_project(p uuid, p_note text, p_guests uuid[], p_manager uuid) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_event uuid := app.uuidv7();
  v_back uuid[];
  v_manager uuid;
  v_current uuid;
begin
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null or not app.can_see_project(p) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if app.is_project_manager(p) then
    v_manager := null;
  elsif app.org_role() in ('owner', 'admin') then
    if p_manager is null then raise exception 'managerNeeded' using errcode = '22023', detail = 'An owner or admin names the project manager.'; end if;
    if not exists (
      select 1 from public.project_member pm join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
      where pm.project_id = p and pm.user_id = p_manager and pm.access_ended_at is null and m.role <> 'guest' and pm.role not in ('client_rep', 'vendor_rep')) then
      raise exception 'managerNotOnProject' using errcode = '22023', detail = 'The project manager is named from the people on our side of the project.';
    end if;
    v_manager := p_manager;
  else
    raise exception 'only the project manager, an owner or an admin restores a project' using errcode = '42501';
  end if;
  if pr.archived_at is null then raise exception 'notArchived' using errcode = '22023'; end if;
  if nullif(btrim(p_note), '') is null then raise exception 'reasonNeeded' using errcode = '22023'; end if;
  perform app.open_archive_writes();
  update public.project set archived_at = null, archived_on = null, archived_by = null, phase = 'closing', updated_at = now(), version = version + 1 where id = p;
  with back as (
    update public.project_member pm set access_ended_at = null
    where pm.project_id = p and pm.access_ended_at is not null and pm.user_id = any (coalesce(p_guests, '{}'))
    returning pm.user_id)
  select coalesce(array_agg(user_id), '{}') into v_back from back;
  if v_manager is not null then
    select pm.user_id into v_current from public.project_member pm where pm.project_id = p and pm.role = 'manager' limit 1;
    if v_current is distinct from v_manager then
      update public.project_member set role = 'co_manager' where project_id = p and user_id = v_current;
      update public.project_member set role = 'manager' where project_id = p and user_id = v_manager;
    end if;
  end if;
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day, note, guests, manager_user)
  values (v_event, pr.org_id, p, 'restored', app.user_id(), app.project_day(p), btrim(p_note), v_back, v_manager);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.restore', 'project', p, jsonb_build_object('guests', cardinality(v_back), 'named_manager', v_manager is not null));
  perform app.close_archive_writes();
  return v_event;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Keeping and deleting (section 10.6).

create function app.set_keep_archived(p_years smallint) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_version integer;
begin
  if app.org_role() is distinct from 'owner' and app.org_role() is distinct from 'admin' then
    raise exception 'only the organisation''s owners and admins set the keeping period' using errcode = '42501';
  end if;
  update public.organisation set keep_archived_years = p_years, updated_at = now(), version = version + 1 where id = app.org_id() returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), null, app.user_id(), 'organisation.keep_archived', 'organisation', app.org_id(), jsonb_build_object('years', p_years));
  return v_version;
end $$;

-- The archived projects of the organisation, for its owners, admins and portfolio leads: when each was
-- archived and by whom, when its keeping period ends, and any deletion asked for.
create function app.archived_projects()
returns table (project_id uuid, name text, code text, archived_at timestamptz, archived_on date, archived_by_name text, keep_until date,
  deletion_requested_on date, delete_after date, deletion_requested_by_name text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pr.id, pr.name, pr.code, pr.archived_at, pr.archived_on, u.name,
    case when o.keep_archived_years is null then null else (pr.archived_on + make_interval(years => o.keep_archived_years))::date end,
    d.on_day, d.delete_after, du.name
  from public.project pr
  join public.organisation o on o.id = pr.org_id
  left join public.app_user u on u.id = pr.archived_by
  left join lateral (
    select e.event, e.on_day, e.delete_after, e.by_user from public.project_archive_event e
    where e.project_id = pr.id and e.event in ('deletion_requested', 'deletion_cancelled', 'archived', 'restored') order by e.at desc, e.id desc limit 1) last on true
  left join lateral (select last.on_day, last.delete_after, last.by_user where last.event = 'deletion_requested') d on true
  left join public.app_user du on du.id = d.by_user
  where pr.org_id = app.org_id() and pr.archived_at is not null and app.org_role() in ('owner', 'admin', 'portfolio_lead')
  order by pr.archived_at desc
$$;

create function app.request_project_deletion(p uuid, p_note text) returns date
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_after date;
begin
  if app.org_role() is distinct from 'owner' then raise exception 'only an owner asks for a project to be deleted' using errcode = '42501'; end if;
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null then raise exception 'project not found' using errcode = 'P0002'; end if;
  if pr.archived_at is null then raise exception 'notArchived' using errcode = '22023', detail = 'Only an archived project is deleted.'; end if;
  if nullif(btrim(p_note), '') is null then raise exception 'reasonNeeded' using errcode = '22023'; end if;
  if (select e.event from public.project_archive_event e where e.project_id = p order by e.at desc, e.id desc limit 1) = 'deletion_requested' then
    raise exception 'alreadyRequested' using errcode = '22023';
  end if;
  v_after := app.project_day(p) + 30;
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day, note, delete_after)
  values (app.uuidv7(), pr.org_id, p, 'deletion_requested', app.user_id(), app.project_day(p), btrim(p_note), v_after);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.deletion_request', 'project', p, jsonb_build_object('delete_after', v_after));
  return v_after;
end $$;

create function app.cancel_project_deletion(p uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
begin
  if app.org_role() is distinct from 'owner' then raise exception 'only an owner cancels a deletion' using errcode = '42501'; end if;
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null then raise exception 'project not found' using errcode = 'P0002'; end if;
  if (select e.event from public.project_archive_event e where e.project_id = p order by e.at desc, e.id desc limit 1) is distinct from 'deletion_requested' then
    raise exception 'noRequest' using errcode = '22023';
  end if;
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day)
  values (app.uuidv7(), pr.org_id, p, 'deletion_cancelled', app.user_id(), app.project_day(p));
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.deletion_cancel', 'project', p, '{}');
end $$;

-- The deletions due on a day, for the worker's own connection only, which acts for no one.
create function app.projects_to_delete(p_today date) returns table (project_id uuid, org_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pr.id, pr.org_id from public.project pr
  join lateral (select e.event, e.delete_after from public.project_archive_event e where e.project_id = pr.id order by e.at desc, e.id desc limit 1) last on true
  where app.user_id() is null and pr.archived_at is not null and last.event = 'deletion_requested'
    and last.delete_after <= coalesce(p_today, (now() at time zone pr.time_zone)::date)
  order by pr.org_id, pr.id
$$;

-- Deletes a project whose deletion is due, for the worker's own connection only: a tombstone keeps what it
-- was, and the stored files no remaining row uses are returned for the worker to remove from storage.
create function app.delete_project(p uuid, p_today date) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  req record;
  v_keys text[];
  v_files integer;
  v_records bigint := 0;
  v_n bigint;
  t record;
begin
  if app.user_id() is not null then raise exception 'only the worker deletes a project' using errcode = '42501'; end if;
  if not exists (select 1 from app.projects_to_delete(p_today) d where d.project_id = p) then
    raise exception 'notDue' using errcode = '22023';
  end if;
  select * into pr from public.project where id = p for update;
  select e.by_user, e.at into req from public.project_archive_event e where e.project_id = p and e.event = 'deletion_requested' order by e.at desc limit 1;
  select array_agg(distinct k) into v_keys from (
    select sd.file_key as k from public.source_document sd where sd.project_id = p and sd.file_key is not null
    union all select sd.thumbnail_key from public.source_document sd where sd.project_id = p and sd.thumbnail_key is not null
    union all select unnest(sd.page_keys) from public.source_document sd where sd.project_id = p
    union all select a.file_key from public.task_attachment a where a.project_id = p
    union all select x.file_key from public.archive_export x where x.project_id = p and x.file_key is not null) keys;
  select (select count(*) from public.source_document sd where sd.project_id = p) + (select count(*) from public.task_attachment a where a.project_id = p)
    into v_files;
  for t in select c.table_name from information_schema.columns c join information_schema.tables tb using (table_schema, table_name)
           where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE' loop
    execute format('select count(*) from public.%I where project_id = $1', t.table_name) using p into v_n;
    v_records := v_records + v_n;
  end loop;
  insert into public.project_tombstone (id, org_id, project_id, name, code, starts_on, finishes_on, archived_at, deletion_requested_by, deletion_requested_at, files, records)
  values (app.uuidv7(), pr.org_id, pr.id, pr.name, pr.code, pr.starts_on, pr.finishes_on, pr.archived_at, req.by_user, req.at, v_files, least(v_records, 2147483647));
  perform app.open_archive_writes();
  delete from public.project where id = p;
  perform app.close_archive_writes();
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, null, null, 'project.delete', 'project', p, jsonb_build_object('files', v_files, 'records', v_records));
  -- Only the keys no other row in any project still uses: a task's file kept in the archive is stored once.
  return query select k from unnest(coalesce(v_keys, '{}')) k
    where not exists (select 1 from public.source_document sd where sd.file_key = k or sd.thumbnail_key = k or k = any (sd.page_keys))
      and not exists (select 1 from public.task_attachment a where a.file_key = k)
      and not exists (select 1 from public.archive_export x where x.file_key = k);
end $$;

-- The project a job's subject belongs to, for the worker, which leaves an archived project's jobs alone.
create function app.job_on_archived_project(p_kind text, p_subject uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid;
  t record;
begin
  if p_kind = 'export_archive' then return false; end if;
  for t in select c.table_name from information_schema.columns c join information_schema.tables tb using (table_schema, table_name)
           where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE'
             and exists (select 1 from information_schema.columns i where i.table_schema = 'public' and i.table_name = c.table_name and i.column_name = 'id')
           order by c.table_name loop
    execute format('select project_id from public.%I where id = $1', t.table_name) using p_subject into v_project;
    exit when v_project is not null;
  end loop;
  if v_project is null then
    select pr.id into v_project from public.project pr where pr.id = p_subject;
  end if;
  return exists (select 1 from public.project pr where pr.id = v_project and pr.archived_at is not null);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Rules for the new tables.

alter table project_archive_event enable row level security;
alter table archive_export enable row level security;
alter table project_tombstone enable row level security;
alter table archive_write_grant enable row level security;
alter table archive_guard_exemption enable row level security;

-- Our side reads a project's archiving history; guests never.
create policy project_archive_event_select on project_archive_event for select using (
  org_id = app.org_id() and app.can_see_project(project_id) and app.org_role() <> 'guest');
-- An export is read by whoever asked for it, while they still manage the project.
create policy archive_export_select on archive_export for select using (
  org_id = app.org_id() and requested_by = app.user_id() and app.manages_project(project_id));
create policy project_tombstone_select on project_tombstone for select using (org_id = app.org_id() and app.org_role() in ('owner', 'admin'));

grant select on project_archive_event, archive_export, project_tombstone to almodeer_app;

-- Trigger functions run as their triggers fire; nobody calls them.
revoke execute on function app.plan_version_days(), app.task_attachment_day(), app.source_document_day() from public;
revoke execute on function app.project_archived(uuid), app.stage_at(uuid, timestamptz), app.file_versions(uuid), app.archive_items(uuid),
  app.require_managed_file(uuid), app.add_archive_file(uuid, jsonb), app.set_lifecycle(uuid, integer, file_lifecycle),
  app.set_file_tags(uuid, integer, text[]), app.set_file_sharing(uuid, integer, project_role[], uuid[]),
  app.set_file_details(uuid, integer, text, archive_file_kind, date, text, stage), app.set_file_thumbnail(uuid, text, text[]), app.keep_refused_source(uuid, integer, archive_file_kind, text),
  app.request_archive_export(uuid, archive_export_language), app.finish_archive_export(uuid, text, text, bigint, integer, text),
  app.archive_project(uuid, text, jsonb), app.archived_guests(uuid), app.restore_project(uuid, text, uuid[], uuid), app.set_keep_archived(smallint),
  app.archived_projects(), app.request_project_deletion(uuid, text), app.cancel_project_deletion(uuid), app.projects_to_delete(date),
  app.delete_project(uuid, date), app.job_on_archived_project(text, uuid), app.fold_tag(text), app.valid_tags(text[]) from public;
grant execute on function app.project_archived(uuid), app.stage_at(uuid, timestamptz), app.file_versions(uuid), app.archive_items(uuid),
  app.add_archive_file(uuid, jsonb), app.set_lifecycle(uuid, integer, file_lifecycle),
  app.set_file_tags(uuid, integer, text[]), app.set_file_sharing(uuid, integer, project_role[], uuid[]),
  app.set_file_details(uuid, integer, text, archive_file_kind, date, text, stage), app.set_file_thumbnail(uuid, text, text[]), app.keep_refused_source(uuid, integer, archive_file_kind, text),
  app.request_archive_export(uuid, archive_export_language), app.finish_archive_export(uuid, text, text, bigint, integer, text),
  app.archive_project(uuid, text, jsonb), app.archived_guests(uuid), app.restore_project(uuid, text, uuid[], uuid), app.set_keep_archived(smallint),
  app.archived_projects(), app.request_project_deletion(uuid, text), app.cancel_project_deletion(uuid), app.projects_to_delete(date),
  app.delete_project(uuid, date), app.job_on_archived_project(text, uuid), app.fold_tag(text), app.valid_tags(text[]) to almodeer_app;
