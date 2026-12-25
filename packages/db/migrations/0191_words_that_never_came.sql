-- How a run of Deputy's for the words a report or a closure pack opens with ended, where it ended without them
-- (docs/architecture.md section 4.2).
--
-- Every run writes its row of What Deputy did as the person who asked (assistant_action_insert, migration 0013). Somebody who was
-- taken off the project while their run waited can neither read the draft nor write about it, so such a run ended with nothing
-- said of it, and the managers who are there were told that Deputy had written the words.

-- Writes the row of a run that ended without words, whoever asked for it: once for a run, and only for the worker that holds it,
-- which acts for nobody and names the run by its attempt, as app.finish_job has it. `r`: error, model, promptVersion, inputKey and
-- usage, as every run's row has them. How each language's words stood when Deputy was asked is kept with it, as fingerprints, never
-- as words, so words that a person wrote since are known to be newer than the try.
create function app.log_unwritten_words(p_job uuid, p_attempts integer, r jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  j public.job;
  v_project uuid;
begin
  select * into j from public.job
  where id = p_job and attempts = p_attempts and status = 'running' and kind in ('draft_report', 'draft_handover_letter') and app.user_id() is null;
  if j.id is null then raise exception 'job not found' using errcode = 'P0002'; end if;
  select o.project_id into v_project from public.outgoing o where o.id = j.subject_id and o.org_id = j.org_id;
  -- Its report or pack is gone with its project.
  if v_project is null then return; end if;
  insert into public.assistant_action (id, org_id, project_id, job_id, task, subject_type, subject_id, requested_by, model, prompt_version, input_key, status, error,
    input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, proposal)
  values (app.uuidv7(), j.org_id, v_project, j.id, j.kind, 'outgoing', j.subject_id, j.requested_by, left(r->>'model', 100), left(r->>'promptVersion', 100), r->>'inputKey',
    'failed', r->>'error',
    coalesce((r->'usage'->>'inputTokens')::integer, 0), coalesce((r->'usage'->>'outputTokens')::integer, 0),
    coalesce((r->'usage'->>'cacheReadTokens')::integer, 0), coalesce((r->'usage'->>'cacheWriteTokens')::integer, 0),
    (select jsonb_object_agg(w.key, jsonb_build_object('asked', w.value)) from jsonb_each(coalesce(j.payload->'words', j.payload->'letters', '{}')) w))
  on conflict (job_id) do nothing;
end $$;
revoke execute on function app.log_unwritten_words(uuid, integer, jsonb) from public;
grant execute on function app.log_unwritten_words(uuid, integer, jsonb) to almodeer_app;
