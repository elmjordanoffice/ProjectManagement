-- Two gaps in how a contract waits for its project (docs/delivery-and-agile.md section 4.2, migration 0211, decision E187).
--
-- - Whoever may no longer start a project keeps none of its files, but a file on its way in at that very moment wasn't seen, and
--   stayed. A file that arrives now holds its person's membership and the organisation's rule as they are until it is there: what
--   takes the right away waits for it and takes it too, and a file that waited for that is refused.
-- - "Your contract waits" was said of one whose 14 days were over, until the sweep had been. The app asks it the same way as the sweep.

create or replace function app.new_project_file_joins() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.org_id::text || new.person::text || ':new-project', 0));
  perform 1 from public.organisation o where o.id = new.org_id for share;
  perform 1 from public.membership m where m.org_id = new.org_id and m.user_id = new.person for share;
  if not app.may_start_projects(new.org_id, new.person) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if new.kind = 'annex' and not exists (select 1 from public.new_project_file f where f.org_id = new.org_id and f.person = new.person and f.kind = 'contract')
     or (select count(*) from public.new_project_file f where f.org_id = new.org_id and f.person = new.person) >= 10 then
    raise exception 'filesChanged' using errcode = '22023';
  end if;
  return new;
end $$;

grant execute on function app.new_project_file_over(timestamptz) to almodeer_app;
