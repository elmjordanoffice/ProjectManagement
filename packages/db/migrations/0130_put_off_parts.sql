-- "Not this week" puts off what a matter is made of, its tasks and its questions, and not its name
-- (docs/ui/house-style.md section 8): a matter comes back as soon as anything is added to it, and one of
-- any number of late tasks can be put off. So the function of migration 0121 takes every part at once, and
-- what one person may keep on one project grows from 8 KB to 64 KB: about 60 bytes for each part, which the
-- function clears once its day has passed.
alter table last_seen drop constraint last_seen_put_off_check;
alter table last_seen add constraint last_seen_put_off_check
  check (jsonb_typeof(put_off) = 'object' and octet_length(put_off::text) <= 64000);

drop function app.put_off_matter(uuid, text, date);

-- Puts parts of matters off until a day, or brings them back when no day is given. Days that have passed
-- are cleared as it writes. Only for the caller, on a project they can see.
create function app.put_off_matters(p_project uuid, p_parts text[], p_until date) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_today date := app.project_day(p_project);
begin
  if app.user_id() is null or not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if coalesce(cardinality(p_parts), 0) not between 1 and 500
     or exists (select 1 from unnest(p_parts) part where part is null or length(part) not between 1 and 200) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  insert into public.last_seen (org_id, project_id, user_id, space, seen_at)
  values (app.org_id(), p_project, app.user_id(), 'matters', now())
  on conflict (user_id, project_id, space) do nothing;
  update public.last_seen l
  set put_off = coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each_text(l.put_off) e
                          where e.key <> all (p_parts) and e.value::date > v_today), '{}'::jsonb)
                || case when p_until is null then '{}'::jsonb
                        else (select jsonb_object_agg(part, p_until::text) from unnest(p_parts) part) end,
      updated_at = now()
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = 'matters';
end $$;
revoke all on function app.put_off_matters(uuid, text[], date) from public;
grant execute on function app.put_off_matters(uuid, text[], date) to almodeer_app;
