-- Step 3h's tracks joined (docs/knowledge-and-archive.md): the archive (0081 to 0083) and the lessons
-- across the organisation, the Library, search everywhere and Ask (0087 to 0092) were written apart.
--
-- - The queue admits every job kind of both: 0091 rewrote job_kind_check from before 0081, which had
--   dropped the archive's three kinds.
-- - Ask's questions hold a project's id but not its data: a question about an archived project is
--   still asked and answered, and the sweep still deletes it after seven days, so the archive guard
--   leaves the table writable. Every other table added since 0083 with a project's id (lesson_offer)
--   gets the guard, as 0083 asks of a later migration.
-- - Search across all a person's projects finds the files in a project's archive (gate item 9): a
--   file of purpose `archive` by its title, its description, its tags (folded as app.fold_tag folds
--   them) and its kind, for those who may read its content (app.document_access). Its text is
--   passages, which project memory already finds. An archived project's files are marked Archived
--   like the rest of its results.

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive'));

insert into archive_guard_exemption (table_name, reason) values
  ('ask_question', 'A question asked of Deputy and its checked answer, kept seven days: the asker''s, not the project''s data, and asked of an archived project too.');

drop function app.search_everywhere(text, uuid);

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
  union all
  -- A file in the archive of a project the caller is on, its current version, when they read its content:
  -- found by its title, description, kind and tags.
  select s.id, s.name, s.code, s.archived, 'archive_file', d.id, null, d.title, d.description, null, d.lifecycle::text, d.file_kind::text,
    ts_rank(app.search_vector(w.words), q.q)
  from seen s join public.source_document d on d.project_id = s.id and d.purpose = 'archive'
    cross join lateral (select concat_ws(' ', d.title, d.description, replace(d.file_kind::text, '_', ' '),
      (select string_agg(app.fold_tag(t), ' ') from unnest(d.tags) t)) as words) w, q
  where s.on_it and q.q is not null and d.lifecycle is distinct from 'replaced' and app.document_access(d.id) = 'content'
    and app.search_vector(w.words) @@ q.q
  union all
  -- The organisation's copy of a lesson: its words and tags, the day it was recorded, and its project.
  select l.project_id, l.project_name, l.project_code, false, 'org_lesson', l.id, null, l.title,
    concat_ws(E'\n', l.what_happened, l.learned, l.next_time), null, 'confirmed', l.recorded_on::text, l.rank
  from app.org_lessons(p_words, '{}'::jsonb) l, q
  where p_project is null and q.q is not null and not exists (select 1 from public.register_entry e where e.id = l.id)
  union all
  select null, null, null, false, 'library', k.id, null, k.title, k.body, null, 'published', k.kind, k.rank
  from app.search_library(p_words) k
  where p_project is null
$$;
grant execute on function app.search_everywhere(text, uuid) to almodeer_app;

select app.install_archive_guards();
