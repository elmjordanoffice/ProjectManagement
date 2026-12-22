-- Step 3g-a's tracks joined: the conversation (0112) and the records it becomes (0113) meet project memory,
-- the archive and the deletion of a project (docs/conversation.md sections 7 and 18; decision E158;
-- docs/architecture.md section 3.19.3). It adds one column and no table, and widens four functions; each
-- keeps its signature and every rule it had.
--
-- - Project memory, and with it the search across all a person's projects, finds messages by their words and
--   by the names of the files they carry, for the people who read their channel, and tells no one else that
--   there is anything to find. No filter, order or group is by person.
-- - Files sent in the conversation join the archive's index as `conversation_file`, for its readers alone.
-- - A manager who reads the conversation keeps a file of it in the archive as an archive file of its own. That
--   the two are the same file is written on the conversation's side, `message_file.kept_as`, and nowhere on the
--   archive's: a file kept there can be shared with the sponsor or a client, who read its whole row, and
--   nothing in it may tell them that it came from a conversation they do not read. For the same reason the
--   audit trail, which owners and admins read, says that a file was added and not where from.
-- - Deleting a project counts the conversation's files with the project's others. Its rows and its stored files
--   already go by the lists each table is in.

alter table message_file
  -- The file of the archive this one was kept as. It outlives the message, and the message outlives it.
  add column kept_as uuid,
  add constraint message_file_kept_sent check (kept_as is null or message_id is not null),
  add constraint message_file_kept_as_fk foreign key (org_id, kept_as) references source_document(org_id, id) on delete set null (kept_as);
create index message_file_kept_as_idx on message_file(kept_as) where kept_as is not null;

-- ---------------------------------------------------------------------------------------------
-- Project memory (migration 0023), with messages, 20 at most like every other kind. It runs as the caller.

create or replace function app.search_memory(p_project uuid, p_words text)
returns table (kind text, id uuid, ref_id uuid, title text, body text, label text, state text, sub text, rank real)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  with q as (select app.search_query(p_words) as q, app.manages_project(p_project) as manages),
  latest as (
    select r.id from public.extraction_run r
    where r.project_id = p_project and r.status = 'succeeded'
    order by r.finished_at desc nulls last limit 1),
  found as (
    select 'passage'::text as kind, p.id, p.document_id as ref_id, d.title, p.text as body, p.clause_ref as label, null::text as state,
      d.kind::text as sub, ts_rank(app.search_vector(coalesce(p.clause_ref, '') || ' ' || coalesce(p.heading, '') || ' ' || p.text), q.q) as rank
    from public.passage p join public.source_document d on d.id = p.document_id, q
    where d.project_id = p_project and q.q is not null
      and app.search_vector(coalesce(p.clause_ref, '') || ' ' || coalesce(p.heading, '') || ' ' || p.text) @@ q.q
    union all
    select 'comment', c.id, c.task_id, t.name, c.body, null, null, (c.created_at at time zone pr.time_zone)::date::text,
      ts_rank(app.search_vector(c.body), q.q)
    from public.task_comment c join public.plan_task t on t.id = c.task_id join public.project pr on pr.id = c.project_id, q
    where c.project_id = p_project and q.q is not null and app.search_vector(c.body) @@ q.q
    union all
    select 'finding', f.id, f.run_id, f.title, f.explanation, null, f.status::text, f.kind::text,
      ts_rank(app.search_vector(f.title || ' ' || f.explanation), q.q)
    from public.finding f, q
    where f.project_id = p_project and f.run_id = (select id from latest) and q.q is not null
      and app.search_vector(f.title || ' ' || f.explanation) @@ q.q
    union all
    select 'decision', dc.id, dc.change_request_id, dc.question, concat_ws(' ', dc.context, dc.reason, dc.outcome_note), null, dc.status, dc.kind,
      ts_rank(app.search_vector(dc.question || ' ' || coalesce(dc.context, '') || ' ' || coalesce(dc.reason, '') || ' ' || coalesce(dc.outcome_note, '') || ' '
        || app.jsonb_strings(dc.options)), q.q)
    from public.decision dc, q
    where dc.project_id = p_project and q.q is not null
      and app.search_vector(dc.question || ' ' || coalesce(dc.context, '') || ' ' || coalesce(dc.reason, '') || ' ' || coalesce(dc.outcome_note, '') || ' '
        || app.jsonb_strings(dc.options)) @@ q.q
    union all
    select 'change_request', cr.id, null, cr.request, cr.request, cr.number::text, null, cr.origin, ts_rank(app.search_vector(cr.request), q.q)
    from public.change_request cr, q
    where cr.project_id = p_project and q.q is not null and app.search_vector(cr.request) @@ q.q
    union all
    select 'outgoing', o.id, null, o.title, app.jsonb_strings(o.content), o.sequence::text, o.status::text, o.kind::text,
      ts_rank(app.search_vector(o.title || ' ' || app.jsonb_strings(o.content)), q.q)
    from public.outgoing o, q
    where o.project_id = p_project and q.manages and o.status <> 'cancelled' and q.q is not null
      and app.search_vector(o.title || ' ' || app.jsonb_strings(o.content)) @@ q.q
    union all
    select 'outgoing', s.id, null, s.title, app.jsonb_strings(s.content), s.sequence::text, 'sent', s.kind::text,
      ts_rank(app.search_vector(s.title || ' ' || app.jsonb_strings(s.content)), q.q)
    from q, app.shared_outgoing(p_project) s
    where not q.manages and q.q is not null and app.search_vector(s.title || ' ' || app.jsonb_strings(s.content)) @@ q.q
    union all
    select 'entry', e.id, null, e.title, concat_ws(' ', e.description, e.note, app.jsonb_strings(e.fields)), e.number::text, e.state::text, e.kind::text,
      ts_rank(app.search_vector(e.title || ' ' || coalesce(e.description, '') || ' ' || coalesce(e.note, '') || ' ' || app.jsonb_strings(e.fields)), q.q)
    from public.register_entry e, q
    where e.project_id = p_project and e.state <> 'set_aside' and q.q is not null
      and app.search_vector(e.title || ' ' || coalesce(e.description, '') || ' ' || coalesce(e.note, '') || ' ' || app.jsonb_strings(e.fields)) @@ q.q
    union all
    select 'stakeholder', s.id, s.person_id, coalesce(pe.name, s.group_name), s.role, pa.name, s.state::text, null,
      ts_rank(app.search_vector(concat_ws(' ', pe.name, s.group_name, s.role, pa.name)), q.q)
    from public.stakeholder s join public.party pa on pa.id = s.party_id left join public.person pe on pe.id = s.person_id, q
    where s.project_id = p_project and q.manages and s.state <> 'set_aside' and q.q is not null
      and app.search_vector(concat_ws(' ', pe.name, s.group_name, s.role, pa.name)) @@ q.q
    union all
    select 'stakeholder', s.id, s.person_id, s.name, s.role, s.party_name, 'confirmed', null,
      ts_rank(app.search_vector(concat_ws(' ', s.name, s.role, s.party_name)), q.q)
    from q, app.shared_stakeholders(p_project) s
    where not q.manages and q.q is not null and app.search_vector(concat_ws(' ', s.name, s.role, s.party_name)) @@ q.q
    union all
    -- Messages of the channels the caller reads, by their words or by the name of a file they carry. What app.search_messages finds, which asks
    -- first which channels those are, and read again under the message's own rule. A message found both ways is one result, of its words. Its label
    -- says who said it. Its title is the file's name and never that: equal results stand by title, and nothing here stands by person. A record it
    -- names is "…".
    select 'message', m.id, m.channel_id, coalesce(f.file_name, ''), replace(m.words, chr(65532), '…'),
      coalesce((select pe.name from public.person pe where pe.id = m.said_by_person_id), (select u.name from public.app_user u where u.id = m.author_id)),
      null, m.on_day::text, s.rank
    from (select distinct on (x.message_id) x.message_id, x.file_id, x.rank from app.search_messages(p_project, p_words) x order by x.message_id, x.file_id nulls first) s
      join public.message m on m.id = s.message_id left join public.message_file f on f.id = s.file_id),
  ranked as (select f.*, row_number() over (partition by f.kind order by f.rank desc, f.title, f.id) as n from found f)
  select r.kind, r.id, r.ref_id, r.title, left(r.body, 4000), r.label, r.state, r.sub, r.rank
  from ranked r where r.n <= 20
  order by array_position(array['entry', 'decision', 'stakeholder', 'change_request', 'passage', 'finding', 'comment', 'outgoing', 'message'], r.kind), r.rank desc, r.title, r.id
$$;

-- ---------------------------------------------------------------------------------------------
-- The archive's index (migration 0082), with the conversation's files.

create or replace function app.archive_items(p uuid)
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
  union all
  -- Files sent in the project's conversation, as message_file's own policy reads them: for its readers alone, from the moment the message is sent
  -- until it is removed, unless the reader finds the same file kept in the archive. Each opens at its message, which names who sent it; the index
  -- does not, so the Files view's "Added by" never lists what one person sent there.
  select 'conversation_file', f.id, f.file_name, f.kind, null,
    app.stage_at(p, m.saved_at), 'in_conversation', m.on_day, null, null, '{}'::text[], null, m.on_day,
    'content', 'none', f.content_type, f.file_size::bigint, null::uuid, null, m.id, f.thumbnail_key is not null, null, f.file_name, m.saved_at
  from public.message_file f join public.message m on m.id = f.message_id
  where f.project_id = p and not exists (select 1 from public.source_document k where k.id = f.kept_as)
$$;

-- ---------------------------------------------------------------------------------------------
-- Adding a file to the archive (migration 0098), one sent in the conversation among them.

create or replace function app.add_archive_file(p_project uuid, f jsonb) returns uuid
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
  v_message_file uuid := nullif(f->>'fromMessageFile', '')::uuid;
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
  -- Shared only with the project's own parties, as app.set_file_sharing checks.
  if exists (select 1 from unnest(v_parties) x where not exists (select 1 from public.party pa where pa.id = x and pa.project_id = p_project)) then
    raise exception 'unknownParty' using errcode = '22023';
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
  -- A file sent in a channel the caller reads: a manager who does not read it is told of none.
  if v_message_file is not null and not exists (
    select 1 from public.message_file mf where mf.id = v_message_file and mf.project_id = p_project and mf.message_id is not null and app.reads_channel(mf.channel_id)) then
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
  update public.message_file mf set kept_as = v_id where mf.id = v_message_file;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p_project, app.user_id(), 'archive.file_add', 'source_document', v_id,
    jsonb_strip_nulls(jsonb_build_object('kind', v_kind, 'lifecycle', v_lifecycle, 'supersedes', v_old.id, 'signed_copy_of', v_signed, 'from_attachment', v_attachment)));
  return v_id;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Deleting a project (migration 0098), its conversation's files counted with the rest.

create or replace function app.delete_project(p uuid, p_today date) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  last record;
  v_keys text[];
  v_files integer;
  v_records bigint := 0;
  v_n bigint;
  t record;
begin
  if app.user_id() is not null then raise exception 'only the worker deletes a project' using errcode = '42501'; end if;
  -- The row is locked before anything is checked: a restore or a cancel holding it has committed by the time
  -- this returns, and every statement after it reads what they wrote.
  select * into pr from public.project where id = p for update;
  if pr.id is null or pr.archived_at is null then raise exception 'notDue' using errcode = '22023'; end if;
  select e.event, e.delete_after, e.by_user, e.at into last from public.project_archive_event e where e.project_id = p order by e.at desc, e.id desc limit 1;
  if last.event is distinct from 'deletion_requested' or last.delete_after > coalesce(p_today, (now() at time zone pr.time_zone)::date) then
    raise exception 'notDue' using errcode = '22023';
  end if;
  v_keys := array(select distinct k from app.project_file_keys(p) k);
  select (select count(*) from public.source_document sd where sd.project_id = p) + (select count(*) from public.task_attachment a where a.project_id = p)
    + (select count(*) from public.message_file f where f.project_id = p) into v_files;
  for t in select c.table_name from information_schema.columns c join information_schema.tables tb using (table_schema, table_name)
           where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE' loop
    execute format('select count(*) from public.%I where project_id = $1', t.table_name) using p into v_n;
    v_records := v_records + v_n;
  end loop;
  insert into public.project_tombstone (id, org_id, project_id, name, code, starts_on, finishes_on, archived_at, deletion_requested_by, deletion_requested_at, files, records)
  values (app.uuidv7(), pr.org_id, pr.id, pr.name, pr.code, pr.starts_on, pr.finishes_on, pr.archived_at, last.by_user, last.at, v_files, least(v_records, 2147483647));
  perform app.open_archive_writes();
  delete from public.project where id = p;
  perform app.close_archive_writes();
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, null, null, 'project.delete', 'project', p, jsonb_build_object('files', v_files, 'records', v_records));
  -- Only the keys no row of any project or of the organisation still holds: identical bytes are stored once.
  return query select k from unnest(v_keys) k where not exists (select 1 from app.file_keys_in_use(v_keys) u where u = k);
end $$;
