-- "Remind Omar" (docs/ui/pages/sheets-states.md section 3): the project manager reminds the sponsor of a
-- question they asked, and the sponsor meets it on their own Today beside the question. The times are
-- kept on the decision, newest last, so taking today's reminder back leaves an earlier one as it was. A
-- reminder is not a change to the question, so it leaves the version alone: the sponsor who has the
-- question open can still send their answer.
alter table decision add column reminded_at timestamptz[] not null default '{}'
  constraint decision_reminded check (cardinality(reminded_at) = 0 or asked_at is not null);
grant select (reminded_at) on decision to almodeer_app;

drop trigger decision_version on decision;
create trigger decision_version before insert on decision for each row execute function app.bump_version();
create trigger decision_version_change before update on decision for each row
  when (old.reminded_at is not distinct from new.reminded_at) execute function app.bump_version();

-- Reminds, or takes the last reminder back. Only the project manager who may ask, on a question asked and still open.
create function app.remind_sponsor(p_decision uuid, p_on boolean) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.decision;
begin
  select * into d from public.decision where id = p_decision and org_id = app.org_id() for update;
  if d.id is null or not app.manages_project(d.project_id) then raise exception 'decision not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(d.project_id) then raise exception 'only the project manager reminds the sponsor' using errcode = '42501'; end if;
  if d.status <> 'open' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
  if d.asked_at is null then raise exception 'notAsked' using errcode = '22023'; end if;
  update public.decision set reminded_at = case when p_on then d.reminded_at || now() else trim_array(d.reminded_at, least(1, cardinality(d.reminded_at))) end
  where id = d.id;
end $$;
revoke all on function app.remind_sponsor(uuid, boolean) from public;
grant execute on function app.remind_sponsor(uuid, boolean) to almodeer_app;
