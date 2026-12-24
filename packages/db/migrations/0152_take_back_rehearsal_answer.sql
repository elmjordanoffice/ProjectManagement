-- One press answers a way to fail or a sign (migration 0103, docs/foresight.md section 7), so whoever answered it can
-- take it back: on the day they answered, on the latest rehearsal, and while nothing stands on it. What the answer took
-- the place of comes back as it was, with who gave it and when. A draft risk the answer made is set aside, as any draft
-- a manager puts aside is; one that was confirmed or changed since stands on its own, and the answer with it.

-- What an answer took the place of.
alter table rehearsal_answer add column replaced jsonb check (replaced is null or jsonb_typeof(replaced) = 'object');

-- As in migration 0103, and it keeps what it replaces.
create or replace function app.answer_rehearsal(p_item uuid, p_answer text, p_reason text, p_title text, p_scenario uuid, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_rehearsal uuid;
  v_project uuid;
  v_way boolean;
  v_signs text[];
  v_risk uuid;
  v_id uuid;
  v_task uuid;
  v_entry uuid;
  v_replaced jsonb;
begin
  select w.rehearsal_id, w.project_id, true, w.signs into v_rehearsal, v_project, v_way, v_signs
  from public.rehearsal_way w where w.id = p_item and w.org_id = app.org_id();
  if not found then
    select s.rehearsal_id, s.project_id, false, array[s.ref] into v_rehearsal, v_project, v_way, v_signs
    from public.rehearsal_sign s where s.id = p_item and s.org_id = app.org_id();
  end if;
  if v_rehearsal is null or not app.manages_project(v_project) then
    raise exception 'only the managers answer the rehearsal' using errcode = '42501';
  end if;
  if exists (select 1 from public.rehearsal r where r.project_id = v_project and r.id > v_rehearsal) then
    raise exception 'an earlier rehearsal is read-only' using errcode = '42501';
  end if;
  if p_answer not in ('risk', 'tried', 'covered', 'not_likely') then
    raise exception 'unknown answer' using errcode = '22023';
  end if;
  if p_answer = 'risk' then
    if p_title is null or length(btrim(p_title)) not between 1 and 300 then
      raise exception 'a risk needs its title' using errcode = '22023';
    end if;
    select a.risk_id into v_risk from public.rehearsal_answer a where (a.way_id = p_item or a.sign_id = p_item) and a.risk_id is not null;
    if v_risk is null then
      v_risk := app.uuidv7();
      insert into public.register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, refs, state, origin, sharing, created_by)
      values (v_risk, app.org_id(), v_project, 'risk', btrim(p_title), 'open', p_today,
              jsonb_build_object('likelihood', null, 'impact', null, 'cause', null, 'effect', null, 'response', null, 'earlySign', null),
              '[]'::jsonb, 'draft', 'entry', 'internal', app.user_id());
      -- Linked to the records its signs name: the tasks it threatens, and the register entries it relates to.
      for v_task in
        select distinct t.v::uuid from public.rehearsal_sign s, jsonb_array_elements_text(coalesce(s.facts->'taskIds', '[]'::jsonb)) t(v)
        where s.rehearsal_id = v_rehearsal and s.ref = any (v_signs)
          and exists (select 1 from public.plan_task pt where pt.project_id = v_project and pt.id = t.v::uuid)
      loop
        insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
        values (app.uuidv7(), app.org_id(), v_project, 'register_entry', v_risk, 'plan_task', v_task, 'threatens', app.user_id());
      end loop;
      for v_entry in
        select distinct e.v::uuid from public.rehearsal_sign s, jsonb_array_elements_text(coalesce(s.facts->'entryIds', '[]'::jsonb)) e(v)
        where s.rehearsal_id = v_rehearsal and s.ref = any (v_signs)
          and exists (select 1 from public.register_entry re where re.project_id = v_project and re.id = e.v::uuid and re.state = 'confirmed')
      loop
        insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
        values (app.uuidv7(), app.org_id(), v_project, 'register_entry', v_risk, 'register_entry', v_entry, 'related', app.user_id());
      end loop;
    end if;
  end if;
  -- An answer of an earlier day can't be taken back, so what it replaced is let go.
  select case when a.answered_on = p_today then to_jsonb(a) else to_jsonb(a) - 'replaced' end into v_replaced
  from public.rehearsal_answer a where a.way_id = p_item or a.sign_id = p_item;
  delete from public.rehearsal_answer a where a.way_id = p_item or a.sign_id = p_item;
  v_id := app.uuidv7();
  insert into public.rehearsal_answer (id, org_id, project_id, rehearsal_id, way_id, sign_id, answer, reason, risk_id, scenario_id, answered_by, answered_on, replaced)
  values (v_id, app.org_id(), v_project, v_rehearsal, case when v_way then p_item end, case when not v_way then p_item end, p_answer,
          case when p_answer in ('covered', 'not_likely') then nullif(btrim(p_reason), '') end,
          case when p_answer = 'risk' then v_risk end, case when p_answer = 'tried' then p_scenario end, app.user_id(), p_today, v_replaced);
  return v_id;
end $$;

-- Whether the caller can take back this answer on the project's day.
create function app.may_take_back_rehearsal_answer(p_answer uuid, p_today date) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.rehearsal_answer a
    where a.id = p_answer and a.org_id = app.org_id() and app.manages_project(a.project_id)
      and a.answered_by = app.user_id() and a.answered_on = p_today
      and not exists (select 1 from public.rehearsal r where r.project_id = a.project_id and r.id > a.rehearsal_id)
      and (a.risk_id is null or a.replaced->>'risk_id' = a.risk_id::text
           or exists (select 1 from public.register_entry e where e.id = a.risk_id and (e.state = 'set_aside' or (e.state = 'draft' and e.version = 1)))))
$$;

create function app.take_back_rehearsal_answer(p_item uuid, p_today date) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.rehearsal_answer;
begin
  select x.* into a from public.rehearsal_answer x where (x.way_id = p_item or x.sign_id = p_item) and x.org_id = app.org_id();
  if a.id is null or not app.manages_project(a.project_id) then
    raise exception 'answer not found' using errcode = 'P0002';
  end if;
  if not app.may_take_back_rehearsal_answer(a.id, p_today) then
    raise exception 'an answer is taken back on its own day by whoever gave it, while nothing stands on it' using errcode = '22023';
  end if;
  if a.risk_id is not null and a.replaced->>'risk_id' is distinct from a.risk_id::text then
    update public.register_entry e set state = 'set_aside' where e.id = a.risk_id and e.state = 'draft';
  end if;
  delete from public.rehearsal_answer x where x.id = a.id;
  -- Its row said who answered and when, so the audit log says that it was taken back.
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), a.org_id, a.project_id, app.user_id(), 'rehearsal.take_back', 'rehearsal_answer', a.id,
          jsonb_strip_nulls(jsonb_build_object('way', a.way_id, 'sign', a.sign_id, 'answer', a.answer, 'risk', a.risk_id)));
  if a.replaced is not null then
    -- A scenario removed since leaves the answer as it was given, as migration 0103 has it.
    if not exists (select 1 from public.scenario s where s.project_id = a.project_id and s.id = (a.replaced->>'scenario_id')::uuid) then
      a.replaced := a.replaced || '{"scenario_id": null}';
    end if;
    insert into public.rehearsal_answer select (jsonb_populate_record(null::public.rehearsal_answer, a.replaced)).*;
  end if;
end $$;

revoke all on function app.may_take_back_rehearsal_answer(uuid, date), app.take_back_rehearsal_answer(uuid, date) from public;
grant execute on function app.may_take_back_rehearsal_answer(uuid, date), app.take_back_rehearsal_answer(uuid, date) to almodeer_app;
