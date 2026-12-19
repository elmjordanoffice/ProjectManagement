-- Step 3h, Ask and the Library after their review (docs/prd.md section 2.2; docs/architecture.md
-- sections 3.15 and 8; docs/knowledge-and-archive.md sections 15 and 18):
--
-- - A question is kept seven days from when it was asked, whatever an insert says: the database sets both
--   dates and holds them seven days apart.
-- - A person's Ask questions and their outcomes are theirs alone. What Deputy did keeps a row of task
--   answer_question that only its asker reads, the project's managers included, because even a refusal
--   there would tell them what was asked (asking Deputy to rate people, say). Nobody else marks it either.
-- - A template file saved in the Library is one its saver uploaded: the upload is recorded for them, and
--   saving a key they did not upload is refused, so knowing a file's SHA-256 opens nothing.

create function app.ask_question_kept() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.created_at := now();
  new.expires_at := new.created_at + interval '7 days';
  return new;
end $$;
create trigger ask_question_kept before insert on ask_question for each row execute function app.ask_question_kept();
update ask_question set expires_at = created_at + interval '7 days' where expires_at is distinct from created_at + interval '7 days';
alter table ask_question add constraint ask_question_kept_seven_days check (expires_at = created_at + interval '7 days');
revoke execute on function app.ask_question_kept() from public;

-- Whether an action is someone else's question: read as the owner, since the caller's own rules hide it.
create function app.others_question(a uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.assistant_action x where x.id = a and x.task = 'answer_question' and x.requested_by is distinct from app.user_id())
$$;
revoke execute on function app.others_question(uuid) from public;
grant execute on function app.others_question(uuid) to almodeer_app;

-- Restrictive: on top of every other rule, an answer_question row is its asker's alone.
create policy assistant_action_ask_asker_only on assistant_action as restrictive for all
  using (task <> 'answer_question' or requested_by = app.user_id())
  with check (task <> 'answer_question' or requested_by = app.user_id());
create policy assistant_action_event_ask_asker_only on assistant_action_event as restrictive for all
  using (not app.others_question(action_id))
  with check (not app.others_question(action_id));

-- The template files each person uploaded to the Library, so that saving one checks the saver uploaded it.
create table knowledge_upload (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  file_key text not null check (length(file_key) between 1 and 500),
  uploaded_by uuid not null references app_user(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (org_id, uploaded_by, file_key)
);
alter table knowledge_upload enable row level security;
create policy knowledge_upload_select on knowledge_upload for select using (org_id = app.org_id() and uploaded_by = app.user_id());
create policy knowledge_upload_insert on knowledge_upload for insert with check (
  org_id = app.org_id() and uploaded_by = app.user_id() and app.reads_knowledge() and file_key like app.org_id()::text || '/%');
grant select, insert on knowledge_upload to almodeer_app;

-- An uploaded file is in use until its record goes, so a deletion never removes it from under a save.
insert into file_key_column (table_name, column_name, json_key, is_array) values ('knowledge_upload', 'file_key', null, false);
