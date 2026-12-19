-- Step 3h-b: search across all a person's projects reaches the organisation's knowledge
-- (docs/knowledge-and-archive.md section 11): the lessons other projects shared with the organisation,
-- through app.org_lessons (migration 0088), which returns no owner, no person named and no source;
-- and the Library's published items, through app.search_library, under the Library's own rules.
-- Members and the organisation's leaders find them; a guest finds neither. A lesson the caller reads
-- in its own project (a manager, or the team member who owns it) comes through that project's memory,
-- under the project's rules, never twice; anyone else, on the project or not, finds the organisation's
-- copy. Only "All my projects" reaches them: "This project" stays the project's memory.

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
