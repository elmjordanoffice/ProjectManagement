-- A comment on a task, a note of a retrospective and a line of a review's feedback are removed with one press, and Undo puts
-- them back (docs/architecture.md section 4.2), from the second review of the code of 24 December 2026.
--
-- Each was deleted outright, a comment with its files and mentions, so written again it would have been another one, of
-- another day. What was removed is kept for a day, as a deleted task is (migration 0017), for the person who removed it alone.
-- To everybody else it is gone at once: no table a reader has holds it, and no function gives it but the one that puts it back.
-- Its files stay in storage as long as it does, and go with it.

create table removed_line (
  -- The removed one's own id, which it has again when it is put back.
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind text not null check (kind in ('comment', 'note', 'feedback')),
  removed_by uuid not null,
  removed_at timestamptz not null default now(),
  -- The row itself, and a comment's mentions and files. A note's holds its author, as the note's own row does, and is read no more than that.
  saved jsonb not null check (jsonb_typeof(saved) = 'object'),
  file_keys text[] not null default '{}',
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, removed_by) references membership(org_id, user_id) on delete cascade
);
create index removed_line_day_idx on removed_line(removed_at);
create index removed_line_project_idx on removed_line(org_id, project_id);
create index removed_line_person_idx on removed_line(org_id, removed_by);
-- No policy and no grant: only the functions below reach it.
alter table removed_line enable row level security;

insert into file_key_column (table_name, column_name, json_key, is_array) values ('removed_line', 'file_keys', null, true);
insert into archive_guard_exemption (table_name, reason) values
  ('removed_line', 'What was removed goes after its day, whatever became of its project. Nothing is put back into an archived project: its comments, notes and feedback are guarded.');

-- However a kept one goes, with its day, its person or its project, its files are let go. The sweep takes out of storage those
-- that nothing holds then, so a comment that was put back keeps its own.
create function app.let_removed_files_go() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  insert into public.conversation_file_removed (file_key) select distinct k from unnest(old.file_keys) k
  on conflict (file_key) do update set removed_at = now();
  return null;
end $$;
create trigger removed_line_files_go after delete on removed_line for each row when (cardinality(old.file_keys) > 0) execute function app.let_removed_files_go();

-- Removes a comment (its author's), a note (its author's, while it became nothing) or a line of feedback (whoever runs the
-- sprints, while it became nothing), as the rules of each say, and keeps it for its remover.
create function app.remove_line(p_kind text, p_id uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.task_comment;
  n public.retro_note;
  f public.review_feedback;
  v_project uuid;
  v_sprint uuid;
  v_saved jsonb;
  v_files text[] := '{}';
begin
  if p_kind = 'comment' then
    select * into c from public.task_comment x where x.id = p_id and x.org_id = app.org_id() and x.author_id = app.user_id() for update;
    if c.id is null or not app.sees_plan(c.project_id) then raise exception 'comment not found' using errcode = 'P0002'; end if;
    v_project := c.project_id;
    v_saved := jsonb_build_object('line', to_jsonb(c),
      'mentions', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from public.task_comment_mention m where m.comment_id = c.id),
      'files', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.task_attachment a where a.comment_id = c.id));
    v_files := array(select distinct a.file_key from public.task_attachment a where a.comment_id = c.id);
  elsif p_kind = 'note' then
    select * into n from public.retro_note x where x.id = p_id and x.org_id = app.org_id() and x.author_id = app.user_id() for update;
    if n.id is null or not app.reads_team_records(n.project_id) or n.became_task_id is not null or n.became_entry_id is not null then
      raise exception 'note not found' using errcode = 'P0002';
    end if;
    v_project := n.project_id;
    v_saved := jsonb_build_object('line', to_jsonb(n));
    select o.sprint_id into v_sprint from public.retrospective o where o.id = n.retrospective_id;
  elsif p_kind = 'feedback' then
    select * into f from public.review_feedback x where x.id = p_id and x.org_id = app.org_id() for update;
    if f.id is null or not app.runs_sprints(f.project_id) or f.became <> 'noted' then raise exception 'feedback not found' using errcode = 'P0002'; end if;
    v_project := f.project_id;
    v_saved := jsonb_build_object('line', to_jsonb(f));
    select v.sprint_id into v_sprint from public.sprint_review v where v.id = f.review_id;
  else
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  if p_kind <> 'comment' and not app.records_open(v_project, v_sprint) then
    raise exception 'recordsReadOnly' using errcode = '22023', detail = 'A record is kept read-only once the work no longer runs as it did.';
  end if;
  insert into public.removed_line (id, org_id, project_id, kind, removed_by, saved, file_keys)
  values (p_id, app.org_id(), v_project, p_kind, app.user_id(), v_saved, v_files);
  if p_kind = 'comment' then delete from public.task_comment where id = p_id;
  elsif p_kind = 'note' then delete from public.retro_note where id = p_id;
  else delete from public.review_feedback where id = p_id;
  end if;
end $$;

-- A note that is put back keeps its version: a page that still shows it as it was before its last change can't write over that.
drop trigger retro_note_version on retro_note;
create trigger retro_note_version before update on retro_note for each row execute function app.bump_version();
create trigger retro_note_first_version before insert on retro_note for each row
  when (coalesce(current_setting('app.putting_back', true), '') = '') execute function app.bump_version();

-- Puts back what the caller removed within the day, as it was: its words, author, day and so its place, a comment's files, and
-- the mentions of people who are still on the project. Refused when what it stood under is gone, when a record may no longer
-- change, and to somebody who could no longer write it.
create function app.put_line_back(p_id uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  r public.removed_line;
  v_line jsonb;
  v_sprint uuid;
begin
  select * into r from public.removed_line x
  where x.id = p_id and x.org_id = app.org_id() and x.removed_by = app.user_id() and x.removed_at > now() - interval '1 day' for update;
  if r.id is null then raise exception 'nothing to put back' using errcode = 'P0002'; end if;
  v_line := r.saved->'line';
  if r.kind = 'comment' then
    if not app.sees_plan(r.project_id) or not exists (select 1 from public.plan_task t where t.id = (v_line->>'task_id')::uuid) then
      raise exception 'nothing to put back' using errcode = 'P0002';
    end if;
    insert into public.task_comment select * from jsonb_populate_record(null::public.task_comment, v_line);
    insert into public.task_comment_mention
      select * from jsonb_populate_recordset(null::public.task_comment_mention, r.saved->'mentions') m
      where exists (select 1 from public.person pe where pe.id = m.person_id);
    insert into public.task_attachment select * from jsonb_populate_recordset(null::public.task_attachment, r.saved->'files');
  elsif r.kind = 'note' then
    select o.sprint_id into v_sprint from public.retrospective o where o.id = (v_line->>'retrospective_id')::uuid;
    if not found or not app.reads_team_records(r.project_id) then raise exception 'nothing to put back' using errcode = 'P0002'; end if;
    if not app.records_open(r.project_id, v_sprint) then raise exception 'recordsReadOnly' using errcode = '22023'; end if;
    perform set_config('app.putting_back', 'on', true);
    insert into public.retro_note select * from jsonb_populate_record(null::public.retro_note, v_line);
    perform set_config('app.putting_back', '', true);
  else
    select v.sprint_id into v_sprint from public.sprint_review v where v.id = (v_line->>'review_id')::uuid;
    if not found or not app.runs_sprints(r.project_id) then raise exception 'nothing to put back' using errcode = 'P0002'; end if;
    if not app.records_open(r.project_id, v_sprint) then raise exception 'recordsReadOnly' using errcode = '22023'; end if;
    insert into public.review_feedback
      select (jsonb_populate_record(l, jsonb_build_object('from_person_id', (select pe.id from public.person pe where pe.id = l.from_person_id)))).*
      from jsonb_populate_record(null::public.review_feedback, v_line) l;
  end if;
  delete from public.removed_line x where x.id = r.id;
end $$;

-- As migration 0025 has it. A comment that was put back was not removed, so its task's history doesn't say that it was.
create or replace function app.task_history(p_task uuid)
returns table (at timestamptz, actor_id uuid, actor_name text, action text, details jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select e.at, e.actor_user_id, u.name, e.action, e.details
  from public.audit_event e
  left join public.app_user u on u.id = e.actor_user_id
  join public.plan_task pt on pt.id = p_task and pt.org_id = app.org_id() and app.sees_plan(pt.project_id)
  where e.org_id = app.org_id()
    and (e.subject_id = p_task or e.details->>'task' = p_task::text)
    and (app.manages_project(pt.project_id)
         or split_part(e.action, '.', 1) in ('plan_task', 'task_link', 'task_assignment', 'task_comment')
         or (split_part(e.action, '.', 1) in ('commitment', 'progress_draft') and coalesce(app.is_me((e.details->>'person')::uuid), false)))
    and not (e.action = 'task_comment.delete' and exists (select 1 from public.task_comment c where c.id = e.subject_id))
  order by e.at desc
  limit 100
$$;

-- As migration 0112 has it, and it drops what was removed from a task, a retrospective or a review once its day has passed.
create or replace function app.sweep_conversation(p_before timestamptz) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  v_keys text[];
begin
  if app.user_id() is not null then raise exception 'only the worker sweeps the conversation' using errcode = '42501'; end if;
  delete from public.announcement_read r using public.message m where m.id = r.message_id and not app.announcement_stands(m);
  delete from public.removed_line r where r.removed_at <= now() - interval '1 day';
  with gone as (
    delete from public.message_file f using public.project pr
    where pr.id = f.project_id and pr.archived_at is null and f.message_id is null and f.uploaded_at < now() - interval '1 day'
    returning f.file_key, f.thumbnail_key)
  insert into public.conversation_file_removed (file_key)
  select distinct k from gone, unnest(array[gone.file_key, gone.thumbnail_key]) k where k is not null
  on conflict (file_key) do nothing;
  with taken as (delete from public.conversation_file_removed x where x.removed_at <= p_before returning x.file_key)
  select coalesce(array_agg(t.file_key), '{}') into v_keys from taken t;
  return query select k from unnest(v_keys) k where not exists (select 1 from app.file_keys_in_use(v_keys) u where u = k);
end $$;

revoke all on function app.let_removed_files_go(), app.remove_line(text, uuid), app.put_line_back(uuid) from public;
grant execute on function app.remove_line(text, uuid), app.put_line_back(uuid) to almodeer_app;
