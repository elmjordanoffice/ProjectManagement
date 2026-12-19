-- Phase 4b: "Suggest a habit" on the private milestone review (docs/foresight.md sections 9.3 and 13.2;
-- decision E105).
--
-- The project manager presses "Suggest a habit" on their own review; Deputy's job suggest_habit runs as
-- them, under row-level security, reads the review's facts (never their own words), and keeps its
-- checked suggestion in `private_review.suggestion`, which only they read (migration 0105). Migration
-- 0103 already admits the task in What Deputy did (assistant_action_4b) and makes its row its asker's
-- alone; this migration adds the queue's kind, and closes what was still open around that row:
-- - only the project's manager records a suggest_habit row, for themselves (as the job runs as them);
-- - the events on a suggest_habit row (approved when the suggested habit is chosen, superseded when it
--   is asked again) are its asker's alone, read and written, as Ask's are (migration 0099).

-- The queue: the job's subject is the review; one at a time for each review.
alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive', 'rehearse_failures', 'suggest_habit'));
insert into job_subject_table (kind, table_name) values ('suggest_habit', 'private_review');
create unique index job_suggest_habit_idx on job (subject_id) where kind = 'suggest_habit' and status in ('queued', 'running');

-- Restrictive: a suggest_habit row is recorded only by the project's manager, the one person who holds
-- the review it is about. The rule of migration 0103 already makes it its asker's alone.
create policy assistant_action_habit_manager_only on assistant_action as restrictive for insert
  with check (task <> 'suggest_habit' or app.is_project_manager(project_id));

-- Whether an action is someone else's suggested habit: read as the owner, since the caller's own rules hide it.
create function app.others_habit(a uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.assistant_action x where x.id = a and x.task = 'suggest_habit' and x.requested_by is distinct from app.user_id())
$$;
revoke execute on function app.others_habit(uuid) from public;
grant execute on function app.others_habit(uuid) to almodeer_app;

-- Restrictive: on top of every other rule, the events on a suggest_habit row are its asker's alone.
create policy assistant_action_event_habit_asker_only on assistant_action_event as restrictive for all
  using (not app.others_habit(action_id))
  with check (not app.others_habit(action_id));
