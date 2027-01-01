-- A report that was given to somebody stands on their own pages until they have opened it (docs/ui/house-style.md section 8).
-- Nothing said whether they had: a report was on its own page alone, and whoever it was for had to look for it there.
--
-- No new table: the row of the space 'matters' in last_seen is one person's own on one project, read by them alone and written
-- only through functions. Its `opened`, which this space never used, holds the papers they have opened, the newest 200.
create function app.open_given(p_project uuid, p_outgoing uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if app.user_id() is null or not exists (select 1 from app.shared_outgoing(p_project) o where o.id = p_outgoing) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  insert into public.last_seen (org_id, project_id, user_id, space, seen_at)
  values (app.org_id(), p_project, app.user_id(), 'matters', now())
  on conflict (user_id, project_id, space) do nothing;
  update public.last_seen l
  set opened = (array_prepend(p_outgoing, l.opened))[1:200], updated_at = now()
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = 'matters' and not p_outgoing = any (l.opened);
end $$;
revoke all on function app.open_given(uuid, uuid) from public;
grant execute on function app.open_given(uuid, uuid) to almodeer_app;
