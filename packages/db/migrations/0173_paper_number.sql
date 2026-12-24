-- A change request goes by one number everywhere: its own in the change log, which its paper prints
-- (docs/spaces-and-registers.md section 6.5; decision E169).
--
-- `outgoing.sequence` counts the papers of one kind in a project. A request decided in scope, or sent back
-- with a question, takes a number in the log and no paper, so the two counts drift apart: the archive, the
-- closure pack and a client's shelf then named request 32 "CR-27", which in the log is another request.
-- Every reader below names the paper by the number it prints. A payment request and a report keep their own
-- count, which is the number they print. No table changes, and each function keeps its signature and rules.

create function app.paper_number(p_kind outgoing_kind, p_content jsonb, p_sequence integer) returns integer
language sql immutable parallel safe set search_path = pg_catalog, public, pg_temp as $$
  select case when p_kind = 'change_request' then coalesce((p_content->'request'->>'number')::integer, p_sequence) else p_sequence end
$$;
grant execute on function app.paper_number(outgoing_kind, jsonb, integer) to almodeer_app;

-- Documents shared with the caller (migration 0027). `sequence` is the number the paper itself carries.
create or replace function app.shared_outgoing(p_project uuid)
returns table (id uuid, kind outgoing_kind, sequence integer, title text, language document_language, to_party_id uuid, sent_on date,
  sent_by_name text, invoice_received_on date, due_on date, outcome outgoing_outcome, outcome_on date, content jsonb, clauses jsonb,
  recipients jsonb, report_kind report_kind, audience report_audience, period_from date, period_to date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.id, o.kind, app.paper_number(o.kind, o.content, o.sequence), o.title, o.language, o.to_party_id, o.sent_on,
    (select u.name from public.app_user u where u.id = o.sent_by), o.invoice_received_on, o.due_on,
    o.outcome, o.outcome_on, o.content #- '{basis,instalment}' #- '{due,term}',
    (select coalesce(jsonb_object_agg(c.id, p.clause_ref), '{}'::jsonb)
     from public.citation c join public.passage p on p.id = c.passage_id
     where c.org_id = o.org_id and c.project_id = o.project_id
       and c.id::text in (select app.outgoing_citation_ids(o.content))),
    o.recipients, r.kind, r.audience, o.period_from, o.period_to
  from public.outgoing o left join public.report r on r.outgoing_id = o.id
  where o.project_id = p_project and o.org_id = app.org_id() and o.status = 'sent'
    and ((app.org_role() <> 'guest' and app.project_role(p_project) = any (o.shared_with_roles))
         or app.guest_party(p_project) = o.to_party_id)
  order by o.kind, o.sequence
$$;

-- Project memory (migration 0114).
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
    select 'outgoing', o.id, null, o.title, app.jsonb_strings(o.content), app.paper_number(o.kind, o.content, o.sequence)::text, o.status::text, o.kind::text,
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

-- The archive's index (migration 0114).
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
  select 'outgoing', o.id, o.title, o.kind::text, app.paper_number(o.kind, o.content, o.sequence)::text,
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

-- What an item of a closure pack is (migration 0108). For the pack's own functions only, as it was.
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
      o.title, null::text, o.kind::text, app.paper_number(o.kind, o.content, o.sequence)::text, null::integer, null::integer,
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

-- "Not heard yet" (migration 0104).
create or replace function app.not_heard(p_project uuid)
returns table (kind text, record_id uuid, party_id uuid, facts jsonb)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp
begin atomic
  -- Unfinished tasks with owners: the latest check-in by any of them, and whose side they are on.
  select 'commitment', t.id, (select pe.party_id from public.task_assignment a join public.person pe on pe.id = a.person_id
                              join public.party pa on pa.id = pe.party_id
                              where a.task_id = t.id and pa.kind <> 'internal' order by a.created_at limit 1),
    jsonb_build_object('name', t.name,
      'owners', (select jsonb_agg(jsonb_build_object('personId', pe.id, 'ourSide', pa.kind = 'internal', 'hasAccount', pe.user_id is not null) order by a.created_at)
                 from public.task_assignment a join public.person pe on pe.id = a.person_id join public.party pa on pa.id = pe.party_id where a.task_id = t.id),
      'lastCheckin', (select max(c.checked_on) from public.commitment_checkin c join public.task_assignment a on a.task_id = c.task_id and a.person_id = c.person_id
                      where c.task_id = t.id))
  from public.plan_task t
  where t.project_id = p_project and app.manages_project(p_project) and t.percent_complete < 100
    and exists (select 1 from public.task_assignment a where a.task_id = t.id)
    and not exists (select 1 from public.plan_task ch where ch.parent_id = t.id)
  union all
  -- Each party outside our organisation, and the last word recorded from it: a check-in by any of its
  -- people, an acceptance or defect list, an outcome on a document sent to it, a request from it.
  select 'party', pa.id, pa.id,
    jsonb_build_object('name', pa.name, 'partyKind', pa.kind::text, 'lastWord', (select max(w.on_day) from (
        select c.checked_on as on_day from public.commitment_checkin c join public.person pe on pe.id = c.person_id where pe.party_id = pa.id
        union all select coalesce(ac.accepted_on, ac.defects_on) from public.acceptance ac where ac.party_id = pa.id and ac.status in ('accepted', 'defects')
        union all select o.outcome_on from public.outgoing o where o.to_party_id = pa.id and o.outcome_on is not null
        union all select cr.received_on from public.change_request cr join public.person pe on pe.id = cr.from_person_id where pe.party_id = pa.id) w))
  from public.party pa
  where pa.project_id = p_project and app.manages_project(p_project) and pa.kind in ('client', 'vendor')
  union all
  -- Deliveries with a party for review, and whether the contract counts its silence as accepting.
  select 'review', ac.id, ac.party_id,
    jsonb_build_object('taskId', ac.task_id, 'taskName', t.name, 'partyName', pa.name, 'deliveredOn', ac.delivered_on, 'reviewDue', ac.review_due,
      'silenceAccepts', coalesce(r.on_silence = 'deemed_accepted', false), 'silenceClause', r.silence_fact_label)
  from public.acceptance ac join public.plan_task t on t.id = ac.task_id join public.party pa on pa.id = ac.party_id
  left join public.due_rule r on r.id = ac.review_rule_id
  where ac.project_id = p_project and app.manages_project(p_project) and ac.status = 'delivered' and ac.review_due is not null
  union all
  -- Documents sent that ask for an answer and have none recorded.
  select 'reply', o.id, o.to_party_id,
    jsonb_build_object('documentKind', o.kind::text, 'sequence', app.paper_number(o.kind, o.content, o.sequence), 'title', o.title, 'sentOn', o.sent_on, 'dueOn', o.due_on)
  from public.outgoing o
  where o.project_id = p_project and app.manages_project(p_project) and o.status = 'sent' and o.outcome is null
    and o.kind::text in ('payment_request', 'change_request')
  union all
  -- Questions put to the sponsor and not yet decided, dated by the project's day they were raised: the
  -- time they were asked is the clock's, which a pinned day does not move.
  select 'reply', d.id, null::uuid,
    jsonb_build_object('documentKind', 'question', 'title', d.question, 'sentOn', d.raised_on, 'dueOn', d.decide_by)
  from public.decision d
  where d.project_id = p_project and app.manages_project(p_project) and d.status = 'open' and d.asked_at is not null
  union all
  -- Open dependencies and risks, with the last word recorded on each.
  select e.kind::text, e.id, null::uuid,
    jsonb_build_object('title', e.title, 'neededBy', e.fields->>'neededBy', 'reviewOn', e.review_on, 'lastReviewedOn', e.last_reviewed_on,
      'raisedOn', e.raised_on, 'owner', case when e.owner_person_id is null then null else (
        select jsonb_build_object('personId', pe.id, 'partyId', pe.party_id, 'ourSide', pa.kind = 'internal', 'hasAccount', pe.user_id is not null)
        from public.person pe join public.party pa on pa.id = pe.party_id where pe.id = e.owner_person_id) end)
  from public.register_entry e
  where e.project_id = p_project and app.manages_project(p_project) and e.state = 'confirmed' and e.status = 'open'
    and e.kind in ('dependency', 'risk')
  union all
  -- The answers given, the latest last, with the state of a message prepared.
  select 'answer', n.id, null::uuid,
    jsonb_build_object('lineKey', n.line_key, 'answer', n.answer, 'note', n.note, 'answeredOn', n.answered_on, 'quietUntil', n.quiet_until,
      'recordOn', n.record_on, 'askedOwners', n.asked_person_ids is not null, 'outgoingId', n.outgoing_id,
      'outgoingStatus', o.status::text, 'sentOn', o.sent_on, 'answeredAt', n.answered_at)
  from public.not_heard_answer n left join public.outgoing o on o.id = n.outgoing_id
  where n.project_id = p_project and app.manages_project(p_project);
end;
