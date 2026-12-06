-- Reading the documents: jobs that outlive their lease, and decisions carried into a new reading.
--
-- A worker took a 20-minute lease on a job once and never renewed it, so a reading that ran longer
-- was handed to a second worker while the first was still working, and both stored the same facts.
-- A worker now renews its lease while the job runs (app.renew_job), and only the worker that holds
-- the job can end it (app.finish_job): a claim is named by its attempt number, which every claim
-- raises, so a worker whose job was claimed again changes nothing. Each reading step is also
-- committed only once (apps/server/src/pipeline.ts, commitStep).
--
-- The PM's decisions on the previous reading are now carried into a new one as it finishes, rather
-- than when its facts are first stored, so decisions made while it ran are kept
-- (apps/server/src/pipeline.ts, carryReviews). Those updates copy decisions the audit trail already
-- holds, so they are not audited again: a fact of a reading that has not finished is not audited.
-- No one can review such a fact; the server takes decisions only on the latest finished reading.
--
-- A file whose processing failed can be added again (apps/server/src/uploads.ts), which brings the
-- failed document back rather than inserting a new one. That is an upload too, by whoever added it
-- again, so it is audited like one.

create function app.renew_job(p_job uuid, p_attempts integer, p_lease_seconds integer)
returns boolean
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  with renewed as (
    update public.job
    set locked_until = now() + make_interval(secs => p_lease_seconds), updated_at = now()
    where id = p_job and attempts = p_attempts and status = 'running'
    returning 1)
  select exists (select 1 from renewed)
$$;

-- Ends a job: done, failed for good, or back in the queue after a delay. Returns whether the worker
-- still held it.
drop function app.finish_job(uuid, text, text, integer);
create function app.finish_job(p_job uuid, p_attempts integer, p_outcome text, p_error text, p_retry_seconds integer)
returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if p_outcome not in ('done', 'failed', 'retry') then raise exception 'bad outcome' using errcode = '22023'; end if;
  update public.job
  set status = case p_outcome when 'retry' then 'queued'::job_status else p_outcome::job_status end,
      last_error = p_error,
      run_after = case p_outcome when 'retry' then now() + make_interval(secs => coalesce(p_retry_seconds, 30)) else run_after end,
      locked_until = null,
      updated_at = now()
  where id = p_job and attempts = p_attempts and status = 'running';
  return found;
end $$;

-- As in 0003, with the fact of an unfinished reading left out and a failed file added again audited.
create or replace function app.audit_reading() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  action text;
  details jsonb := '{}';
begin
  if tg_table_name = 'source_document' then
    action := 'source_document.upload';
    details := jsonb_build_object('kind', new.kind, 'size', new.file_size);
    if tg_op = 'UPDATE' then details := details || jsonb_build_object('again', true); end if;
  elsif tg_table_name = 'extraction_run' then
    action := 'extraction_run.start';
    details := jsonb_build_object('documents', cardinality(new.document_ids));
  elsif tg_table_name = 'contract_item' then
    if tg_op = 'INSERT' then
      if new.origin <> 'manual' then return null; end if;
      action := 'contract_item.add';
    elsif new.run_id is not null and not exists (select 1 from public.extraction_run r where r.id = new.run_id and r.status = 'succeeded') then
      return null;
    elsif new.review_status is distinct from old.review_status or new.fields is distinct from old.fields then
      action := 'contract_item.' || case new.review_status when 'proposed' then 'reopen' when 'confirmed' then 'confirm' when 'corrected' then 'correct' else 'reject' end;
      details := jsonb_build_object('kind', new.kind, 'previous', old.review_status);
    else
      return null;
    end if;
  elsif tg_table_name = 'finding' then
    if new.status is not distinct from old.status then return null; end if;
    action := 'finding.' || case new.status when 'open' then 'reopen' when 'resolved' then 'resolve' else 'dismiss' end;
  elsif tg_table_name = 'question' then
    if new.status is not distinct from old.status then return null; end if;
    action := 'question.' || case new.status when 'open' then 'reopen' when 'answered' then 'answer' else 'dismiss' end;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), new.org_id, new.project_id, app.user_id(), action, tg_table_name, new.id, details);
  return null;
end $$;

create trigger source_document_again_audit after update of status on source_document
  for each row when (old.status = 'failed' and new.status = 'uploaded') execute function app.audit_reading();

revoke execute on function app.renew_job(uuid, integer, integer), app.finish_job(uuid, integer, text, text, integer) from public;
grant execute on function app.renew_job(uuid, integer, integer), app.finish_job(uuid, integer, text, text, integer) to almodeer_app;
