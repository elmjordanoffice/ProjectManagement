-- "Not this week" on a matter (docs/ui/house-style.md section 8). The number of things that need a
-- person is the same on the page, in the sidebar and on the phone, so what they put off is kept with
-- them on the server and not on one device. No new table: last_seen already holds what one person has
-- seen of one project, read by that person alone and written only through functions. A row of its own
-- space, 'matters', keeps the day each matter comes back, and leaves every space's own visit as it is.
alter table last_seen drop constraint last_seen_space_check;
alter table last_seen add constraint last_seen_space_check
  check (space in ('today', 'plan', 'run', 'report', 'sponsor_home', 'matters'));
alter table last_seen add column put_off jsonb not null default '{}'::jsonb
  check (jsonb_typeof(put_off) = 'object' and octet_length(put_off::text) <= 8000);

-- Puts a matter off until a day, or brings it back when no day is given. Days that have passed are
-- cleared as it writes. Only for the caller, on a project they can see.
create function app.put_off_matter(p_project uuid, p_key text, p_until date) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_today date := app.project_day(p_project);
begin
  if app.user_id() is null or not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if p_key is null or length(p_key) not between 1 and 200 then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.last_seen (org_id, project_id, user_id, space, seen_at)
  values (app.org_id(), p_project, app.user_id(), 'matters', now())
  on conflict (user_id, project_id, space) do nothing;
  update public.last_seen l
  set put_off = coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each_text(l.put_off) e
                          where e.key <> p_key and e.value::date > v_today), '{}'::jsonb)
                || case when p_until is null then '{}'::jsonb else jsonb_build_object(p_key, p_until::text) end,
      updated_at = now()
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = 'matters';
end $$;
revoke all on function app.put_off_matter(uuid, text, date) from public;
grant execute on function app.put_off_matter(uuid, text, date) to almodeer_app;
