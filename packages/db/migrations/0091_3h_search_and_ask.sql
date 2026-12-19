-- Step 3h-b: one search everywhere and Ask (docs/knowledge-and-archive.md sections 11 and 18;
-- docs/architecture.md sections 3.15, 4.1 and 5.5).
--
-- - app.search_everywhere(words, project) is project memory (app.search_memory, migration 0023) run
--   as the caller over every project they have a role on, or over the one project named. The
--   organisation's leaders without a role on a project find its name and its documents' titles only,
--   as they read them now. Each row says its project and whether the project is archived, so the
--   palette puts archived projects' results after the active ones and marks them.
-- - ask_question keeps the asker's question and its checked answer for seven days, for the asker
--   alone, with no exception for an admin; the sweep deletes it once it expires.
-- - What Deputy did learns `answer_question`: about the project, or for "All my projects" about the
--   organisation, with no project. Its row keeps the scope, the outcome, kept and dropped counts and
--   the sources as ids, never the question or the answer's words. Its events gain "Helpful" and
--   "Something is wrong".

-- Whether a project is archived. Step 3h-a's migration adds it, with who archived it and the trigger
-- that keeps an archived project read-only; search reads it here to mark archived projects' results.
alter table project add column if not exists archived_at timestamptz;

create function app.search_everywhere(p_words text, p_project uuid default null)
returns table (project_id uuid, project_name text, project_code text, archived boolean, kind text, id uuid, ref_id uuid,
               title text, body text, label text, state text, sub text, rank real)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  with q as (select app.search_query(p_words) as q),
  seen as (
    select pr.id, pr.name, pr.code, pr.archived_at is not null as archived, app.project_role(pr.id) is not null as on_it
    from public.project pr
    where pr.org_id = app.org_id() and (p_project is null or pr.id = p_project) and app.can_see_project(pr.id))
  select s.id, s.name, s.code, s.archived, f.kind, f.id, f.ref_id, f.title, f.body, f.label, f.state, f.sub, f.rank
  from seen s cross join lateral app.search_memory(s.id, p_words) f
  where s.on_it
  union all
  select s.id, s.name, s.code, s.archived, 'project', s.id, null, s.name, null, s.code, null, null,
    ts_rank(app.search_vector(s.name || ' ' || coalesce(s.code, '')), q.q)
  from seen s, q
  where not s.on_it and q.q is not null and app.search_vector(s.name || ' ' || coalesce(s.code, '')) @@ q.q
  union all
  select s.id, s.name, s.code, s.archived, 'document_title', d.id, null, d.title, null, null, null, d.kind::text,
    ts_rank(app.search_vector(d.title), q.q)
  from seen s join public.source_document d on d.project_id = s.id, q
  where not s.on_it and q.q is not null and app.search_vector(d.title) @@ q.q
$$;
grant execute on function app.search_everywhere(text, uuid) to almodeer_app;

-- The asker's question, kept with its checked answer for seven days.
create table ask_question (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  -- Null for "All my projects".
  project_id uuid,
  asked_by uuid not null references app_user(id) on delete cascade,
  scope text not null check (scope in ('project', 'all')),
  question text not null check (length(btrim(question)) between 1 and 500),
  language locale not null,
  state text not null default 'waiting' check (state in ('waiting', 'answered', 'not_found', 'refused', 'failed')),
  -- The checked answer as it is shown: sentences with their sources as ids, kinds and quotes, the
  -- refusal's kind, and the kept and dropped counts. Written once, by the job.
  answer jsonb check (jsonb_typeof(answer) = 'object' and octet_length(answer::text) <= 100000),
  action_id uuid references assistant_action(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  check ((scope = 'project') = (project_id is not null)),
  check ((state = 'waiting') = (answer is null) or state = 'failed'),
  unique (org_id, id)
);
create index ask_question_asker_idx on ask_question (asked_by, created_at desc);
create index ask_question_expires_idx on ask_question (expires_at);

alter table ask_question enable row level security;

-- The asker alone reads, answers (through the job, which runs as them) and removes their question:
-- nobody else, an admin or the organisation's owner included. Members ask; guests never do. A
-- question about one project is asked by someone with a role on it.
create policy ask_question_select on ask_question for select using (org_id = app.org_id() and asked_by = app.user_id());
create policy ask_question_insert on ask_question for insert with check (
  org_id = app.org_id() and asked_by = app.user_id() and app.org_role() is not null and app.org_role() <> 'guest'
  and state = 'waiting' and answer is null and action_id is null
  and (project_id is null or app.project_role(project_id) is not null));
create policy ask_question_update on ask_question for update
  using (org_id = app.org_id() and asked_by = app.user_id() and state = 'waiting')
  with check (org_id = app.org_id() and asked_by = app.user_id());
create policy ask_question_delete on ask_question for delete using (org_id = app.org_id() and asked_by = app.user_id());

grant select, insert, delete on ask_question to almodeer_app;
grant update (state, answer, action_id) on ask_question to almodeer_app;

-- The sweep deletes questions past their seven days. It answers only the worker's own connection,
-- with no person signed in, as app.report_rules_to_sweep() does.
create function app.expire_questions(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_count integer;
begin
  if app.user_id() is not null then
    raise exception 'only the sweep expires questions' using errcode = '42501';
  end if;
  delete from public.ask_question where expires_at <= p_now;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
grant execute on function app.expire_questions(timestamptz) to almodeer_app;

-- What Deputy did: `answer_question`, about the project or, for "All my projects", the organisation.
alter table assistant_action alter column project_id drop not null;
alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers',
  'custom_report_query', 'suggest_approach', 'answer_question'));
alter table assistant_action drop constraint assistant_action_subject_type_check;
alter table assistant_action add constraint assistant_action_subject_type_check check (subject_type in ('extraction_run', 'plan_run',
  'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing', 'organisation'));
alter table assistant_action drop constraint assistant_action_3f;
alter table assistant_action add constraint assistant_action_3h check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing', 'organisation')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task not in ('draft_registers', 'custom_report_query', 'suggest_approach') or (subject_type = 'project' and subject_id = project_id))
  and (task <> 'draft_report' or subject_type = 'outgoing')
  and (task <> 'answer_question'
       or (subject_type = 'project' and subject_id = project_id)
       or (subject_type = 'organisation' and subject_id = org_id and project_id is null))
  -- Only Ask's "All my projects" is about no project.
  and ((project_id is null) = (subject_type = 'organisation'))
  and (subject_type not in ('decision', 'project', 'outgoing', 'organisation')
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question'))
  and (proposal is null
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question')));

-- A question about no project has no project's Deputy setting: Ask only ever suggests.
create or replace function app.fill_action_authority() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.authority := coalesce((select p.deputy_authority from public.project p where p.id = new.project_id), 'suggest');
  return new;
end $$;

-- The asker reads their own answer_question rows, and writes them as the job runs as them: an
-- observer or a member with no role on a project asks too, over what they read.
create policy assistant_action_select_ask on assistant_action for select using (
  org_id = app.org_id() and task = 'answer_question' and requested_by = app.user_id());
create policy assistant_action_insert_ask on assistant_action for insert with check (
  org_id = app.org_id() and task = 'answer_question' and requested_by = app.user_id()
  and app.org_role() is not null and app.org_role() <> 'guest'
  and (project_id is null or app.project_role(project_id) is not null));

-- Events on an answer about no project: "Helpful" and "Something is wrong" from its asker.
alter table assistant_action_event alter column project_id drop not null;
alter table assistant_action_event add constraint assistant_action_event_action_fkey foreign key (action_id) references assistant_action(id) on delete cascade;
alter type assistant_event add value 'helpful';
alter type assistant_event add value 'wrong';

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question'));
