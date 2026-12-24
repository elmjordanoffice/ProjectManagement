-- A reading that stops keeps what it found. Deputy reads in three steps: the facts, then what contradicts itself or is
-- missing, then the questions. When a project's first reading stops after its facts were found, those facts stand: the
-- reading ends as `succeeded`, `step` names the step it never finished, and `error_code` why (apps/server/src/pipeline.ts,
-- failRun). `continues` is the reading of the same files that a new one goes on from: it starts with that one's facts, at
-- the step where it stopped, so no step is paid for twice (apps/server/src/reading/shared.ts, queueReading).
alter table extraction_run add column continues uuid,
  add constraint extraction_run_continues_fkey foreign key (org_id, continues) references extraction_run(org_id, id);

-- The facts of a project's first reading can be checked as soon as they are found, while the rest of it runs, so a
-- decision on them is audited like any other. What an unfinished reading copies from the one before it still isn't: the
-- trail already holds it, and the reading says so for as long as it copies (app.carrying). The rest is as in 0008.
create or replace function app.audit_reading() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  action text;
  details jsonb := '{}';
  -- A decision copied into a reading that has not finished.
  carried boolean := tg_table_name in ('contract_item', 'finding') and current_setting('app.carrying', true) = 'on';
begin
  -- In a step of its own: a file or a reading that comes through here belongs to no run.
  if carried then
    if new.run_id is not null and not exists (select 1 from public.extraction_run r where r.id = new.run_id and r.status = 'succeeded') then
      return null;
    end if;
  end if;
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
