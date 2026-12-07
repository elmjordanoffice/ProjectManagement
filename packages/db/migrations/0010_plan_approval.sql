-- The plan set: approving while someone edits, and the second opinion checked against its sources.
--
-- app.approve_plan read the version's row version without locking the row. An edit that had not
-- committed yet, or that committed between that read and the approving update, then passed the
-- check: the approving update waited for the edit and approved the edited text, which the project
-- manager never saw and the second opinion never reviewed. The version is now locked before its row
-- version is checked, so an edit in flight is waited for and then refused as 'version_conflict', and
-- the approving update itself names the row version that was checked.
--
-- A point of the second opinion now keeps the numbers and dates Deputy wrote in it that neither its
-- sources nor the plan it reviewed contain, so the manager is asked to check them, as the kickoff
-- drafts already do.

create or replace function app.approve_plan(p_version uuid, p_row_version integer, p_without_review boolean) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v record;
  latest record;
  open_points integer;
  v_doc_version integer;
begin
  select pv.project_id, pv.document_id into v
  from public.plan_version pv where pv.id = p_version and pv.org_id = app.org_id();
  if v.project_id is null or not app.manages_project(v.project_id) then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(v.project_id) then
    raise exception 'only the project manager approves plans' using errcode = '42501';
  end if;
  -- Locked in the order drafting takes them, the plan and then its version, so the two cannot
  -- deadlock. Waiting here is the point: a new draft or an edit that holds either lock commits
  -- first, and the row version checked below then shows whether the manager saw it.
  perform 1 from public.plan_document d where d.id = v.document_id for update;
  select pv.id, pv.org_id, pv.project_id, pv.document_id, pv.status, pv.version into v
  from public.plan_version pv where pv.id = p_version
  for update;
  if v.status <> 'draft' then
    raise exception 'only a draft is approved' using errcode = '22023';
  end if;
  if v.version <> p_row_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  select r.id, r.status into latest from public.plan_run r
  where r.plan_version_id = v.id and r.kind = 'challenge' order by r.created_at desc, r.id desc limit 1;
  if latest.id is null then
    if not coalesce(p_without_review, false) then
      raise exception 'review_missing' using errcode = '22023';
    end if;
  else
    if latest.status in ('queued', 'running') then
      raise exception 'review_running' using errcode = '22023';
    end if;
    select count(*) into open_points from public.plan_challenge c where c.run_id = latest.id and c.response = 'open';
    if open_points > 0 then
      raise exception 'review_open' using errcode = '22023', detail = open_points::text;
    end if;
  end if;
  update public.plan_version set status = 'superseded', updated_at = now()
  where document_id = v.document_id and status = 'approved';
  update public.plan_version set status = 'approved', approved_by = app.user_id(), approved_at = now(), updated_at = now(), version = version + 1
  where id = v.id and version = p_row_version and status = 'draft';
  if not found then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  update public.plan_document set approved_version_id = v.id, current_version_id = v.id, updated_at = now(), version = version + 1
  where id = v.document_id
  returning version into v_doc_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), v.org_id, v.project_id, app.user_id(), 'plan.approve', 'plan_version', v.id,
    jsonb_build_object('document', v.document_id, 'reviewed', latest.id is not null));
  return v_doc_version;
end $$;

-- Numbers and dates in a point of Deputy's that its sources and the reviewed plan do not contain.
alter table plan_challenge
  add column unverified jsonb not null default '[]'
    check (jsonb_typeof(unverified) = 'array' and jsonb_array_length(unverified) <= 20 and octet_length(unverified::text) <= 1000);
