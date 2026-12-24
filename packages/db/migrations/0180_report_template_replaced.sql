-- What is scheduled with a report template follows it when it is replaced or removed (docs/reports-and-sponsor.md section 12.6),
-- from the check of the third review of 24 December 2026.
--
-- Retiring a template left it on the rows of the communication plan that are scheduled with it and on the draft reports made
-- with it. A draft could then never be approved, since nothing on its page changes its template, and the next report of the
-- row could not be made. A retired template now names the one that took its place, and whatever held it has that one, or
-- Almodeer's own layout when it was removed. A report approved or sent keeps the template it was approved with, and takes the
-- one in its place now when it is reopened.

alter table report_template
  add column replaced_by uuid,
  add foreign key (org_id, replaced_by) references report_template(org_id, id),
  add constraint report_template_replaced check (replaced_by is null or (status = 'retired' and replaced_by <> id));
grant update (replaced_by) on report_template to almodeer_app;

-- The template in use where one was: itself, or the last that took its place, or none once that was removed.
create function app.template_in_use(p_template uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive line as (
    select t.id, t.org_id, t.status, t.used_for, t.replaced_by from public.report_template t where t.id = p_template
    union
    select n.id, n.org_id, n.status, n.used_for, n.replaced_by from line l join public.report_template n on n.org_id = l.org_id and n.id = l.replaced_by)
  select l.id from line l where l.status = 'active' and l.used_for = 'report'
$$;

-- However a template is retired, whatever is scheduled or drafted with it moves in the same moment, on every project of the
-- organisation: whoever retires it, an owner or an admin, reads neither. An archived project's rows move too, so that nothing
-- waits for it if it is brought back.
create function app.move_from_template() returns trigger
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_now uuid := app.template_in_use(new.id);
begin
  if new.replaced_by is not null and not exists (select 1 from public.report_template t where t.id = new.replaced_by and t.org_id = new.org_id and t.used_for = new.used_for and t.status = 'active') then
    raise exception 'templateRetired' using errcode = '22023';
  end if;
  perform app.open_archive_writes();
  update public.communication_item i set template_id = v_now, updated_at = now() where i.org_id = new.org_id and i.template_id = new.id;
  update public.report r set template_id = v_now, updated_at = now()
  from public.outgoing o where o.id = r.outgoing_id and o.status = 'draft' and r.org_id = new.org_id and r.template_id = new.id;
  perform app.close_archive_writes();
  return null;
end $$;
create trigger report_template_moves after update of status on report_template
  for each row when (old.status = 'active' and new.status = 'retired') execute function app.move_from_template();

-- An approved report keeps what it was approved with. Reopened, it is a draft like any other. Its template is held for share, so
-- that one being retired in the same moment is waited for, or finds the draft.
create function app.reopen_with_template() returns trigger
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform 1 from public.report r join public.report_template t on t.org_id = r.org_id and t.id = r.template_id where r.outgoing_id = new.id for share of t;
  update public.report r set template_id = app.template_in_use(r.template_id), updated_at = now()
  where r.outgoing_id = new.id and r.template_id is not null and r.template_id is distinct from app.template_in_use(r.template_id);
  return null;
end $$;
create trigger outgoing_report_reopened after update of status on outgoing
  for each row when (old.status = 'approved' and new.status = 'draft' and new.kind = 'report') execute function app.reopen_with_template();

revoke execute on function app.template_in_use(uuid), app.move_from_template(), app.reopen_with_template() from public;

-- As migration 0027 has them, with the template held for share: one retired in the same moment is refused, or moves what was
-- just scheduled or drafted with it (docs/architecture.md section 4.2).
create or replace function app.check_report() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  -- The cascades that remove a project clear the row's links as they go.
  if not exists (select 1 from public.project p where p.id = new.project_id) then return new; end if;
  if not exists (select 1 from public.outgoing o where o.id = new.outgoing_id and o.project_id = new.project_id and o.kind = 'report') then
    raise exception 'a report row belongs to a report document' using errcode = '23514';
  end if;
  if new.template_id is not null and (tg_op = 'INSERT' or new.template_id is distinct from old.template_id) then
    perform 1 from public.report_template t where t.id = new.template_id and t.org_id = new.org_id and t.used_for = 'report' and t.status = 'active' for share;
    if not found then raise exception 'templateRetired' using errcode = '22023'; end if;
  end if;
  return new;
end $$;

create or replace function app.check_item_template() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.template_id is not null and (tg_op = 'INSERT' or new.template_id is distinct from old.template_id) then
    perform 1 from public.report_template t where t.id = new.template_id and t.org_id = new.org_id and t.used_for = 'report' and t.status = 'active' for share;
    if not found then raise exception 'templateRetired' using errcode = '22023'; end if;
  end if;
  return new;
end $$;

-- Copies made before this. Replacing a template retired the old one and stored the new one in one transaction, whose moment both
-- carry, so the one that took its place is known. Whatever still holds a retired template has what is in use in its place.
update report_template old set replaced_by = n.id
from report_template n
where old.status = 'retired' and n.org_id = old.org_id and n.id <> old.id and n.uploaded_at = old.updated_at;
select app.open_archive_writes();
update communication_item i set template_id = app.template_in_use(i.template_id), updated_at = now()
where i.template_id is not null and i.template_id is distinct from app.template_in_use(i.template_id);
update report r set template_id = app.template_in_use(r.template_id), updated_at = now()
from outgoing o
where o.id = r.outgoing_id and o.status = 'draft' and r.template_id is not null and r.template_id is distinct from app.template_in_use(r.template_id);
select app.close_archive_writes();
