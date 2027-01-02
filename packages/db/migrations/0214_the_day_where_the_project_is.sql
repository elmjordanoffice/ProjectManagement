-- The day of a time that was kept, where the project is (docs/architecture.md section 3.19). Three functions read it as the day in UTC, so
-- something approved or added after midnight in Riyadh and before three o'clock stood on the day before.

-- The day a moment fell on where the project is. It runs as its caller: for whoever may not read the project there is none.
create function app.day_in_project(p uuid, p_at timestamptz) returns date
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  select (p_at at time zone pr.time_zone)::date from public.project pr where pr.id = p
$$;
revoke all on function app.day_in_project(uuid, timestamptz) from public;
grant execute on function app.day_in_project(uuid, timestamptz) to almodeer_app;

-- The archive's index (migration 0173).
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
    coalesce(d.lifecycle_on, d.dated_on, d.added_on, app.day_in_project(p, d.created_at)),
    v.number, v.total,
    d.tags, (select u.name from public.app_user u where u.id = d.uploaded_by), coalesce(d.added_on, app.day_in_project(p, d.created_at)),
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
    coalesce(case when v.status = 'superseded' then v.replaced_on end, v.approved_on, app.day_in_project(p, v.approved_at), app.day_in_project(p, v.created_at)),
    v.number, (select count(*)::integer from public.plan_version w where w.document_id = v.document_id),
    '{}'::text[], (select u.name from public.app_user u where u.id = coalesce(v.approved_by, v.created_by)), coalesce(v.approved_on, app.day_in_project(p, v.created_at)),
    'content', 'text', null, null, null::uuid, null, pd.id, false, null, null, v.created_at
  from public.plan_version v join public.plan_document pd on pd.id = v.document_id
  where v.project_id = p
  union all
  -- Outgoing documents: every one for the managers, as outgoing's policy reads them.
  select 'outgoing', o.id, o.title, o.kind::text, app.paper_number(o.kind, o.content, o.sequence)::text,
    app.stage_at(p, coalesce(o.sent_at, o.approved_at, o.created_at)),
    case when o.outcome = 'signed' then 'signed' when o.status = 'sent' then 'sent' else o.status::text end,
    coalesce(case when o.outcome = 'signed' then o.outcome_on end, o.sent_on, app.day_in_project(p, o.approved_at), app.day_in_project(p, o.created_at)),
    null, null, '{}'::text[], (select u.name from public.app_user u where u.id = coalesce(o.sent_by, o.approved_by, o.created_by)), app.day_in_project(p, o.created_at),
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
    app.stage_at(p, a.created_at), 'on_task', coalesce(a.added_on, app.day_in_project(p, a.created_at)), null, null, '{}'::text[],
    (select u.name from public.app_user u where u.id = a.uploaded_by), coalesce(a.added_on, app.day_in_project(p, a.created_at)),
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

-- What an item of a closure pack is (migration 0173).
create or replace function app.pack_item_facts(p_project uuid, p_party uuid, p_type text, p_id uuid)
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
      coalesce(d.lifecycle::text, 'received'), coalesce(d.lifecycle_on, d.dated_on, d.added_on, app.day_in_project(p_project, d.created_at)),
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
      coalesce(case when v.status = 'superseded' then v.replaced_on end, v.approved_on, app.day_in_project(p_project, v.approved_at), app.day_in_project(p_project, v.created_at)),
      false,
      v.status in ('approved', 'superseded') and pd.kind::text <> 'stakeholders',
      v.status = 'approved',
      null::text, null::text, null::text
    from public.plan_version v join public.plan_document pd on pd.id = v.document_id
    where v.id = p_id and v.project_id = p_project;
  elsif p_type = 'outgoing' then
    return query
    select (select a.content_hash::text from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1),
      o.title, null::text, o.kind::text, app.paper_number(o.kind, o.content, o.sequence)::text, null::integer, null::integer,
      case when o.outcome = 'signed' then 'signed' when o.status = 'sent' then 'sent' else o.status::text end,
      coalesce(case when o.outcome = 'signed' then o.outcome_on end, o.sent_on, app.day_in_project(p_project, o.approved_at), app.day_in_project(p_project, o.created_at)),
      o.to_party_id is not distinct from p_party and o.status = 'sent',
      o.status = 'sent' and o.kind::text <> 'closure_pack'
        and (select a.content_hash from public.outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1) = o.content_hash,
      true,
      null::text, null::text, null::text
    from public.outgoing o where o.id = p_id and o.project_id = p_project;
  end if;
end $$;

-- The days of a plan's version that is written as already approved or replaced (migration 0082).
create or replace function app.plan_version_days() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    new.approved_on := coalesce(new.approved_on, case when tg_op = 'INSERT' and new.approved_at is not null then app.day_in_project(new.project_id, new.approved_at) else app.project_day(new.project_id) end);
  end if;
  if new.status = 'superseded' and (tg_op = 'INSERT' or old.status is distinct from 'superseded') then
    new.replaced_on := coalesce(new.replaced_on, case when tg_op = 'INSERT' then app.day_in_project(new.project_id, new.updated_at) else app.project_day(new.project_id) end);
  end if;
  return new;
end $$;
