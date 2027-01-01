-- Meetings: proposing one, the times offered, the answers, the booking and the meeting itself (docs/meetings-and-minutes.md sections 4 to 9;
-- docs/architecture.md section 3.10), and the hours each person, party and organisation works. Calendars that people connect come with 0224.
--
-- Who reads what (docs/architecture.md section 4.1):
-- - A proposal and a meeting are read by those in them, by who proposed or organises, and by the managers. Nobody else, an organisation's
--   leaders included.
-- - Every answer, and who can't make a time, by who proposed and the managers; anybody else reads their own answers.
-- - Why a time was offered, whose calendar was read or stood in the way, and the addresses of people who aren't on the project, through functions
--   that answer who proposed and the managers alone: the app's role has no grant on those columns.
-- - The hours somebody works, and whether they keep the times of prayer free, by whom they belong to. Nothing else returns them.
-- Every write is a definer function of 0215 and 0216, so there are no write policies here.

-- The hours that somebody works: an organisation's, a party's on one project, or a person's own in one organisation. The nearest one holds.
create table working_pattern (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  project_id uuid,
  party_id uuid,
  user_id uuid,
  time_zone text not null check (length(time_zone) <= 64 and time_zone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$'),
  -- 0 is Sunday, as a project's own working days are.
  days smallint[] not null check (cardinality(days) between 1 and 7 and days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  starts_at time not null,
  ends_at time not null check (ends_at > starts_at),
  -- 'avoid' keeps the times of prayer of a city free, by a method, each for so many minutes. 'usual', on a person's own hours, is what their
  -- party or organisation does: they are told whose hours those are and not this of them, so it holds without being shown.
  prayer text not null default 'off' check (prayer in ('off', 'avoid', 'usual')),
  prayer_city text check (length(prayer_city) between 1 and 60),
  prayer_method text check (length(prayer_method) between 1 and 60),
  prayer_buffer_minutes smallint check (prayer_buffer_minutes between 5 and 60),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (project_id, party_id) references party(project_id, id) on delete cascade,
  foreign key (org_id, user_id) references membership(org_id, user_id) on delete cascade,
  check ((party_id is null) = (project_id is null)),
  check (party_id is null or user_id is null),
  check (num_nonnulls(prayer_city, prayer_method, prayer_buffer_minutes) = case when prayer = 'avoid' then 3 else 0 end),
  check (prayer <> 'usual' or user_id is not null)
);
create unique index working_pattern_org_idx on working_pattern(org_id) where party_id is null and user_id is null;
create unique index working_pattern_party_idx on working_pattern(party_id) where party_id is not null;
create unique index working_pattern_user_idx on working_pattern(org_id, user_id) where user_id is not null;

create table meeting_proposal (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  proposed_by uuid not null references app_user(id),
  -- A meeting without a purpose can't be proposed.
  purpose text not null check (purpose = btrim(purpose) and length(purpose) between 1 and 500),
  length_minutes smallint not null check (length_minutes between 15 and 240),
  earliest date not null,
  latest date not null,
  place_kind text not null check (place_kind in ('online', 'in_person')),
  place text check (length(btrim(place)) between 1 and 200),
  -- The round on offer, 0 until the first times are found.
  round smallint not null default 0 check (round >= 0),
  status text not null default 'collecting' check (status in ('collecting', 'agreed', 'booked', 'no_slot', 'cancelled')),
  agreed_offer uuid,
  -- Times are being looked for now; the last search failed; the last search found no time but those already offered.
  finding boolean not null default true,
  find_failed boolean not null default false,
  no_more boolean not null default false,
  -- With `no_slot`: who ruled times out and by what, and what would open some up. Read through app.proposal_stuck alone.
  stuck jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references app_user(id),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (project_id, id),
  check (latest >= earliest and latest <= earliest + 60),
  check ((place_kind = 'in_person') = (place is not null)),
  check ((status = 'agreed') = (agreed_offer is not null) or status in ('booked', 'cancelled')),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
create index meeting_proposal_project_idx on meeting_proposal(project_id, status);

-- Who is asked. Somebody on the project by who they are there; anybody else by a name and an address. Who proposed is always needed, and first.
create table invitee (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  proposal_id uuid not null,
  position smallint not null check (position >= 0),
  person_id uuid,
  name text check (length(btrim(name)) between 1 and 200),
  email text check (email = lower(btrim(email)) and length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  needed boolean not null,
  proposes boolean not null default false,
  -- Whether their calendar was read for the times on offer.
  calendar_read boolean not null default false,
  foreign key (project_id, proposal_id) references meeting_proposal(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  unique (proposal_id, id),
  unique (proposal_id, person_id),
  unique (proposal_id, position),
  check ((person_id is null) = (name is not null) and (name is null) = (email is null)),
  check (not proposes or (needed and person_id is not null))
);
create unique index invitee_email_idx on invitee(proposal_id, email) where email is not null;
create index invitee_person_idx on invitee(person_id);

create table slot_offer (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  proposal_id uuid not null,
  round smallint not null check (round > 0),
  position smallint not null check (position between 1 and 3),
  starts_at timestamptz not null check (extract(epoch from starts_at)::bigint % 900 = 0),
  ends_at timestamptz not null check (ends_at > starts_at),
  -- What the time was ranked by, as facts about invitees. Read through app.offer_reasons alone.
  reason jsonb not null check (jsonb_typeof(reason) = 'object'),
  foreign key (project_id, proposal_id) references meeting_proposal(project_id, id) on delete cascade,
  unique (proposal_id, id),
  unique (proposal_id, round, position),
  unique (proposal_id, starts_at)
);
alter table meeting_proposal add foreign key (id, agreed_offer) references slot_offer(proposal_id, id) deferrable initially deferred;

create table slot_answer (
  offer_id uuid not null,
  invitee_id uuid not null,
  org_id uuid not null,
  project_id uuid not null,
  proposal_id uuid not null,
  suits boolean not null,
  -- 'app' and 'link' say how somebody answered. 'proposing' is the yes of who proposed, which goes with each time offered until they say otherwise.
  via text not null check (via in ('app', 'link', 'proposing')),
  answered_at timestamptz not null default now(),
  primary key (offer_id, invitee_id),
  foreign key (project_id, proposal_id) references meeting_proposal(project_id, id) on delete cascade,
  foreign key (proposal_id, offer_id) references slot_offer(proposal_id, id) on delete cascade,
  foreign key (proposal_id, invitee_id) references invitee(proposal_id, id) on delete cascade
);
create index slot_answer_proposal_idx on slot_answer(proposal_id);

-- The link by which somebody without an account answers, for one of those asked and for nothing else. The token is shown once and never kept.
create table external_slot_link (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  proposal_id uuid not null,
  invitee_id uuid not null,
  token_hash char(64) not null unique,
  created_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  sent_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references app_user(id),
  -- At most so many answers a day, counted on the project's day.
  answers_on date,
  answers smallint not null default 0,
  foreign key (project_id, proposal_id) references meeting_proposal(project_id, id) on delete cascade,
  foreign key (proposal_id, invitee_id) references invitee(proposal_id, id) on delete cascade
);
create unique index external_slot_link_live_idx on external_slot_link(invitee_id) where revoked_at is null;

-- The confirmation of who proposed, kept before the calendar is asked for anything.
create table booking (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  proposal_id uuid not null unique,
  offer_id uuid not null,
  confirmed_by uuid not null references app_user(id),
  confirmed_at timestamptz not null default now(),
  -- Names this one booking to the calendar, so asking again after an answer that never came invites nobody twice.
  idempotency_key uuid not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'created', 'failed')),
  error text check (error ~ '^[a-z_]{1,40}$'),
  foreign key (project_id, proposal_id) references meeting_proposal(project_id, id) on delete cascade,
  foreign key (proposal_id, offer_id) references slot_offer(proposal_id, id) on delete cascade,
  check ((status = 'failed') = (error is not null))
);

create table meeting (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  purpose text not null check (purpose = btrim(purpose) and length(purpose) between 1 and 500),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours'),
  place_kind text not null check (place_kind in ('online', 'in_person')),
  place text check (length(btrim(place)) between 1 and 200),
  join_url text check (length(join_url) <= 2000 and join_url ~ '^https://[^\s]+$'),
  organiser_id uuid not null references app_user(id),
  -- Of a meeting that stands in the organiser's calendar. One written in by hand has neither.
  provider text check (provider in ('microsoft', 'google', 'stand_in')),
  event_id text check (length(event_id) between 1 and 4000),
  proposal_id uuid unique,
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  -- What was done to it in the calendar itself since it was booked.
  calendar_change text check (calendar_change in ('moved', 'cancelled')),
  -- When the calendar was last asked about it, and when it last answered.
  asked_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, proposal_id) references meeting_proposal(project_id, id) on delete cascade,
  unique (project_id, id),
  check (place is null or place_kind = 'in_person'),
  check ((provider is null) = (event_id is null))
);
create index meeting_project_idx on meeting(project_id, starts_at);

create table meeting_attendee (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  meeting_id uuid not null,
  position smallint not null check (position >= 0),
  person_id uuid,
  name text check (length(btrim(name)) between 1 and 200),
  email text check (email = lower(btrim(email)) and length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  needed boolean not null,
  organises boolean not null default false,
  -- What they answered to the invitation, as the organiser's calendar holds it.
  response text not null default 'none' check (response in ('none', 'accepted', 'tentative', 'declined')),
  foreign key (project_id, meeting_id) references meeting(project_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade,
  unique (meeting_id, person_id),
  unique (meeting_id, position),
  check ((person_id is null) = (name is not null)),
  check (email is null or name is not null)
);
create index meeting_attendee_person_idx on meeting_attendee(person_id);

-- Who may propose: everybody with a part in the project but its observers (decision E33), while it isn't archived.
create function app.may_propose(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.project_role(p) <> 'observer', false) and not app.project_archived(p)
$$;

-- Who sees every answer of a proposal: who proposed it, while they have a part in the project, and the managers.
create function app.arranges_proposal(p_proposal uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.meeting_proposal mp
    where mp.id = p_proposal and mp.org_id = app.org_id()
      and (app.manages_project(mp.project_id) or (mp.proposed_by = app.user_id() and app.project_role(mp.project_id) is not null)))
$$;
create function app.reads_proposal(p_proposal uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.arranges_proposal(p_proposal) or exists (
    select 1 from public.invitee i join public.person pe on pe.id = i.person_id
    where i.proposal_id = p_proposal and i.org_id = app.org_id() and pe.user_id = app.user_id() and app.project_role(i.project_id) is not null)
$$;
create function app.reads_meeting(p_meeting uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.meeting m
    where m.id = p_meeting and m.org_id = app.org_id()
      and (app.manages_project(m.project_id)
        or (app.project_role(m.project_id) is not null
          and (m.organiser_id = app.user_id()
            or exists (select 1 from public.meeting_attendee a join public.person pe on pe.id = a.person_id where a.meeting_id = m.id and pe.user_id = app.user_id())))))
$$;

alter table working_pattern enable row level security;
alter table meeting_proposal enable row level security;
alter table invitee enable row level security;
alter table slot_offer enable row level security;
alter table slot_answer enable row level security;
alter table external_slot_link enable row level security;
alter table booking enable row level security;
alter table meeting enable row level security;
alter table meeting_attendee enable row level security;

create policy working_pattern_select on working_pattern for select to almodeer_app using (
  org_id = app.org_id() and case
    when user_id is not null then user_id = app.user_id()
    when party_id is not null then app.manages_project(project_id)
    else coalesce(app.org_role() in ('owner', 'admin'), false)
  end);
create policy meeting_proposal_select on meeting_proposal for select to almodeer_app using (org_id = app.org_id() and app.reads_proposal(id));
-- Those asked who are on the project are read by the rules of the project's people: a guest finds our side and their own party. Somebody who isn't
-- on the project is read by our side, and by a guest who asked them.
create policy invitee_select on invitee for select to almodeer_app using (
  org_id = app.org_id() and app.reads_proposal(proposal_id) and case
    when person_id is null then app.guest_party(project_id) is null or app.arranges_proposal(proposal_id)
    else app.is_me(person_id) or exists (select 1 from person pe where pe.id = person_id)
  end);
create policy slot_offer_select on slot_offer for select to almodeer_app using (org_id = app.org_id() and app.reads_proposal(proposal_id));
create policy slot_answer_select on slot_answer for select to almodeer_app using (
  org_id = app.org_id() and (app.arranges_proposal(proposal_id) or exists (select 1 from invitee i where i.id = invitee_id and app.is_me(i.person_id))));
create policy external_slot_link_select on external_slot_link for select to almodeer_app using (org_id = app.org_id() and app.arranges_proposal(proposal_id));
create policy booking_select on booking for select to almodeer_app using (org_id = app.org_id() and app.arranges_proposal(proposal_id));
create policy meeting_select on meeting for select to almodeer_app using (org_id = app.org_id() and app.reads_meeting(id));
create policy meeting_attendee_select on meeting_attendee for select to almodeer_app using (
  org_id = app.org_id() and app.reads_meeting(meeting_id) and case
    when person_id is null then app.guest_party(project_id) is null or exists (select 1 from meeting m where m.id = meeting_id and m.organiser_id = app.user_id())
    else app.is_me(person_id) or exists (select 1 from person pe where pe.id = person_id)
  end);

grant select on working_pattern, slot_answer to almodeer_app;
grant select (id, org_id, project_id, proposed_by, purpose, length_minutes, earliest, latest, place_kind, place, round, status, agreed_offer, finding, find_failed, no_more,
  created_at, updated_at, cancelled_at, cancelled_by) on meeting_proposal to almodeer_app;
grant select (id, org_id, project_id, proposal_id, position, person_id, name, needed, proposes) on invitee to almodeer_app;
grant select (id, org_id, project_id, proposal_id, round, position, starts_at, ends_at) on slot_offer to almodeer_app;
grant select (id, org_id, project_id, proposal_id, invitee_id, created_by, created_at, expires_at, sent_at, revoked_at, revoked_by) on external_slot_link to almodeer_app;
grant select (id, org_id, project_id, proposal_id, offer_id, confirmed_by, confirmed_at, status, error) on booking to almodeer_app;
grant select (id, org_id, project_id, purpose, starts_at, ends_at, place_kind, place, join_url, organiser_id, provider, proposal_id, status, calendar_change, asked_at, read_at,
  created_at, updated_at, version) on meeting to almodeer_app;
grant select (id, org_id, project_id, meeting_id, position, person_id, name, needed, organises, response) on meeting_attendee to almodeer_app;

revoke all on function app.may_propose(uuid), app.arranges_proposal(uuid), app.reads_proposal(uuid), app.reads_meeting(uuid) from public;
grant execute on function app.may_propose(uuid), app.arranges_proposal(uuid), app.reads_proposal(uuid), app.reads_meeting(uuid) to almodeer_app;

select app.install_archive_guards();
