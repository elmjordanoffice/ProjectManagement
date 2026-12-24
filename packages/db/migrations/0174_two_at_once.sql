-- Two people at once (docs/architecture.md section 4.2), from the review of 24 December 2026.
--
-- - A file of the archive takes one new version. The old file is held while the new one is added, so of two
--   versions added in the same moment the second is refused as `alreadyReplaced`, and one history stays one line.
-- - Closing a sprint moves its unfinished work to the sprint the person was shown, named by its id, and to no
--   other: when that one was cancelled or moved meanwhile, the close is refused and asked again.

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
    select * into v_old from public.source_document sd where sd.id = (f->>'supersedes')::uuid and sd.project_id = p_project and sd.purpose = 'archive' for update;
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

drop function app.close_sprint(uuid, integer, jsonb, date);
create function app.close_sprint(p_sprint uuid, p_version integer, p_choices jsonb, p_next uuid, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  x public.sprint;
  c record;
  v_next uuid;
  v_version integer;
begin
  select * into x from public.sprint where id = p_sprint and org_id = app.org_id() for update;
  if x.id is null or not app.sees_plan(x.project_id) then raise exception 'sprint not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(x.project_id) then raise exception 'only the managers and the team lead close a sprint' using errcode = '42501'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if x.state <> 'active' then raise exception 'notActive' using errcode = '22023'; end if;
  if p_today < x.ends_on then raise exception 'notEnded' using errcode = '22023'; end if;
  if x.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  perform 1 from public.plan_task t where t.sprint_id = x.id for update;
  if jsonb_typeof(coalesce(p_choices, '{}')) <> 'object'
     or exists (select 1 from jsonb_each_text(coalesce(p_choices, '{}')) e where e.value not in ('next', 'backlog'))
     or (select coalesce(array_agg(t.id::text order by t.id::text), '{}') from public.plan_task t
         where t.sprint_id = x.id and t.backlog_rank is not null and t.status <> 'done')
        is distinct from (select coalesce(array_agg(k order by k), '{}') from jsonb_object_keys(coalesce(p_choices, '{}')) k) then
    raise exception 'choicesDontMatch' using errcode = '22023', detail = 'Each unfinished item goes to the next sprint or back to the backlog.';
  end if;
  if exists (select 1 from jsonb_each_text(p_choices) e where e.value = 'next') then
    if p_next is null then raise exception 'noNextSprint' using errcode = '22023'; end if;
    -- The sprint the person was shown, held as it is until the items are in it: one cancelled or moved meanwhile is not replaced by another unseen.
    select y.id into v_next from public.sprint y
    where y.id = p_next and y.project_id = x.project_id and y.state = 'planned' and y.starts_on > x.ends_on for share;
    if v_next is null then raise exception 'version_conflict' using errcode = '40001'; end if;
  end if;
  perform set_config('app.today', p_today::text, true);
  select * into c from app.sprint_counts(x.id, true);
  perform set_config('app.item_cause', 'close', true);
  update public.plan_task t
  set sprint_id = case p_choices->>t.id::text when 'next' then v_next end, updated_at = now(), version = t.version + 1
  where t.sprint_id = x.id and t.backlog_rank is not null and t.status <> 'done';
  perform set_config('app.item_cause', '', true);
  update public.sprint
  set state = 'closed', closed_by = app.user_id(), closed_at = now(), closed_on = p_today,
      done_items = c.items, done_points = c.points, done_unestimated = c.unestimated
  where id = x.id returning version into v_version;
  return v_version;
end $$;
grant execute on function app.close_sprint(uuid, integer, jsonb, uuid, date) to almodeer_app;
