-- Step 3c: "Since you last looked" beyond 200 lines (docs/reports-and-sponsor.md section 13; decision
-- E29). The list's window is the newest 200 lines newer than the last clearing, opened or not, so
-- opening a line never lets an earlier one in; the lines the window leaves out are counted and clear
-- with the rest. Migration 0026 weighed a line against the list as it then stood: as lines were
-- opened, earlier ones slid into it, so the list never cleared and, past 200 lines opened, opening one
-- more was refused (tooManyOpened).
--
-- Opening a line now weighs the window the person was shown, as the server composed it again up to the
-- newest line they saw (`p_window`, the ids of its lines, opened or not, at most 200). The line opened
-- must be one of them. The ids kept opened are those of the window, so they never pass 200. Once every
-- line of the window is opened, seen_at moves to the newest line that was shown, never back and never
-- past now, which clears the earlier lines with it, and the ids are emptied. Returns seen_at and the
-- ids opened.

drop function app.open_seen_line(uuid, text, uuid, uuid[], timestamptz);
create function app.open_seen_line(p_project uuid, p_space text, p_line uuid, p_window uuid[], p_newest timestamptz)
returns table (seen_at timestamptz, opened uuid[])
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  r public.last_seen;
  v_opened uuid[];
begin
  select * into r from public.last_seen l
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = p_space and l.org_id = app.org_id() for update;
  if r.user_id is null or not app.can_see_project(p_project) then raise exception 'no visit yet' using errcode = 'P0002'; end if;
  if p_line is null then raise exception 'the line is required' using errcode = '23502'; end if;
  if cardinality(coalesce(p_window, '{}')) > 200 then raise exception 'tooManyOpened' using errcode = '22023'; end if;
  if p_line <> all (coalesce(p_window, '{}')) then raise exception 'lineNotShown' using errcode = '22023'; end if;
  v_opened := array(select distinct x from unnest(r.opened || p_line) x where x = any (p_window) order by x);
  if not exists (select 1 from unnest(p_window) w where w <> all (v_opened)) then
    if p_newest is null then raise exception 'the newest line listed is required' using errcode = '23502'; end if;
    update public.last_seen l set seen_at = greatest(l.seen_at, least(p_newest, now())), opened = '{}', updated_at = now()
    where l.user_id = r.user_id and l.project_id = r.project_id and l.space = r.space;
  else
    update public.last_seen l set opened = v_opened, updated_at = now()
    where l.user_id = r.user_id and l.project_id = r.project_id and l.space = r.space;
  end if;
  return query select l.seen_at, l.opened from public.last_seen l
  where l.user_id = r.user_id and l.project_id = r.project_id and l.space = r.space;
end $$;

revoke execute on function app.open_seen_line(uuid, text, uuid, uuid[], timestamptz) from public;
grant execute on function app.open_seen_line(uuid, text, uuid, uuid[], timestamptz) to almodeer_app;
