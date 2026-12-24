-- Someone removed is no longer somebody who can answer (docs/delivery-and-agile.md section 4.7).
--
-- A person of a project keeps the account they signed in with, so that what they did reads as theirs. Whether they could answer for
-- themselves was read from that alone: once they were removed, their work went on waiting for a check-in that nobody could give, "Not
-- heard yet" offered to ask them, and a manager could not write down what they had said. `app.has_account` says whether they can: they
-- have an account, and it still opens the project. What needs to know asks it, the server too.
--
-- And somebody who is invited again is the person they were on the project, with the work that is theirs.

-- Whether this person signs in to the project: an account that is on it. One whose access ended when the project was archived, and who
-- was not brought back with it, is not; while it is archived it reads as it stood. It is asked for each person a list names, so it is
-- written, as migration 0142 has the others, for a connection to keep its plan.
create function app.has_account(p_person uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return exists (
    select 1 from public.person pe
    join public.project pr on pr.id = pe.project_id
    join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id
    where pe.id = p_person and pe.org_id = app.org_id() and app.can_see_project(pe.project_id)
      and (pm.access_ended_at is null or pr.archived_at is not null));
end $$;
revoke execute on function app.has_account(uuid) from public;
grant execute on function app.has_account(uuid) to almodeer_app;

-- Checking in, as migration 0044 has it: the managers, and the team lead on a backlog item, write down what an owner said who can't say it
-- here. The check-in is the owner's, and whoever wrote it down is on it.
create or replace function app.check_in(p_task uuid, p_person uuid, p_confidence confidence, p_percent smallint, p_note text,
  p_draft uuid, p_today date)
returns table (checkin_id uuid, task_version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t record;
  owner record;
  v_id uuid := app.uuidv7();
  v_version integer;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_source text;
begin
  select pt.id, pt.org_id, pt.project_id, pt.version, pt.percent_complete, pt.backlog_rank into t
  from public.plan_task pt where pt.id = p_task and pt.org_id = app.org_id();
  if t.id is null or not app.can_see_project(t.project_id) then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.plan_task c where c.parent_id = t.id) then
    raise exception 'a summary task rolls up its progress' using errcode = '22023';
  end if;
  select pe.id, pe.user_id into owner
  from public.person pe join public.task_assignment a on a.person_id = pe.id and a.task_id = t.id
  where pe.id = p_person;
  if owner.id is null then
    raise exception 'not an owner of this commitment' using errcode = '22023';
  end if;
  if owner.user_id is distinct from app.user_id()
     and not (not app.has_account(owner.id)
              and (app.manages_project(t.project_id) or (t.backlog_rank is not null and app.runs_sprints(t.project_id)))) then
    raise exception 'only the owner checks in' using errcode = '42501';
  end if;
  if p_today is null then
    raise exception 'the project date is required' using errcode = '22023';
  end if;
  if p_draft is not null then
    if v_note is null then
      raise exception 'a confirmed draft carries its note' using errcode = '22023';
    end if;
    update public.progress_draft d set outcome = 'confirmed', updated_at = now(), version = d.version + 1
    where d.id = p_draft and d.task_id = t.id and d.person_id = owner.id and d.status = 'succeeded' and d.outcome is null
    returning case when d.note = v_note then 'draft' else 'owner' end into v_source;
    if not found then
      raise exception 'draft not available' using errcode = '22023';
    end if;
  elsif v_note is not null then
    v_source := 'owner';
  end if;
  insert into public.commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, percent_complete, note, note_source,
    draft_id, checked_on, created_by)
  values (v_id, t.org_id, t.project_id, t.id, owner.id, p_confidence, p_percent, v_note, v_source, p_draft, p_today, app.user_id());
  if p_percent is not null and p_percent <> t.percent_complete then
    update public.plan_task
    set percent_complete = p_percent,
        status = case when p_percent = 100 then 'done'::task_status when p_percent = 0 then 'not_started'::task_status else 'in_progress'::task_status end,
        updated_at = now(), version = version + 1
    where id = t.id
    returning version into v_version;
  else
    v_version := t.version;
  end if;
  return query select v_id, v_version;
end $$;

-- "Not heard yet", as migration 0173 has it, with who can be asked in the app.
create or replace function app.not_heard(p_project uuid)
returns table (kind text, record_id uuid, party_id uuid, facts jsonb)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp
begin atomic
  -- Unfinished tasks with owners: the latest check-in by any of them, and whose side they are on.
  select 'commitment', t.id, (select pe.party_id from public.task_assignment a join public.person pe on pe.id = a.person_id
                              join public.party pa on pa.id = pe.party_id
                              where a.task_id = t.id and pa.kind <> 'internal' order by a.created_at limit 1),
    jsonb_build_object('name', t.name,
      'owners', (select jsonb_agg(jsonb_build_object('personId', pe.id, 'ourSide', pa.kind = 'internal', 'hasAccount', app.has_account(pe.id)) order by a.created_at)
                 from public.task_assignment a join public.person pe on pe.id = a.person_id join public.party pa on pa.id = pe.party_id where a.task_id = t.id),
      'lastCheckin', (select max(c.checked_on) from public.commitment_checkin c join public.task_assignment a on a.task_id = c.task_id and a.person_id = c.person_id
                      where c.task_id = t.id))
  from public.plan_task t
  where t.project_id = p_project and app.manages_project(p_project) and t.percent_complete < 100
    and exists (select 1 from public.task_assignment a where a.task_id = t.id)
    and not exists (select 1 from public.plan_task ch where ch.parent_id = t.id)
  union all
  -- Each party outside our organisation, and the last word recorded from it: a check-in by any of its
  -- people, an acceptance or defect list, an outcome on a document sent to it, a request from it.
  select 'party', pa.id, pa.id,
    jsonb_build_object('name', pa.name, 'partyKind', pa.kind::text, 'lastWord', (select max(w.on_day) from (
        select c.checked_on as on_day from public.commitment_checkin c join public.person pe on pe.id = c.person_id where pe.party_id = pa.id
        union all select coalesce(ac.accepted_on, ac.defects_on) from public.acceptance ac where ac.party_id = pa.id and ac.status in ('accepted', 'defects')
        union all select o.outcome_on from public.outgoing o where o.to_party_id = pa.id and o.outcome_on is not null
        union all select cr.received_on from public.change_request cr join public.person pe on pe.id = cr.from_person_id where pe.party_id = pa.id) w))
  from public.party pa
  where pa.project_id = p_project and app.manages_project(p_project) and pa.kind in ('client', 'vendor')
  union all
  -- Deliveries with a party for review, and whether the contract counts its silence as accepting.
  select 'review', ac.id, ac.party_id,
    jsonb_build_object('taskId', ac.task_id, 'taskName', t.name, 'partyName', pa.name, 'deliveredOn', ac.delivered_on, 'reviewDue', ac.review_due,
      'silenceAccepts', coalesce(r.on_silence = 'deemed_accepted', false), 'silenceClause', r.silence_fact_label)
  from public.acceptance ac join public.plan_task t on t.id = ac.task_id join public.party pa on pa.id = ac.party_id
  left join public.due_rule r on r.id = ac.review_rule_id
  where ac.project_id = p_project and app.manages_project(p_project) and ac.status = 'delivered' and ac.review_due is not null
  union all
  -- Documents sent that ask for an answer and have none recorded.
  select 'reply', o.id, o.to_party_id,
    jsonb_build_object('documentKind', o.kind::text, 'sequence', app.paper_number(o.kind, o.content, o.sequence), 'title', o.title, 'sentOn', o.sent_on, 'dueOn', o.due_on)
  from public.outgoing o
  where o.project_id = p_project and app.manages_project(p_project) and o.status = 'sent' and o.outcome is null
    and o.kind::text in ('payment_request', 'change_request')
  union all
  -- Questions put to the sponsor and not yet decided, dated by the project's day they were raised: the
  -- time they were asked is the clock's, which a pinned day does not move.
  select 'reply', d.id, null::uuid,
    jsonb_build_object('documentKind', 'question', 'title', d.question, 'sentOn', d.raised_on, 'dueOn', d.decide_by)
  from public.decision d
  where d.project_id = p_project and app.manages_project(p_project) and d.status = 'open' and d.asked_at is not null
  union all
  -- Open dependencies and risks, with the last word recorded on each.
  select e.kind::text, e.id, null::uuid,
    jsonb_build_object('title', e.title, 'neededBy', e.fields->>'neededBy', 'reviewOn', e.review_on, 'lastReviewedOn', e.last_reviewed_on,
      'raisedOn', e.raised_on, 'owner', case when e.owner_person_id is null then null else (
        select jsonb_build_object('personId', pe.id, 'partyId', pe.party_id, 'ourSide', pa.kind = 'internal', 'hasAccount', app.has_account(pe.id))
        from public.person pe join public.party pa on pa.id = pe.party_id where pe.id = e.owner_person_id) end)
  from public.register_entry e
  where e.project_id = p_project and app.manages_project(p_project) and e.state = 'confirmed' and e.status = 'open'
    and e.kind in ('dependency', 'risk')
  union all
  -- The answers given, the latest last, with the state of a message prepared.
  select 'answer', n.id, null::uuid,
    jsonb_build_object('lineKey', n.line_key, 'answer', n.answer, 'note', n.note, 'answeredOn', n.answered_on, 'quietUntil', n.quiet_until,
      'recordOn', n.record_on, 'askedOwners', n.asked_person_ids is not null, 'outgoingId', n.outgoing_id,
      'outgoingStatus', o.status::text, 'sentOn', o.sent_on, 'answeredAt', n.answered_at)
  from public.not_heard_answer n left join public.outgoing o on o.id = n.outgoing_id
  where n.project_id = p_project and app.manages_project(p_project);
end;

-- "Ask for word", as migration 0104 has it.
create or replace function app.ask_for_word(p_project uuid, p_key text, p_people uuid[], p_party uuid, p_title text, p_language locale, p_content jsonb)
returns uuid
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  -- The project's day, pinned in development and tests (app.today), as app.project_day gives it.
  v_today date := coalesce(nullif(current_setting('app.today', true), '')::date,
    (select (now() at time zone pr.time_zone)::date from public.project pr where pr.id = p_project));
  v_outgoing uuid;
begin
  if not app.manages_project(p_project) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if (p_people is null) = (p_party is null) then raise exception 'invalid' using errcode = '22023'; end if;
  if exists (select 1 from public.not_heard_answer n left join public.outgoing o on o.id = n.outgoing_id
             where n.project_id = p_project and n.line_key = p_key and n.answer = 'asked' and n.quiet_until >= v_today
               and (o.id is null or o.status <> 'cancelled')) then
    raise exception 'alreadyAsked' using errcode = '22023';
  end if;
  if p_people is not null then
    -- Only owners on our side with an account: a note reaches no one else.
    if cardinality(p_people) = 0 or exists (
         select 1 from unnest(p_people) x(id)
         where not exists (select 1 from public.person pe join public.party pa on pa.id = pe.party_id
                           where pe.id = x.id and pe.project_id = p_project and pa.kind = 'internal' and app.has_account(pe.id))) then
      raise exception 'notOurSide' using errcode = '22023';
    end if;
  else
    if not exists (select 1 from public.party pa where pa.id = p_party and pa.project_id = p_project and pa.kind in ('client', 'vendor')) then
      raise exception 'notAParty' using errcode = '22023';
    end if;
    v_outgoing := app.uuidv7();
    insert into public.outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, created_by)
    values (v_outgoing, app.org_id(), p_project, 'word_request', 1, p_title, p_language, p_party, p_content, repeat('0', 64), app.user_id());
  end if;
  insert into public.not_heard_answer (id, org_id, project_id, line_key, answer, answered_on, quiet_until, asked_person_ids, outgoing_id, answered_by)
  values (v_id, app.org_id(), p_project, p_key, 'asked', v_today, app.add_working_days(p_project, v_today, 10), p_people, v_outgoing, app.user_id());
  return v_id;
end $$;

-- Accepting an invitation, as migration 0141 has it. Whoever was on the project before is the same person there, whether or not an
-- address was ever written beside their name, and an access that ended with an archiving is theirs again.
create or replace function app.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  inv public.invitation;
  v_email text;
  v_verified boolean;
  v_existing org_role;
  v_inviter org_role;
  v_party uuid;
  v_person uuid;
  rank constant org_role[] := array['guest', 'member', 'portfolio_lead', 'admin', 'owner']::org_role[];
begin
  if app.user_id() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select email, email_verified into v_email, v_verified from public.app_user where id = app.user_id();
  select * into inv from public.invitation where id = p_invitation for update;
  -- An unconfirmed address reads as no invitation at all, so nothing about it is revealed.
  if inv.id is null or inv.email <> v_email or not coalesce(v_verified, false) then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at <= now() then
    raise exception 'invitation no longer valid' using errcode = '22023';
  end if;

  perform set_config('app.org_id', inv.org_id::text, true);

  select role into v_existing from public.membership where org_id = inv.org_id and user_id = app.user_id();
  if v_existing is null then
    insert into public.membership (id, org_id, user_id, role) values (app.uuidv7(), inv.org_id, app.user_id(), inv.org_role);
  elsif array_position(rank, inv.org_role) > array_position(rank, v_existing) then
    -- Client and vendor representatives are guests (docs/prd.md 3.1). Raising one to member would
    -- also widen what they see on the project where they represent the client or vendor.
    if exists (select 1 from public.project_member pm
               where pm.org_id = inv.org_id and pm.user_id = app.user_id() and pm.role in ('client_rep', 'vendor_rep')) then
      raise exception 'a client or vendor representative stays a guest' using errcode = '42501';
    end if;
    -- Only an owner or administrator raises someone's organisation role, as they would in the
    -- members list. Anyone else's invitation adds the person to the project and nothing more.
    select role into v_inviter from public.membership where org_id = inv.org_id and user_id = inv.invited_by;
    if v_inviter in ('owner', 'admin') then
      update public.membership set role = inv.org_role, updated_at = now(), version = version + 1
      where org_id = inv.org_id and user_id = app.user_id();
    end if;
  end if;

  if inv.project_id is not null then
    v_party := inv.party_id;
    if v_party is null then
      -- Our own side is only ever the default for our own people.
      if exists (select 1 from public.membership where org_id = inv.org_id and user_id = app.user_id() and role = 'guest') then
        raise exception 'a guest needs the party they come from' using errcode = '22023';
      end if;
      select id into v_party from public.party
      where project_id = inv.project_id and kind = 'internal' order by created_at limit 1;
      if v_party is null then raise exception 'project has no internal party' using errcode = '23502'; end if;
    end if;
    select id into v_person from public.person
    where project_id = inv.project_id and party_id = v_party and (user_id = app.user_id() or lower(email) = v_email)
    order by (user_id = app.user_id()) desc nulls last, created_at limit 1;
    if v_person is not null then
      update public.person set user_id = app.user_id(), updated_at = now(), version = version + 1
      where id = v_person and user_id is null;
    end if;
    insert into public.project_member (id, org_id, project_id, user_id, role, party_id, person_id)
    values (app.uuidv7(), inv.org_id, inv.project_id, app.user_id(), inv.project_role, v_party, v_person)
    on conflict (project_id, user_id) do update
      set role = excluded.role, party_id = excluded.party_id,
          person_id = coalesce(project_member.person_id, excluded.person_id),
          access_ended_at = null,
          updated_at = now(), version = project_member.version + 1;
  end if;

  update public.invitation set accepted_at = now(), accepted_by = app.user_id() where id = inv.id;
  return inv.org_id;
end $$;
