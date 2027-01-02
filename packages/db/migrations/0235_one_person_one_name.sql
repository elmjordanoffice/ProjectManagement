-- Whoever changes their own name is called by it on the projects they are on as well: People, the Schedule and who does a task say
-- the same name as their comments and approvals (docs/delivery-and-agile.md section 4.5). Nobody is named here and no name is
-- taken: it is the signed-in person's own, as their account has it, and it reaches only the entries that are tied to them, in the
-- organisations they belong to. An archived project keeps the names it was archived with, and so does everything that was approved,
-- signed, sent or said: none of that is an entry of a person. It answers with how many entries follow.
create function app.take_my_name_along() returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_me uuid := app.user_id();
  v_name text;
  v_count integer;
begin
  select u.name into v_name from public.app_user u where u.id = v_me;
  if v_name is null then raise exception 'not signed in' using errcode = '42501'; end if;
  with followed as (
    update public.person pe set name = v_name, updated_at = now(), version = pe.version + 1
    from public.project pr
    where pe.user_id = v_me and pe.name <> v_name and pr.id = pe.project_id and pr.archived_at is null
      and exists (select 1 from public.membership m where m.org_id = pe.org_id and m.user_id = v_me)
    returning pe.id, pe.org_id, pe.project_id
  ), noted as (
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    select app.uuidv7(), f.org_id, f.project_id, v_me, 'person.correct', 'person', f.id, jsonb_build_object('changed', jsonb_build_array('name'), 'own', true) from followed f
  )
  select count(*) into v_count from followed;
  return v_count;
end $$;
revoke execute on function app.take_my_name_along() from public;
grant execute on function app.take_my_name_along() to almodeer_app;
