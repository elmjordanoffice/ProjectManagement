-- Working hours, proposing a meeting, looking for times, and answering them in the app or by a link (docs/meetings-and-minutes.md sections 4 to 7).

-- The project's now. Where a day is pinned, as in the demo and the tests, it is that day at the clock's own time there.
create function app.project_now(p uuid) returns timestamptz
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when nullif(current_setting('app.today', true), '') is null then now()
    else (app.project_day(p) + (now() at time zone pr.time_zone)::time) at time zone pr.time_zone end
  from public.project pr where pr.id = p
$$;

create function app.log_meeting(p_org uuid, p_project uuid, p_action text, p_type text, p_subject uuid, p_details jsonb) returns void
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), p_org, p_project, app.user_id(), p_action, p_type, p_subject, p_details)
$$;

/* ------------------------------------------------------------------------------------------------ working hours */

-- A time zone that the database knows, by name. One it doesn't would make every later reading of these hours fail.
create function app.known_zone(p_zone text) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from pg_timezone_names z where z.name = p_zone)
$$;

-- Saves the hours of one: a party's (its managers), the organisation's (its owners and admins) or the caller's own (nobody else).
create function app.save_working_hours(p_of text, p_party uuid, p_hours jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid;
  v_user uuid;
  v_id uuid;
  v_days smallint[];
begin
  if app.org_role() is null then raise exception 'not a member' using errcode = '42501'; end if;
  if p_of = 'organisation' then
    if app.org_role() not in ('owner', 'admin') then raise exception 'only owners and admins set the organisation''s hours' using errcode = '42501'; end if;
  elsif p_of = 'party' then
    select pa.project_id into v_project from public.party pa where pa.id = p_party and pa.org_id = app.org_id();
    if v_project is null or not app.manages_project(v_project) then raise exception 'party not found' using errcode = 'P0002'; end if;
  elsif p_of = 'mine' then
    v_user := app.user_id();
  else
    raise exception 'invalid' using errcode = '23514';
  end if;
  if not app.known_zone(p_hours->>'zone') then raise exception 'unknownZone' using errcode = '22023'; end if;
  select array_agg(distinct d::smallint order by d::smallint) into v_days from jsonb_array_elements_text(p_hours->'days') d;
  select w.id into v_id from public.working_pattern w
  where w.org_id = app.org_id() and w.party_id is not distinct from (case when p_of = 'party' then p_party end) and w.user_id is not distinct from v_user;
  insert into public.working_pattern (id, org_id, project_id, party_id, user_id, time_zone, days, starts_at, ends_at, prayer, prayer_city, prayer_method, prayer_buffer_minutes)
  values (coalesce(v_id, app.uuidv7()), app.org_id(), v_project, case when p_of = 'party' then p_party end, v_user, p_hours->>'zone', v_days,
    (p_hours->>'from')::time, (p_hours->>'to')::time, p_hours->>'prayer', p_hours->>'city', p_hours->>'method', (p_hours->>'minutes')::smallint)
  on conflict (id) do update set time_zone = excluded.time_zone, days = excluded.days, starts_at = excluded.starts_at, ends_at = excluded.ends_at, prayer = excluded.prayer,
    prayer_city = excluded.prayer_city, prayer_method = excluded.prayer_method, prayer_buffer_minutes = excluded.prayer_buffer_minutes, updated_at = now(),
    version = working_pattern.version + 1;
  -- That a party's or the organisation's hours were set is on record, and never what they are. A person's own leave no line at all.
  if p_of <> 'mine' then
    perform app.log_meeting(app.org_id(), v_project, 'working_hours.save', case when p_of = 'party' then 'party' else 'organisation' end, coalesce(p_party, app.org_id()), '{}');
  end if;
end $$;

-- Takes hours back, so what holds without them holds again.
create function app.clear_working_hours(p_of text, p_party uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid;
begin
  if p_of = 'party' then
    select pa.project_id into v_project from public.party pa where pa.id = p_party and pa.org_id = app.org_id();
    if v_project is null or not app.manages_project(v_project) then raise exception 'party not found' using errcode = 'P0002'; end if;
    delete from public.working_pattern w where w.party_id = p_party;
    if found then perform app.log_meeting(app.org_id(), v_project, 'working_hours.clear', 'party', p_party, '{}'); end if;
  elsif p_of = 'mine' then
    delete from public.working_pattern w where w.org_id = app.org_id() and w.user_id = app.user_id();
  else
    raise exception 'invalid' using errcode = '23514';
  end if;
end $$;

-- The hours that hold for one of a project's people: their own, else their party's, else the organisation's. With none of them, the project's own
-- working days and time zone, nine to five. For the functions here alone: it reads a person's own hours.
create function app.hours_of(p_project uuid, p_person uuid) returns public.working_pattern
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pe public.person;
  w public.working_pattern;
  u public.working_pattern;
begin
  select * into pe from public.person x where x.id = p_person and x.project_id = p_project;
  select * into u from public.working_pattern x where x.party_id = pe.party_id;
  if u.id is null then
    select x.* into u from public.working_pattern x join public.project pr on pr.org_id = x.org_id where pr.id = p_project and x.party_id is null and x.user_id is null;
  end if;
  if u.id is null then
    select pr.time_zone, pr.working_weekdays, time '09:00', time '17:00', 'off' into u.time_zone, u.days, u.starts_at, u.ends_at, u.prayer
    from public.project pr where pr.id = p_project;
  end if;
  select x.* into w from public.working_pattern x join public.project pr on pr.org_id = x.org_id where pr.id = p_project and x.user_id = pe.user_id;
  if w.id is null then return u; end if;
  if w.prayer = 'usual' then
    w.prayer := u.prayer; w.prayer_city := u.prayer_city; w.prayer_method := u.prayer_method; w.prayer_buffer_minutes := u.prayer_buffer_minutes;
  end if;
  return w;
end $$;

-- What holds for the caller while they have set no hours of their own, and whose it is: the zone, the days and the hours, and never whether the times
-- of prayer are kept free there. Without a project, and for an organisation that has set none, the days and zone of its projects' calendar.
create function app.usual_hours(p_project uuid) returns table (of_what text, of_name text, time_zone text, days smallint[], starts_at time, ends_at time)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if app.org_role() is null or (p_project is not null and app.project_role(p_project) is null) then return; end if;
  return query
    select 'party', pa.name, w.time_zone, w.days, w.starts_at, w.ends_at
    from public.project_member pm join public.party pa on pa.id = pm.party_id join public.working_pattern w on w.party_id = pa.id
    where pm.project_id = p_project and pm.user_id = app.user_id() and pm.org_id = app.org_id();
  if found then return; end if;
  return query
    select 'organisation', o.name, w.time_zone, w.days, w.starts_at, w.ends_at
    from public.organisation o join public.working_pattern w on w.org_id = o.id and w.party_id is null and w.user_id is null where o.id = app.org_id();
  if found then return; end if;
  return query
    select 'organisation', o.name, coalesce(pr.time_zone, 'Asia/Riyadh'), coalesce(pr.working_weekdays, '{0,1,2,3,4}'), time '09:00', time '17:00'
    from public.organisation o
    left join lateral (
      select x.time_zone, x.working_weekdays from public.project x
      where x.org_id = o.id and (x.id = p_project or (p_project is null and app.project_role(x.id) is not null)) order by x.created_at limit 1) pr on true
    where o.id = app.org_id();
end $$;

/* ------------------------------------------------------------------------------------------------ proposing */

-- The proposal, held for the change that follows, for somebody who may make it. 'mine': who proposed it. 'arranges': they or a manager.
create function app.proposal_to_change(p_proposal uuid, p_who text) returns public.meeting_proposal
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
begin
  select * into mp from public.meeting_proposal x where x.id = p_proposal and x.org_id = app.org_id() for update;
  if mp.id is null or not app.reads_proposal(mp.id) then raise exception 'proposal not found' using errcode = 'P0002'; end if;
  if not app.arranges_proposal(mp.id) or (p_who = 'mine' and mp.proposed_by is distinct from app.user_id()) then
    raise exception 'not theirs to change' using errcode = '42501';
  end if;
  if mp.status in ('booked', 'cancelled') then raise exception 'meetingSettled' using errcode = '22023'; end if;
  if exists (select 1 from public.booking b where b.proposal_id = mp.id and b.status = 'confirmed') then raise exception 'bookingUnderWay' using errcode = '22023'; end if;
  return mp;
end $$;

-- Looks for times, as who proposed: whoever's answer or press it was, only they may ask for their colleagues' free times.
create function app.look_for_times(p_proposal uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
begin
  update public.meeting_proposal x set finding = true, find_failed = false, no_more = false, updated_at = now() where x.id = p_proposal and not x.finding returning * into mp;
  if mp.id is null then return; end if;
  insert into public.job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), mp.org_id, 'find_slots', mp.id, mp.proposed_by);
end $$;

-- After an answer, or a change of who is needed: the best of the times on offer that suits everybody needed is agreed, until the booking. Where
-- everybody needed has answered every one of them and none suits them all, three more are looked for.
create function app.settle_answers(p_proposal uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
  v_agreed uuid;
  v_all_answered boolean;
begin
  select * into mp from public.meeting_proposal x where x.id = p_proposal;
  if mp.round = 0 or mp.status not in ('collecting', 'agreed', 'no_slot') then return; end if;
  select so.id into v_agreed from public.slot_offer so
  where so.proposal_id = mp.id and so.round = mp.round
    and not exists (select 1 from public.invitee i where i.proposal_id = mp.id and i.needed
      and not exists (select 1 from public.slot_answer a where a.offer_id = so.id and a.invitee_id = i.id and a.suits))
  order by so.position limit 1;
  -- Where no other time was left, one of the last ones can still come to suit everybody, when somebody thinks again.
  if v_agreed is null and mp.status = 'no_slot' then return; end if;
  if v_agreed is distinct from mp.agreed_offer then
    update public.meeting_proposal x set agreed_offer = v_agreed, status = case when v_agreed is null then 'collecting' else 'agreed' end, stuck = null, updated_at = now() where x.id = mp.id;
  end if;
  if v_agreed is not null then return; end if;
  select not exists (
    select 1 from public.slot_offer so cross join public.invitee i
    where so.proposal_id = mp.id and so.round = mp.round and i.proposal_id = mp.id and i.needed
      and not exists (select 1 from public.slot_answer a where a.offer_id = so.id and a.invitee_id = i.id)) into v_all_answered;
  if v_all_answered then perform app.look_for_times(mp.id); end if;
end $$;

-- Proposes a meeting and starts looking for times. Somebody on the project is asked only where the caller can see them there (docs/architecture.md
-- section 4.1); anybody else by a name and an address.
create function app.propose_meeting(p_project uuid, p_purpose text, p_minutes integer, p_earliest date, p_latest date, p_place_kind text, p_place text, p_people jsonb, p_others jsonb)
returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_org uuid := app.org_id();
  v_me uuid;
  v_position smallint := 0;
  x record;
begin
  if app.project_role(p_project) is null then raise exception 'project not found' using errcode = 'P0002'; end if;
  if app.project_archived(p_project) then raise exception 'projectArchived' using errcode = '22023'; end if;
  if not app.may_propose(p_project) then raise exception 'an observer proposes no meeting' using errcode = '42501'; end if;
  if nullif(btrim(coalesce(p_purpose, '')), '') is null then raise exception 'purposeNeeded' using errcode = '22023'; end if;
  if p_earliest <= app.project_day(p_project) then raise exception 'dayPassed' using errcode = '22023'; end if;
  v_me := app.my_person(p_project);
  if v_me is null then raise exception 'not one of the project''s people' using errcode = '42501'; end if;
  insert into public.meeting_proposal (id, org_id, project_id, proposed_by, purpose, length_minutes, earliest, latest, place_kind, place, finding)
  values (v_id, v_org, p_project, app.user_id(), btrim(p_purpose), p_minutes, p_earliest, p_latest, p_place_kind, nullif(btrim(coalesce(p_place, '')), ''), false);
  insert into public.invitee (id, org_id, project_id, proposal_id, position, person_id, needed, proposes) values (app.uuidv7(), v_org, p_project, v_id, 0, v_me, true, true);
  for x in select (e->>'person')::uuid as person, (e->>'needed')::boolean as needed from jsonb_array_elements(p_people) with ordinality as t(e, n) order by n loop
    continue when x.person = v_me;
    if not exists (select 1 from public.person pe where pe.id = x.person and pe.project_id = p_project and app.party_visible(pe.party_id)) then
      raise exception 'person not found' using errcode = 'P0002';
    end if;
    v_position := v_position + 1;
    insert into public.invitee (id, org_id, project_id, proposal_id, position, person_id, needed) values (app.uuidv7(), v_org, p_project, v_id, v_position, x.person, x.needed);
  end loop;
  for x in select btrim(e->>'name') as name, lower(btrim(e->>'email')) as email, (e->>'needed')::boolean as needed from jsonb_array_elements(p_others) with ordinality as t(e, n) order by n loop
    v_position := v_position + 1;
    insert into public.invitee (id, org_id, project_id, proposal_id, position, name, email, needed) values (app.uuidv7(), v_org, p_project, v_id, v_position, x.name, x.email, x.needed);
  end loop;
  if v_position = 0 then raise exception 'nobodyAsked' using errcode = '22023'; end if;
  if v_position > 50 then raise exception 'tooManyAsked' using errcode = '22023'; end if;
  perform app.log_meeting(v_org, p_project, 'meeting.propose', 'meeting_proposal', v_id, jsonb_build_object('asked', v_position));
  perform app.look_for_times(v_id);
  return v_id;
end $$;

-- Three more times, where those on offer won't do. One that was agreed stands again if no other is found.
create function app.offer_more_times(p_proposal uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal := app.proposal_to_change(p_proposal, 'mine');
begin
  update public.meeting_proposal set status = 'collecting', agreed_offer = null, stuck = null where id = mp.id;
  perform app.look_for_times(mp.id);
end $$;

-- Looks for times under other terms: to a later day, for a shorter meeting, or both. Times already offered keep the length they were offered with.
create function app.change_terms(p_proposal uuid, p_latest date, p_minutes integer) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal := app.proposal_to_change(p_proposal, 'mine');
begin
  if coalesce(p_latest, mp.latest) < mp.latest or coalesce(p_minutes, mp.length_minutes) > mp.length_minutes
     or (coalesce(p_latest, mp.latest) = mp.latest and coalesce(p_minutes, mp.length_minutes) = mp.length_minutes) then
    raise exception 'invalid' using errcode = '23514';
  end if;
  update public.meeting_proposal set latest = coalesce(p_latest, latest), length_minutes = coalesce(p_minutes, length_minutes), status = 'collecting', agreed_offer = null, stuck = null,
    updated_at = now() where id = mp.id;
  perform app.look_for_times(mp.id);
end $$;

-- Makes somebody needed, or not. It can settle the times on offer, or open some up where none was left.
create function app.set_needed(p_invitee uuid, p_needed boolean) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  i public.invitee;
  mp public.meeting_proposal;
begin
  select * into i from public.invitee x where x.id = p_invitee and x.org_id = app.org_id();
  if i.id is null then raise exception 'invitee not found' using errcode = 'P0002'; end if;
  mp := app.proposal_to_change(i.proposal_id, 'mine');
  if i.proposes then raise exception 'proposerNeeded' using errcode = '22023'; end if;
  if i.needed = p_needed then return; end if;
  update public.invitee set needed = p_needed where id = i.id;
  if mp.status = 'no_slot' then
    update public.meeting_proposal set status = 'collecting', stuck = null where id = mp.id;
    perform app.look_for_times(mp.id);
  else
    perform app.settle_answers(mp.id);
  end if;
end $$;

-- Ends a proposal. Nobody is told by it, and every link of it stops.
create function app.cancel_proposal(p_proposal uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal := app.proposal_to_change(p_proposal, 'arranges');
begin
  update public.meeting_proposal set status = 'cancelled', cancelled_at = now(), cancelled_by = app.user_id(), finding = false, updated_at = now() where id = mp.id;
  perform app.log_meeting(mp.org_id, mp.project_id, 'meeting.cancel_proposal', 'meeting_proposal', mp.id, '{}');
end $$;

-- What somebody was arranging ends when they leave the project, or may no longer propose there: nobody could book it. Archiving ends nothing.
create function app.end_their_proposals() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'UPDATE' and new.access_ended_at is null and new.role <> 'observer' then return null; end if;
  if not exists (select 1 from public.project pr where pr.id = old.project_id and pr.archived_at is null) then return null; end if;
  update public.meeting_proposal set status = 'cancelled', cancelled_at = now(), cancelled_by = app.user_id(), finding = false, updated_at = now()
  where project_id = old.project_id and proposed_by = old.user_id and status in ('collecting', 'agreed', 'no_slot');
  return null;
end $$;
create trigger project_member_proposals after delete or update of access_ended_at, role on project_member for each row execute function app.end_their_proposals();

/* ------------------------------------------------------------------------------------------------ looking for times */

-- Whether each time, for so long, lies inside the hours of each of those asked. For the two functions below alone, which say who may ask for what.
create function app.hours_hold(p_proposal uuid, p_starts timestamptz[], p_minutes integer, p_prayer jsonb) returns table (invitee_id uuid, fits boolean[])
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with asked as materialized (
    select i.id as invitee, h.time_zone, h.days, h.starts_at, h.ends_at,
      case when h.prayer = 'avoid' then h.prayer_city || '|' || h.prayer_method end as prayer, make_interval(mins => coalesce(h.prayer_buffer_minutes, 0)) as free_for
    from public.invitee i cross join lateral app.hours_of(i.project_id, i.person_id) h where i.proposal_id = p_proposal),
  hours as materialized (select distinct a.time_zone, a.days, a.starts_at, a.ends_at, a.prayer, a.free_for from asked a),
  prayers as materialized (select k.key as prayer, t.value::timestamptz as at from jsonb_each(p_prayer) k cross join lateral jsonb_array_elements_text(k.value) t),
  judged as materialized (
    select h.time_zone, h.days, h.starts_at, h.ends_at, h.prayer, h.free_for,
      array_agg(
        extract(dow from l.starts)::smallint = any (h.days) and l.starts::time >= h.starts_at and l.starts + make_interval(mins => p_minutes) <= l.starts::date + h.ends_at
        -- Times of prayer that p_prayer doesn't hold can't be kept clear of, so nothing fits rather than something that may not.
        and (h.prayer is null or (exists (select 1 from prayers p where p.prayer = h.prayer)
          and not exists (select 1 from prayers p where p.prayer = h.prayer and s.starts < p.at + h.free_for and s.starts + make_interval(mins => p_minutes) > p.at)))
        order by s.n) as fits
    from hours h cross join unnest(p_starts) with ordinality as s(starts, n) cross join lateral (select s.starts at time zone h.time_zone as starts) l
    group by 1, 2, 3, 4, 5, 6)
  select a.invitee, j.fits from asked a
  join judged j on (j.time_zone, j.days, j.starts_at, j.ends_at, j.free_for) = (a.time_zone, a.days, a.starts_at, a.ends_at, a.free_for) and j.prayer is not distinct from a.prayer
$$;

-- Who may ask, and for which times: who proposed alone, for times on the quarter hour that lie wholly between two days.
create function app.check_asked_times(p_proposal uuid, p_starts timestamptz[], p_latest date, p_minutes integer) returns void
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
  v_zone text;
begin
  select * into mp from public.meeting_proposal x where x.id = p_proposal and x.org_id = app.org_id();
  if mp.id is null or not app.reads_proposal(mp.id) then raise exception 'proposal not found' using errcode = 'P0002'; end if;
  if mp.proposed_by is distinct from app.user_id() or app.project_role(mp.project_id) is null then raise exception 'only who proposed asks' using errcode = '42501'; end if;
  select pr.time_zone into v_zone from public.project pr where pr.id = mp.project_id;
  if exists (
    select 1 from unnest(p_starts) s
    where extract(epoch from s)::numeric % 900 <> 0 or (s at time zone v_zone)::date < mp.earliest or (s + make_interval(mins => p_minutes)) at time zone v_zone > p_latest + 1) then
    raise exception 'outsideProposal' using errcode = '22023';
  end if;
end $$;

-- Whether each time lies inside the hours of each of those asked: a yes or a no for each, in the order the times were given, and nothing of why. Only
-- who proposed may ask, only for times wholly inside their own proposal's days, and the length is the proposal's own.
-- p_prayer holds the times of prayer of every city and method there is, by "city|method": which of them is whose is settled here, and never told.
create function app.invitee_availability(p_proposal uuid, p_starts timestamptz[], p_prayer jsonb) returns table (invitee_id uuid, fits boolean[])
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
begin
  select * into mp from public.meeting_proposal x where x.id = p_proposal and x.org_id = app.org_id();
  perform app.check_asked_times(p_proposal, p_starts, mp.latest, mp.length_minutes);
  return query select h.invitee_id, h.fits from app.hours_hold(p_proposal, p_starts, mp.length_minutes, p_prayer) h;
end $$;

-- The same, were the proposal to run to a later day or be for a shorter meeting: what "Look further ahead" and "Make it shorter" would open up. Asked
-- while times are being looked for and at no other time, and for no more than either press would give.
create function app.availability_if(p_proposal uuid, p_starts timestamptz[], p_latest date, p_minutes integer, p_prayer jsonb) returns table (invitee_id uuid, fits boolean[])
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
begin
  select * into mp from public.meeting_proposal x where x.id = p_proposal and x.org_id = app.org_id();
  if not mp.finding or p_latest not between mp.latest and mp.earliest + 60 or p_minutes not between 15 and mp.length_minutes then raise exception 'outsideProposal' using errcode = '22023'; end if;
  perform app.check_asked_times(p_proposal, p_starts, p_latest, p_minutes);
  return query select h.invitee_id, h.fits from app.hours_hold(p_proposal, p_starts, p_minutes, p_prayer) h;
end $$;

-- Where somebody asked is reached, and whether their calendar was read for the times on offer: for who proposed and the managers. `own_party` marks
-- those of the proposer's own party, whose calendars alone may be asked about (decision E34).
create function app.invitee_addresses(p_proposal uuid) returns table (invitee_id uuid, address text, own_party boolean, calendar_read boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select i.id, lower(coalesce(i.email, pe.email, u.email)), coalesce(pe.party_id = me.party_id, false), i.calendar_read
  from public.invitee i
  join public.meeting_proposal mp on mp.id = i.proposal_id
  join public.invitee mine on mine.proposal_id = mp.id and mine.proposes join public.person me on me.id = mine.person_id
  left join public.person pe on pe.id = i.person_id left join public.app_user u on u.id = pe.user_id
  where i.proposal_id = p_proposal and app.arranges_proposal(p_proposal)
$$;

-- The times found for the next round, kept by the search that runs as who proposed. None: where a time on offer suits everybody needed, or isn't
-- answered by all of them yet, the round stays on offer, and the page says that no other time fits. Otherwise no time is left.
create function app.record_slots(p_proposal uuid, p_offers jsonb, p_read uuid[], p_stuck jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
  v_zone text;
  v_ends timestamptz;
  v_open boolean;
  v_offer uuid;
  x record;
begin
  select * into mp from public.meeting_proposal y where y.id = p_proposal and y.org_id = app.org_id() for update;
  if mp.id is null or mp.proposed_by is distinct from app.user_id() or app.project_role(mp.project_id) is null then raise exception 'only who proposed' using errcode = '42501'; end if;
  -- Cancelled meanwhile, or agreed by an answer that came while the search ran: what it found is not needed.
  if not mp.finding or mp.status <> 'collecting' then
    update public.meeting_proposal set finding = false where id = mp.id;
    return;
  end if;
  if jsonb_array_length(p_offers) = 0 then
    select exists (
      select 1 from public.slot_offer so
      where so.proposal_id = mp.id and so.round = mp.round
        and not exists (select 1 from public.invitee i join public.slot_answer a on a.offer_id = so.id and a.invitee_id = i.id where i.proposal_id = mp.id and i.needed and not a.suits)) into v_open;
    update public.meeting_proposal set finding = false, no_more = v_open, status = case when v_open then 'collecting' else 'no_slot' end, stuck = case when not v_open then p_stuck end,
      updated_at = now() where id = mp.id;
    if v_open then perform app.settle_answers(mp.id); end if;
    return;
  end if;
  select pr.time_zone into v_zone from public.project pr where pr.id = mp.project_id;
  for x in select (e->>'starts')::timestamptz as starts, e->'reason' as reason, n from jsonb_array_elements(p_offers) with ordinality as t(e, n) order by n loop
    v_ends := x.starts + make_interval(mins => mp.length_minutes);
    if (x.starts at time zone v_zone)::date < greatest(mp.earliest, app.project_day(mp.project_id) + 1) or v_ends at time zone v_zone > mp.latest + 1 then
      raise exception 'outsideProposal' using errcode = '22023';
    end if;
    if exists (select 1 from public.slot_offer so where so.proposal_id = mp.id and so.starts_at < v_ends and so.ends_at > x.starts) then raise exception 'offeredBefore' using errcode = '22023'; end if;
    v_offer := app.uuidv7();
    insert into public.slot_offer (id, org_id, project_id, proposal_id, round, position, starts_at, ends_at, reason)
    values (v_offer, mp.org_id, mp.project_id, mp.id, mp.round + 1, x.n, x.starts, v_ends, x.reason);
    insert into public.slot_answer (offer_id, invitee_id, org_id, project_id, proposal_id, suits, via)
    select v_offer, i.id, mp.org_id, mp.project_id, mp.id, true, 'proposing' from public.invitee i where i.proposal_id = mp.id and i.proposes;
  end loop;
  update public.invitee i set calendar_read = i.id = any (p_read) where i.proposal_id = mp.id;
  update public.meeting_proposal set finding = false, round = mp.round + 1, stuck = null, updated_at = now() where id = mp.id;
  perform app.settle_answers(mp.id);
end $$;

-- The search gave up. Who proposed can ask for it again.
create function app.slots_not_found(p_proposal uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.meeting_proposal x set finding = false, find_failed = x.status = 'collecting', updated_at = now()
  where x.id = p_proposal and x.org_id = app.org_id() and x.proposed_by = app.user_id() and x.finding;
end $$;

-- Why each time was offered, and who stood in the way where none was left: for who proposed and the managers.
create function app.offer_reasons(p_proposal uuid) returns table (offer_id uuid, reason jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select so.id, so.reason from public.slot_offer so where so.proposal_id = p_proposal and app.arranges_proposal(p_proposal)
$$;
create function app.proposal_stuck(p_proposal uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select mp.stuck from public.meeting_proposal mp where mp.id = p_proposal and app.arranges_proposal(p_proposal)
$$;

/* ------------------------------------------------------------------------------------------------ answering */

-- One answer, by whichever way it came. For the two functions below alone.
create function app.keep_answer(p_offer uuid, p_invitee uuid, p_suits boolean, p_via text) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  so public.slot_offer;
  mp public.meeting_proposal;
begin
  select * into so from public.slot_offer x where x.id = p_offer;
  select * into mp from public.meeting_proposal x where x.id = so.proposal_id for update;
  if mp.status in ('booked', 'cancelled') then raise exception 'meetingSettled' using errcode = '22023'; end if;
  if exists (select 1 from public.booking b where b.proposal_id = mp.id and b.status = 'confirmed') then raise exception 'bookingUnderWay' using errcode = '22023'; end if;
  if so.round <> mp.round then raise exception 'timesChanged' using errcode = '22023'; end if;
  if p_suits is null then raise exception 'invalid' using errcode = '23514'; end if;
  insert into public.slot_answer (offer_id, invitee_id, org_id, project_id, proposal_id, suits, via) values (so.id, p_invitee, so.org_id, so.project_id, so.proposal_id, p_suits, p_via)
  on conflict (offer_id, invitee_id) do update set suits = excluded.suits, via = excluded.via, answered_at = now();
  perform app.settle_answers(mp.id);
end $$;

-- The caller's own answer to a time they were offered, and nobody else's.
create function app.answer_slot(p_offer uuid, p_suits boolean) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_invitee uuid;
begin
  select i.id into v_invitee from public.slot_offer so join public.invitee i on i.proposal_id = so.proposal_id join public.person pe on pe.id = i.person_id
  where so.id = p_offer and so.org_id = app.org_id() and pe.user_id = app.user_id() and app.project_role(so.project_id) is not null;
  if v_invitee is null then raise exception 'offer not found' using errcode = 'P0002'; end if;
  perform app.keep_answer(p_offer, v_invitee, p_suits, 'app');
end $$;

/* ------------------------------------------------------------------------------------------------ the link */

-- Makes the link of somebody without an account, for who proposed or a manager to send. It stops the one before. It ends with the proposal's last
-- day, and after 14 days.
create function app.make_slot_link(p_invitee uuid, p_token text) returns timestamptz
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  i public.invitee;
  mp public.meeting_proposal;
  v_expires timestamptz;
begin
  select * into i from public.invitee x where x.id = p_invitee and x.org_id = app.org_id();
  if i.id is null then raise exception 'invitee not found' using errcode = 'P0002'; end if;
  mp := app.proposal_to_change(i.proposal_id, 'arranges');
  if i.person_id is not null and app.has_account(i.person_id) then raise exception 'answersInApp' using errcode = '22023'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'badToken' using errcode = '22023'; end if;
  select now() + least(interval '14 days', ((mp.latest + 1)::timestamp at time zone pr.time_zone) - app.project_now(pr.id)) into v_expires from public.project pr where pr.id = mp.project_id;
  if v_expires <= now() then raise exception 'dayPassed' using errcode = '22023'; end if;
  update public.external_slot_link set revoked_at = now(), revoked_by = app.user_id() where invitee_id = i.id and revoked_at is null;
  insert into public.external_slot_link (id, org_id, project_id, proposal_id, invitee_id, token_hash, created_by, expires_at)
  values (app.uuidv7(), i.org_id, i.project_id, i.proposal_id, i.id, encode(sha256(convert_to(p_token, 'UTF8')), 'hex'), app.user_id(), v_expires);
  perform app.log_meeting(i.org_id, i.project_id, 'meeting.link', 'invitee', i.id, '{}');
  return v_expires;
end $$;
create function app.stop_slot_link(p_invitee uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  i public.invitee;
begin
  select * into i from public.invitee x where x.id = p_invitee and x.org_id = app.org_id();
  if i.id is null or not app.arranges_proposal(i.proposal_id) then raise exception 'invitee not found' using errcode = 'P0002'; end if;
  update public.external_slot_link set revoked_at = now(), revoked_by = app.user_id() where invitee_id = i.id and revoked_at is null;
  if found then perform app.log_meeting(i.org_id, i.project_id, 'meeting.stop_link', 'invitee', i.id, '{}'); end if;
end $$;
-- That the link's email went out, which the page then says.
create function app.slot_link_sent(p_invitee uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.external_slot_link l set sent_at = now() where l.invitee_id = p_invitee and l.org_id = app.org_id() and l.revoked_at is null and app.arranges_proposal(l.proposal_id);
end $$;

-- The one live link a token opens. It ends with the proposal, with the project's access to it, and once the person answers in the app instead.
create function app.live_slot_link(p_token text) returns public.external_slot_link
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.external_slot_link;
begin
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{43}$' then return null; end if;
  select x.* into l from public.external_slot_link x
  join public.meeting_proposal mp on mp.id = x.proposal_id join public.project pr on pr.id = x.project_id join public.invitee i on i.id = x.invitee_id
  where x.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and x.revoked_at is null and x.expires_at > now()
    and mp.status not in ('booked', 'cancelled') and pr.archived_at is null and app.project_day(pr.id) <= mp.latest
    and not exists (select 1 from public.booking b where b.proposal_id = mp.id and b.status = 'confirmed')
    and not exists (select 1 from public.person pe join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id and pm.access_ended_at is null where pe.id = i.person_id);
  return l;
end $$;
-- What the link's one person reads: the purpose, the length, who proposed it, the place, and the times on offer with their own answers. Nothing for a
-- token that is unknown, stopped or ended, and no difference between the three.
create function app.slot_link_view(p_token text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.external_slot_link := app.live_slot_link(p_token);
begin
  if l.id is null then return null; end if;
  return (
    select jsonb_build_object('purpose', mp.purpose, 'minutes', mp.length_minutes, 'proposedBy', u.name, 'name', coalesce(i.name, pe.name), 'zone', pr.time_zone,
      'today', app.project_day(pr.id), 'where', mp.place_kind, 'place', mp.place, 'round', mp.round,
      'offers', coalesce((
        select jsonb_agg(jsonb_build_object('id', so.id, 'startsAt', so.starts_at, 'endsAt', so.ends_at, 'suits', a.suits) order by so.position)
        from public.slot_offer so left join public.slot_answer a on a.offer_id = so.id and a.invitee_id = l.invitee_id
        where so.proposal_id = mp.id and so.round = mp.round), '[]'::jsonb))
    from public.meeting_proposal mp join public.project pr on pr.id = mp.project_id join public.app_user u on u.id = mp.proposed_by
      join public.invitee i on i.id = l.invitee_id left join public.person pe on pe.id = i.person_id
    where mp.id = l.proposal_id);
end $$;
-- An answer by the link, of its one person and to a time offered them, at most 20 a day.
create function app.answer_slot_link(p_token text, p_offer uuid, p_suits boolean) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  l public.external_slot_link := app.live_slot_link(p_token);
  v_today date;
begin
  if l.id is null then raise exception 'linkEnded' using errcode = '22023'; end if;
  if not exists (select 1 from public.slot_offer so where so.id = p_offer and so.proposal_id = l.proposal_id) then raise exception 'timesChanged' using errcode = '22023'; end if;
  v_today := app.project_day(l.project_id);
  update public.external_slot_link set answers = case when answers_on = v_today then answers + 1 else 1 end, answers_on = v_today
  where id = l.id and (answers_on is distinct from v_today or answers < 20);
  if not found then raise exception 'tooManyAnswers' using errcode = '22023'; end if;
  perform app.keep_answer(p_offer, l.invitee_id, p_suits, 'link');
end $$;

/* ------------------------------------------------------------------------------------------------ jobs and grants */

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
  'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question', 'read_archive_text',
  'make_thumbnail', 'export_archive', 'rehearse_failures', 'suggest_habit', 'draft_handover_letter', 'export_closure_pack', 'message_thumbnail', 'propose_from_conversation',
  'find_slots', 'book_meeting'));
insert into job_subject_table (kind, table_name) values ('find_slots', 'meeting_proposal'), ('book_meeting', 'booking');

revoke all on function app.project_now(uuid), app.log_meeting(uuid, uuid, text, text, uuid, jsonb), app.known_zone(text), app.save_working_hours(text, uuid, jsonb),
  app.clear_working_hours(text, uuid), app.hours_of(uuid, uuid), app.usual_hours(uuid), app.proposal_to_change(uuid, text), app.look_for_times(uuid), app.settle_answers(uuid),
  app.propose_meeting(uuid, text, integer, date, date, text, text, jsonb, jsonb), app.offer_more_times(uuid), app.change_terms(uuid, date, integer), app.set_needed(uuid, boolean),
  app.cancel_proposal(uuid), app.end_their_proposals(), app.hours_hold(uuid, timestamptz[], integer, jsonb),
  app.check_asked_times(uuid, timestamptz[], date, integer), app.invitee_availability(uuid, timestamptz[], jsonb), app.availability_if(uuid, timestamptz[], date, integer, jsonb), app.invitee_addresses(uuid), app.record_slots(uuid, jsonb, uuid[], jsonb),
  app.slots_not_found(uuid), app.offer_reasons(uuid), app.proposal_stuck(uuid), app.keep_answer(uuid, uuid, boolean, text), app.answer_slot(uuid, boolean),
  app.make_slot_link(uuid, text), app.stop_slot_link(uuid), app.slot_link_sent(uuid), app.live_slot_link(text), app.slot_link_view(text), app.answer_slot_link(text, uuid, boolean) from public;
grant execute on function app.project_now(uuid), app.save_working_hours(text, uuid, jsonb), app.clear_working_hours(text, uuid), app.usual_hours(uuid),
  app.propose_meeting(uuid, text, integer, date, date, text, text, jsonb, jsonb), app.offer_more_times(uuid), app.change_terms(uuid, date, integer), app.set_needed(uuid, boolean),
  app.cancel_proposal(uuid), app.invitee_availability(uuid, timestamptz[], jsonb), app.availability_if(uuid, timestamptz[], date, integer, jsonb), app.invitee_addresses(uuid), app.record_slots(uuid, jsonb, uuid[], jsonb), app.slots_not_found(uuid),
  app.offer_reasons(uuid), app.proposal_stuck(uuid), app.answer_slot(uuid, boolean), app.make_slot_link(uuid, text), app.stop_slot_link(uuid), app.slot_link_sent(uuid),
  app.slot_link_view(text), app.answer_slot_link(text, uuid, boolean) to almodeer_app;
