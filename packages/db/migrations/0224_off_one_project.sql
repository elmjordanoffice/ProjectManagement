-- A manager takes one person off one project (docs/delivery-and-agile.md section 4.5). Somebody added by mistake could be taken
-- back only while the notice stood, and whoever had joined could be removed from the whole organisation and from nothing less.

-- Whoever has an account loses this project at once and keeps their place in the organisation and on every other project. What
-- they said and did stays, under their name (app.keep_past_member), and invited again they are the person they were. Whoever has
-- none leaves altogether, as long as nothing on the project carries their name.
create function app.take_off_project(p_person uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pe public.person := app.person_to_change(p_person);
  pm public.project_member;
begin
  select * into pm from public.project_member m
  where m.project_id = pe.project_id and m.user_id = pe.user_id and coalesce(m.person_id, pe.id) = pe.id for update;
  if pe.email is not null then perform app.withdraw_from(pe.project_id, lower(btrim(pe.email))); end if;
  if pe.user_id is null then
    if app.named_anywhere('public.person', pe.project_id, pe.id) then raise exception 'givenSomething' using errcode = '22023'; end if;
    delete from public.person where id = pe.id;
  else
    if pm.id is null then raise exception 'person not found' using errcode = 'P0002'; end if;
    if pm.user_id = app.user_id() then raise exception 'notYourself' using errcode = '22023'; end if;
    if pm.role = 'manager' then
      -- As with inviting one: a co-manager neither brings a project manager nor takes one off.
      if not app.is_project_manager(pe.project_id) then
        raise exception 'only a project manager takes another one off the project' using errcode = '42501';
      end if;
      -- Two who take each other off at the same moment leave one of them.
      perform pg_advisory_xact_lock(hashtextextended(pe.project_id::text || 'managers', 0));
      if not exists (select 1 from public.project_member x where x.project_id = pe.project_id and x.role = 'manager' and x.user_id <> pm.user_id) then
        raise exception 'lastManager' using errcode = '22023';
      end if;
    end if;
    delete from public.project_member where id = pm.id;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pe.org_id, pe.project_id, app.user_id(), 'person.take_off', 'person', pe.id, jsonb_build_object('party', pe.party_id, 'role', pm.role));
end $$;
revoke all on function app.take_off_project(uuid) from public;
grant execute on function app.take_off_project(uuid) to almodeer_app;

-- A question to a sponsor who is gone could be answered by nobody, and a question asked stays asked. Once their role on the project
-- ends, by whatever ends it, the managers have it again: to decide, or to ask of another sponsor.
create function app.give_back_questions() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  -- Nothing to give back where the project itself is being deleted.
  if old.role = 'sponsor' and exists (select 1 from public.project pr where pr.id = old.project_id) then
    update public.decision d
    set addressed_to_person_id = null, asks = null, asked_by = null, asked_at = null, reminded_at = '{}',
        -- What a reminder alone changes isn't counted as a version (decision_version_change), and this is more than one.
        version = d.version + 1,
        options = case when d.asks = 'decide' then d.options else '[]'::jsonb end
    where d.project_id = old.project_id and d.status = 'open'
      and d.addressed_to_person_id in (select pe.id from public.person pe where pe.project_id = old.project_id and pe.user_id = old.user_id);
  end if;
  return null;
end $$;
revoke execute on function app.give_back_questions() from public;
create trigger project_member_questions after delete on project_member for each row execute function app.give_back_questions();
-- Whoever has the project open reads its people again, as when somebody comes onto it (migration 0193).
create trigger project_member_notify after delete on project_member for each row execute function app.notify_plan();

-- As migration 0026 has it, with that one exception to "a question asked stays asked".
create or replace function app.check_decision_ask() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_ids text[];
begin
  if tg_op = 'UPDATE' and old.asked_at is not null then
    if v_owner and new.asked_at is null and new.addressed_to_person_id is null and old.status = 'open' and new.status = 'open'
       and not app.is_project_sponsor(old.addressed_to_person_id, old.project_id) then
      return new;
    end if;
    if new.asked_at is null then raise exception 'a question asked stays asked' using errcode = '23514'; end if;
    if (new.addressed_to_person_id, new.asks, new.question, new.options) is distinct from (old.addressed_to_person_id, old.asks, old.question, old.options)
       or (new.asked_by, new.asked_at) is distinct from (old.asked_by, old.asked_at) then
      raise exception 'askedChanged' using errcode = '22023';
    end if;
    return new;
  end if;
  if new.addressed_to_person_id is not null
     and (tg_op = 'INSERT' or new.addressed_to_person_id is distinct from old.addressed_to_person_id)
     and not app.is_project_sponsor(new.addressed_to_person_id, new.project_id) then
    raise exception 'notSponsor' using errcode = '22023';
  end if;
  if new.asks is not null then
    select array_agg(o->>'id' order by o->>'id') into v_ids from jsonb_array_elements(new.options) o;
    if (new.asks = 'approve' and v_ids is distinct from array['approve', 'decline'])
       or (new.asks = 'escalate' and v_ids is distinct from array['back_to_project', 'take_on'])
       or (new.asks = 'decide' and v_ids is null) then
      raise exception 'askOptions' using errcode = '22023';
    end if;
  end if;
  if new.asked_at is not null and not v_owner then
    if not app.is_project_manager(new.project_id) then
      raise exception 'only the project manager asks the sponsor' using errcode = '42501';
    end if;
    if new.status <> 'open' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
    new.asked_by := app.user_id();
    new.asked_at := now();
  elsif not v_owner then
    new.asked_by := null;
  end if;
  return new;
end $$;
