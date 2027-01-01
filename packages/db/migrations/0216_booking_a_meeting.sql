-- The one confirmation, what the calendar made of it, and meetings written in by hand (docs/meetings-and-minutes.md sections 6.3 to 6.5).

-- The time that is booked: on offer now, and suiting everybody needed. It is the one agreed, or another of those that suit.
create function app.bookable_offer(p_proposal uuid, p_offer uuid) returns public.slot_offer
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  so public.slot_offer;
begin
  select x.* into so from public.slot_offer x join public.meeting_proposal mp on mp.id = x.proposal_id and mp.round = x.round
  where x.id = p_offer and x.proposal_id = p_proposal;
  if so.id is null then raise exception 'timesChanged' using errcode = '22023'; end if;
  if exists (select 1 from public.invitee i where i.proposal_id = p_proposal and i.needed
             and not exists (select 1 from public.slot_answer a where a.offer_id = so.id and a.invitee_id = i.id and a.suits)) then
    raise exception 'notAgreed' using errcode = '22023';
  end if;
  if so.starts_at <= app.project_now(so.project_id) then raise exception 'dayPassed' using errcode = '22023'; end if;
  return so;
end $$;

-- The press that books. It is kept first, with the key that names this booking, and only then is the calendar asked, as the person who pressed. Trying
-- again the same time after a failure keeps the key, so nobody is invited twice.
create function app.confirm_booking(p_proposal uuid, p_offer uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
  b public.booking;
  so public.slot_offer;
begin
  -- Pressed twice: the first press holds.
  perform 1 from public.meeting_proposal x where x.id = p_proposal and x.org_id = app.org_id() and x.proposed_by = app.user_id() for update;
  select * into b from public.booking x where x.proposal_id = p_proposal and x.org_id = app.org_id() and x.confirmed_by = app.user_id() and x.status in ('confirmed', 'created');
  if b.id is not null and b.offer_id = p_offer then return b.id; end if;
  mp := app.proposal_to_change(p_proposal, 'mine');
  so := app.bookable_offer(mp.id, p_offer);
  insert into public.booking (id, org_id, project_id, proposal_id, offer_id, confirmed_by, idempotency_key)
  values (app.uuidv7(), mp.org_id, mp.project_id, mp.id, so.id, app.user_id(), gen_random_uuid())
  on conflict (proposal_id) do update set offer_id = excluded.offer_id, confirmed_by = excluded.confirmed_by, confirmed_at = now(), status = 'confirmed', error = null,
    idempotency_key = case when booking.offer_id = excluded.offer_id then booking.idempotency_key else excluded.idempotency_key end
  returning * into b;
  update public.meeting_proposal set agreed_offer = so.id, status = 'agreed', finding = false, updated_at = now() where id = mp.id;
  insert into public.job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), mp.org_id, 'book_meeting', b.id, app.user_id());
  perform app.log_meeting(mp.org_id, mp.project_id, 'meeting.confirm', 'meeting_proposal', mp.id, '{}');
  return b.id;
end $$;

-- What the calendar is asked with, for the job that runs as who confirmed: the key and the event's own content. The key and the addresses leave the
-- database here alone.
create function app.booking_to_make(p_booking uuid) returns table (idempotency_key uuid, purpose text, starts_at timestamptz, ends_at timestamptz, time_zone text, place_kind text, place text, people jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select b.idempotency_key, mp.purpose, so.starts_at, so.ends_at, pr.time_zone, mp.place_kind, mp.place,
    (select coalesce(jsonb_agg(jsonb_build_object('address', ad.address, 'name', coalesce(i.name, pe.name), 'needed', i.needed) order by i.position), '[]'::jsonb)
     from public.invitee i join app.invitee_addresses(mp.id) ad on ad.invitee_id = i.id left join public.person pe on pe.id = i.person_id
     where i.proposal_id = mp.id and not i.proposes and ad.address is not null)
  from public.booking b join public.meeting_proposal mp on mp.id = b.proposal_id join public.slot_offer so on so.id = b.offer_id join public.project pr on pr.id = b.project_id
  where b.id = p_booking and b.org_id = app.org_id() and b.confirmed_by = app.user_id() and mp.proposed_by = app.user_id() and b.status = 'confirmed' and app.project_role(b.project_id) is not null
$$;

-- The meeting that a proposal became, with everybody it asked. For the two functions below alone.
create function app.meeting_from_proposal(p_proposal uuid, p_offer uuid, p_provider text, p_event text, p_join text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal;
  so public.slot_offer;
  v_id uuid := app.uuidv7();
begin
  select * into so from public.slot_offer x where x.id = p_offer;
  update public.meeting_proposal x set status = 'booked', agreed_offer = so.id, finding = false, updated_at = now() where x.id = p_proposal returning * into mp;
  insert into public.meeting (id, org_id, project_id, purpose, starts_at, ends_at, place_kind, place, join_url, organiser_id, provider, event_id, proposal_id, read_at, asked_at)
  values (v_id, mp.org_id, mp.project_id, mp.purpose, so.starts_at, so.ends_at, mp.place_kind, mp.place, p_join, mp.proposed_by, p_provider, p_event, mp.id,
    case when p_event is not null then app.project_now(mp.project_id) end, case when p_event is not null then app.project_now(mp.project_id) end);
  insert into public.meeting_attendee (id, org_id, project_id, meeting_id, position, person_id, name, email, needed, organises)
  select app.uuidv7(), i.org_id, i.project_id, v_id, i.position, i.person_id, i.name, i.email, i.needed, i.proposes from public.invitee i where i.proposal_id = mp.id;
  return v_id;
end $$;

-- What came of the booking, from the job: the event, and with it the meeting; or the code of what went wrong, and the time stays agreed. Only as who
-- confirmed, and only once.
create function app.record_booking_result(p_booking uuid, p_provider text, p_event text, p_join text, p_error text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  b public.booking;
  v_id uuid;
begin
  select * into b from public.booking x where x.id = p_booking and x.org_id = app.org_id() and x.confirmed_by = app.user_id() for update;
  if b.id is null then raise exception 'booking not found' using errcode = 'P0002'; end if;
  if b.status <> 'confirmed' then raise exception 'notConfirmed' using errcode = '22023'; end if;
  if p_error is not null then
    update public.booking set status = 'failed', error = p_error where id = b.id;
    return null;
  end if;
  update public.booking set status = 'created' where id = b.id;
  v_id := app.meeting_from_proposal(b.proposal_id, b.offer_id, p_provider, p_event, p_join);
  perform app.log_meeting(b.org_id, b.project_id, 'meeting.book', 'meeting', v_id, '{}');
  return v_id;
end $$;

-- "I've booked it": who proposed put the agreed time in a calendar that Almodeer doesn't reach.
create function app.record_booked(p_proposal uuid, p_offer uuid, p_join text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  mp public.meeting_proposal := app.proposal_to_change(p_proposal, 'mine');
  so public.slot_offer := app.bookable_offer(mp.id, p_offer);
  v_id uuid;
begin
  v_id := app.meeting_from_proposal(mp.id, so.id, null, null, nullif(btrim(coalesce(p_join, '')), ''));
  perform app.log_meeting(mp.org_id, mp.project_id, 'meeting.record', 'meeting', v_id, '{}');
  return v_id;
end $$;

/* ------------------------------------------------------------------------------------------------ written in by hand */

-- A meeting written in by hand, for the change that follows: of its organiser or a manager. One that stands in a calendar is changed there, as long as
-- its organiser is on the project to read it back.
create function app.meeting_to_change(p_meeting uuid, p_version integer) returns public.meeting
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.meeting;
begin
  select * into m from public.meeting x where x.id = p_meeting and x.org_id = app.org_id() for update;
  if m.id is null or not app.reads_meeting(m.id) then raise exception 'meeting not found' using errcode = 'P0002'; end if;
  if m.organiser_id is distinct from app.user_id() and not app.manages_project(m.project_id) then raise exception 'not theirs to change' using errcode = '42501'; end if;
  if m.event_id is not null and exists (select 1 from public.project_member pm where pm.project_id = m.project_id and pm.user_id = m.organiser_id and pm.access_ended_at is null) then
    raise exception 'inTheCalendar' using errcode = '22023';
  end if;
  if p_version is not null and m.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  return m;
end $$;

-- Writes a meeting in by hand, or changes one: what it is for, when, where and who comes.
create function app.save_meeting(p_project uuid, p_meeting uuid, p_version integer, p_purpose text, p_starts timestamptz, p_ends timestamptz, p_place_kind text, p_place text, p_join text,
  p_people jsonb, p_others jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.meeting;
  v_id uuid := coalesce(p_meeting, app.uuidv7());
  v_project uuid := p_project;
  v_me uuid;
  v_position smallint := 0;
  x record;
begin
  if nullif(btrim(coalesce(p_purpose, '')), '') is null then raise exception 'purposeNeeded' using errcode = '22023'; end if;
  if p_meeting is not null then
    m := app.meeting_to_change(p_meeting, p_version);
    v_project := m.project_id;
    select a.person_id into v_me from public.meeting_attendee a where a.meeting_id = m.id and a.organises;
    update public.meeting set purpose = btrim(p_purpose), starts_at = p_starts, ends_at = p_ends, place_kind = p_place_kind, place = nullif(btrim(coalesce(p_place, '')), ''),
      join_url = nullif(btrim(coalesce(p_join, '')), ''), updated_at = now(), version = version + 1 where id = m.id;
    delete from public.meeting_attendee where meeting_id = m.id and not organises;
  else
    if app.project_role(p_project) is null then raise exception 'project not found' using errcode = 'P0002'; end if;
    if app.project_archived(p_project) then raise exception 'projectArchived' using errcode = '22023'; end if;
    if not app.may_propose(p_project) then raise exception 'an observer writes no meeting in' using errcode = '42501'; end if;
    v_me := app.my_person(p_project);
    if v_me is null then raise exception 'not one of the project''s people' using errcode = '42501'; end if;
    insert into public.meeting (id, org_id, project_id, purpose, starts_at, ends_at, place_kind, place, join_url, organiser_id)
    values (v_id, app.org_id(), p_project, btrim(p_purpose), p_starts, p_ends, p_place_kind, nullif(btrim(coalesce(p_place, '')), ''), nullif(btrim(coalesce(p_join, '')), ''), app.user_id());
    insert into public.meeting_attendee (id, org_id, project_id, meeting_id, position, person_id, needed, organises) values (app.uuidv7(), app.org_id(), p_project, v_id, 0, v_me, true, true);
  end if;
  for x in select (e->>'person')::uuid as person, (e->>'needed')::boolean as needed from jsonb_array_elements(p_people) with ordinality as t(e, n) order by n loop
    continue when x.person = v_me;
    if not exists (select 1 from public.person pe where pe.id = x.person and pe.project_id = v_project and app.party_visible(pe.party_id)) then
      raise exception 'person not found' using errcode = 'P0002';
    end if;
    v_position := v_position + 1;
    insert into public.meeting_attendee (id, org_id, project_id, meeting_id, position, person_id, needed) values (app.uuidv7(), app.org_id(), v_project, v_id, v_position, x.person, x.needed);
  end loop;
  for x in select btrim(e->>'name') as name, nullif(lower(btrim(e->>'email')), '') as email, (e->>'needed')::boolean as needed from jsonb_array_elements(p_others) with ordinality as t(e, n) order by n loop
    v_position := v_position + 1;
    insert into public.meeting_attendee (id, org_id, project_id, meeting_id, position, name, email, needed) values (app.uuidv7(), app.org_id(), v_project, v_id, v_position, x.name, x.email, x.needed);
  end loop;
  if v_position > 50 then raise exception 'tooManyAsked' using errcode = '22023'; end if;
  perform app.log_meeting(app.org_id(), v_project, case when p_meeting is null then 'meeting.add' else 'meeting.change' end, 'meeting', v_id, '{}');
  return v_id;
end $$;
create function app.cancel_meeting(p_meeting uuid, p_version integer) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.meeting := app.meeting_to_change(p_meeting, p_version);
begin
  update public.meeting set status = 'cancelled', updated_at = now(), version = version + 1 where id = m.id;
  perform app.log_meeting(m.org_id, m.project_id, 'meeting.cancel', 'meeting', m.id, '{}');
end $$;
-- Takes out one that was written in by mistake. One that was proposed and booked is cancelled, and stays.
create function app.remove_meeting(p_meeting uuid, p_version integer) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.meeting := app.meeting_to_change(p_meeting, p_version);
begin
  if m.proposal_id is not null then raise exception 'meetingSettled' using errcode = '22023'; end if;
  delete from public.meeting where id = m.id;
  perform app.log_meeting(m.org_id, m.project_id, 'meeting.remove', 'meeting', m.id, '{}');
end $$;

/* ------------------------------------------------------------------------------------------------ read back from the calendar */

-- The caller's own booked meetings on a project that their calendar may be asked about now: each at most once in 15 minutes, until a day after it ends.
-- Asking marks it, whatever the calendar then answers.
create function app.events_to_read(p_project uuid, p_meeting uuid) returns table (meeting_id uuid, provider text, event_id text)
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  update public.meeting m set asked_at = app.project_now(m.project_id)
  where m.project_id = p_project and m.org_id = app.org_id() and m.organiser_id = app.user_id() and m.event_id is not null and m.status = 'scheduled'
    and (p_meeting is null or m.id = p_meeting) and app.project_role(p_project) is not null and not app.project_archived(p_project)
    and m.ends_at > app.project_now(m.project_id) - interval '1 day'
    and (m.asked_at is null or m.asked_at <= app.project_now(m.project_id) - interval '15 minutes' or m.asked_at > app.project_now(m.project_id))
  returning m.id, m.provider, m.event_id
$$;
-- What the organiser's calendar says of a meeting now: when it is, whether it was called off, the link, and who answered what. Only its organiser records
-- it. An answer from an address that wasn't asked is left out.
create function app.record_event_state(p_meeting uuid, p_starts timestamptz, p_ends timestamptz, p_cancelled boolean, p_join text, p_answers jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.meeting;
begin
  select * into m from public.meeting x where x.id = p_meeting and x.org_id = app.org_id() for update;
  if m.id is null or m.organiser_id is distinct from app.user_id() or app.project_role(m.project_id) is null then raise exception 'meeting not found' using errcode = 'P0002'; end if;
  if m.event_id is null then raise exception 'invalid' using errcode = '23514'; end if;
  if p_cancelled then
    update public.meeting set status = 'cancelled', calendar_change = 'cancelled', read_at = app.project_now(m.project_id), updated_at = now(), version = version + 1 where id = m.id;
    return;
  end if;
  update public.meeting set starts_at = p_starts, ends_at = p_ends, join_url = coalesce(p_join, join_url), read_at = app.project_now(m.project_id), updated_at = now(),
    calendar_change = case when p_starts <> m.starts_at or p_ends <> m.ends_at then 'moved' else calendar_change end,
    version = version + case when p_starts <> m.starts_at or p_ends <> m.ends_at then 1 else 0 end
  where id = m.id;
  update public.meeting_attendee a set response = s.answer
  from (select lower(e->>'address') as address, e->>'answer' as answer from jsonb_array_elements(p_answers) e) s
  where a.meeting_id = m.id and not a.organises and a.response <> s.answer
    and s.address = lower(coalesce(a.email, (select coalesce(pe.email, u.email) from public.person pe left join public.app_user u on u.id = pe.user_id where pe.id = a.person_id)));
end $$;

revoke all on function app.bookable_offer(uuid, uuid), app.confirm_booking(uuid, uuid), app.booking_to_make(uuid), app.meeting_from_proposal(uuid, uuid, text, text, text),
  app.record_booking_result(uuid, text, text, text, text), app.record_booked(uuid, uuid, text), app.meeting_to_change(uuid, integer),
  app.save_meeting(uuid, uuid, integer, text, timestamptz, timestamptz, text, text, text, jsonb, jsonb), app.cancel_meeting(uuid, integer), app.remove_meeting(uuid, integer),
  app.events_to_read(uuid, uuid), app.record_event_state(uuid, timestamptz, timestamptz, boolean, text, jsonb) from public;
grant execute on function app.confirm_booking(uuid, uuid), app.booking_to_make(uuid), app.record_booking_result(uuid, text, text, text, text), app.record_booked(uuid, uuid, text),
  app.save_meeting(uuid, uuid, integer, text, timestamptz, timestamptz, text, text, text, jsonb, jsonb), app.cancel_meeting(uuid, integer), app.remove_meeting(uuid, integer),
  app.events_to_read(uuid, uuid), app.record_event_state(uuid, timestamptz, timestamptz, boolean, text, jsonb) to almodeer_app;
