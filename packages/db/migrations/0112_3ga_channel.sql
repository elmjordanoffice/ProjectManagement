-- Step 3g-a, the project conversation, first part: the team channel, its messages, files and marks
-- (docs/conversation.md sections 4, 5, 8, 10 and 13; docs/architecture.md sections 3.19 and 4.1;
-- decisions E145 to E163). Migration 0113 adds the records messages become and Deputy's task, 0114 joins
-- the conversation to search, the archive and Today.
--
-- Who may do what (enforced here, tested for every role in test/conversation.test.ts):
--   read the team channel:             the project manager, the co-manager and the team members of our
--                                      organisation (app.reads_team_channel). Never a guest, whatever
--                                      their project role, not even one made a manager of the project;
--                                      never the sponsor, an observer or an organisation's leader by
--                                      role alone. It is the rule of the team's own records
--                                      (app.reads_team_records, migration 0044) with guests left out
--   write, reply, attach, pin, add
--     what was said elsewhere:         the same people, while the project is not archived
--   edit a message:                    the person who wrote it
--   remove a message:                  the person who wrote it, the person it quotes, the project manager
--   announce, end an announcement,
--     change the channel:              the project manager
--   "Got it", and one's place:         each person their own, read by that person alone
--
-- Writing and reading leave no trace anyone can count (section 10):
-- - No row says who has read. `announcement_read` ("Got it") and `channel_place` (where one left off) hold
--   no time, are read by their own person alone with no exception for any role, are counted by no function
--   and are announced to no one: writing one sends no live update. An announcement's rows go when it ends.
-- - Posting, replying, editing, pinning, attaching, reading and removing one's own message write no
--   audit_event row, because owners and admins read the audit trail, which names who acted and when. Two
--   things write one, with ids only: an announcement made, and a message the project manager removed.
-- - A file waiting to be sent, and the channel's row it may make, tell no one: no live update says
--   someone is about to write, and the team channel names nobody as who opened it.
-- - `message` and `conversation_channel` are granted column by column, so their system columns are out of
--   the app role's reach: pressing "Got it" locks the announcement's row for its foreign key, which
--   Postgres notes in the row's xmax, and that would otherwise tell a reader that somebody had.
--
-- Every write is a definer function: the app role has no insert, update or delete on these tables, so who
-- may write, what may be attached or mentioned, and that an archived project takes nothing are decided
-- once, for every caller.

-- A project's channel. The team's is made by itself with the project's first message, the first file
-- waiting to be sent or the project manager's first change to it, so a project that never uses it holds
-- nothing. `last_number` numbers its messages under the row's lock. A party's channel is step 3g-b1's:
-- `conversation_channel_kind_3ga` holds it back.
create table conversation_channel (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  kind text not null check (kind in ('team', 'party')),
  party_id uuid,
  -- Who writes for our side in a party's channel; the team's is written by whoever reads it.
  who_writes text check (who_writes in ('managers', 'everyone')),
  -- Whether Deputy reads it to suggest commitments and decisions, said at its top to everyone who reads it.
  deputy_reads boolean not null,
  -- "Open in Teams": a link the project manager sets (owner decision 4, E163).
  teams_url text check (teams_url is null or (length(teams_url) <= 2000 and teams_url ~ '^https://(teams\.microsoft\.com|teams\.live\.com)/[^[:space:][:cntrl:]"<>\\]*$')),
  state text not null default 'open' check (state in ('open', 'closed')),
  opened_by uuid references app_user(id),
  opened_at timestamptz,
  last_number integer not null default 0 check (last_number >= 0),
  constraint conversation_channel_kind_3ga check (kind = 'team'),
  check ((kind = 'party') = (party_id is not null)),
  check ((kind = 'party') = (who_writes is not null)),
  -- Nobody opens the team's channel: it is there from the first word. A party's is opened on purpose.
  check ((kind = 'party') = (opened_by is not null)),
  check ((opened_by is null) = (opened_at is null)),
  check (kind = 'party' or state = 'open'),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id)
);
create unique index conversation_channel_team_idx on conversation_channel(project_id) where kind = 'team';
create unique index conversation_channel_party_idx on conversation_channel(project_id, party_id) where kind = 'party';

-- A message. The app makes its id, so the same message sent again after a dropped connection is the same
-- row. Its words are plain text; a record it mentions stands in them as one object mark (U+FFFC), and
-- message_ref says which record each mark is, so no title is ever stored here. Removing it empties the
-- words and leaves its place: who, the day, and that it was removed.
create table message (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  -- Its place in the channel, given as it is saved; never shown.
  number integer not null check (number > 0),
  -- The message it answers: of the same channel, and never itself a reply.
  reply_to uuid,
  -- Who wrote it, or who added what was said elsewhere, and the person of the project they were then.
  author_id uuid not null references app_user(id),
  author_person_id uuid,
  words text check (words is null or (length(words) between 1 and 4000 and words !~ '^[[:space:]]*$')),
  -- `app`: written here. `added`: said elsewhere, and added by hand (E150). `teams` waits for the Microsoft block.
  origin text not null check (origin in ('app', 'added', 'teams')),
  said_by_person_id uuid,
  said_where text check (said_where in ('teams', 'email', 'whatsapp', 'phone', 'in_person', 'other')),
  said_on date,
  -- The project's day it was saved on (app.project_day).
  on_day date not null,
  saved_at timestamptz not null default now(),
  edited_at timestamptz,
  -- The project's day of its last edit. "Tomorrow" written on one day and edited on another names no one day (section 6.5).
  edited_on date,
  removed_at timestamptz,
  removed_how text check (removed_how in ('writer', 'quoted', 'manager')),
  pinned boolean not null default false,
  -- An announcement's last day, and whether the project manager ended it before then.
  announced_until date,
  announcement_ended boolean not null default false,
  constraint message_origin_3g check (origin in ('app', 'added')),
  check ((origin = 'app') = (said_by_person_id is null)),
  check ((said_by_person_id is null) = (said_where is null) and (said_by_person_id is null) = (said_on is null)),
  check (said_on is null or said_on <= on_day),
  check (origin = 'app' or words is not null or removed_at is not null),
  check ((removed_at is null) = (removed_how is null)),
  check (removed_at is null or (words is null and not pinned and (announced_until is null or announcement_ended))),
  check ((edited_at is null) = (edited_on is null)),
  check (reply_to is null or (reply_to <> id and announced_until is null)),
  check (announced_until is null or (origin = 'app' and announced_until between on_day and on_day + 14)),
  check (not announcement_ended or announced_until is not null),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, channel_id) references conversation_channel(project_id, id) on delete cascade,
  foreign key (project_id, author_person_id) references person(project_id, id) on delete set null (author_person_id),
  foreign key (project_id, said_by_person_id) references person(project_id, id),
  unique (org_id, id),
  unique (channel_id, id),
  unique (channel_id, number)
);
alter table message add foreign key (channel_id, reply_to) references message(channel_id, id) on delete cascade;
create index message_replies_idx on message(reply_to, number) where reply_to is not null;
create index message_pinned_idx on message(channel_id) where pinned;
-- What was edited or removed since a browser last asked: read each time a channel changes, by everyone who has it open.
create index message_changed_idx on message(channel_id, coalesce(removed_at, edited_at)) where coalesce(removed_at, edited_at) is not null;
create index message_announced_idx on message(channel_id) where announced_until is not null and not announcement_ended;
-- What a message is found by: its words as search folds them, so words removed are found no longer.
create index message_search_idx on message using gin (app.search_vector(words)) where words is not null;

-- The people a message names with "@": each one a reader of its channel with an account. Nobody is told
-- outside the app; the person sees one line on their own Today (E154).
create table message_mention (
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  message_id uuid not null,
  person_id uuid not null,
  primary key (message_id, person_id),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (channel_id, message_id) references message(channel_id, id) on delete cascade,
  foreign key (project_id, person_id) references person(project_id, id) on delete cascade
);
create index message_mention_person_idx on message_mention(person_id, channel_id);

-- The records a message names with "#", in the order their marks stand in its words, by type and id. Never
-- a title: each reader's card is read under their own access, and a record deleted since is one they
-- cannot open.
create table message_ref (
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  message_id uuid not null,
  place integer not null check (place between 0 and 19),
  record_type text not null check (record_type in ('plan_task', 'decision', 'register_entry', 'source_document', 'outgoing')),
  record_id uuid not null,
  primary key (message_id, place),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (channel_id, message_id) references message(channel_id, id) on delete cascade
);
create index message_ref_record_idx on message_ref(record_id, record_type);

-- A file or a photo. Uploaded first and seen by its uploader alone until their message is sent with it; it
-- then belongs to that message, and goes with it. The stored file's key names the organisation it is in.
create table message_file (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  message_id uuid,
  -- Its place among the message's files, given as it is sent.
  place smallint check (place between 0 and 9),
  kind text not null,
  file_key text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  file_name text not null check (length(file_name) between 1 and 255),
  file_size integer not null check (file_size between 1 and 20971520),
  content_type text not null check (length(content_type) between 1 and 120),
  thumbnail_key text,
  uploaded_by uuid not null references app_user(id),
  uploaded_at timestamptz not null default now(),
  constraint message_file_kind_3ga check (kind in ('file', 'photo')),
  check (kind <> 'photo' or content_type in ('image/png', 'image/jpeg')),
  check (starts_with(file_key, org_id::text || '/') and (thumbnail_key is null or starts_with(thumbnail_key, org_id::text || '/'))),
  check ((message_id is null) = (place is null)),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, channel_id) references conversation_channel(project_id, id) on delete cascade,
  foreign key (channel_id, message_id) references message(channel_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  unique (message_id, place)
);
create index message_file_channel_idx on message_file(channel_id, message_id);
-- A file is found by its name, its separators read as spaces ("qpp-booking-flow.png").
create index message_file_search_idx on message_file using gin (app.search_vector(translate(file_name, '-_.()[]', '       '))) where message_id is not null;

-- "Got it": this person has read this announcement (E151). That is all it holds: no time, and no one but
-- the person reads it. It goes when the announcement ends.
create table announcement_read (
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  message_id uuid not null,
  user_id uuid not null references app_user(id) on delete cascade,
  primary key (message_id, user_id),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (channel_id, message_id) references message(channel_id, id) on delete cascade
);

-- Where a person left off in a channel: the number of the last message shown to them, for their own "New"
-- line. No time, and no one but the person reads it.
create table channel_place (
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  user_id uuid not null references app_user(id) on delete cascade,
  last_number integer not null check (last_number >= 0),
  primary key (channel_id, user_id),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, channel_id) references conversation_channel(project_id, id) on delete cascade
);

-- The stored files of removed messages, waiting for the sweep to take them out of storage. It holds a key
-- and when, and nothing of the message. Read only by the functions below.
create table conversation_file_removed (
  file_key text primary key,
  removed_at timestamptz not null default now()
);

insert into file_key_column (table_name, column_name, json_key, is_array) values
  ('message_file', 'file_key', null, false),
  ('message_file', 'thumbnail_key', null, false),
  ('conversation_file_removed', 'file_key', null, false);

-- ---------------------------------------------------------------------------------------------
-- Who reads and who writes.

-- Whether the current person reads the team channel of a project: whoever reads the team's own records,
-- unless they are a guest of the organisation. The rule of those records alone would let in a guest made a
-- co-manager; the channel admits none (E147). It answers for a project whose channel has no row yet.
create function app.reads_team_channel(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.reads_team_records(p) and app.org_role() <> 'guest', false)
$$;

create function app.reads_channel(p_channel uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select c.kind = 'team' and app.reads_team_channel(c.project_id)
    from public.conversation_channel c where c.id = p_channel and c.org_id = app.org_id()), false)
$$;

create function app.writes_channel(p_channel uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.reads_channel(p_channel) and coalesce((
    select c.state = 'open' and pr.archived_at is null
    from public.conversation_channel c join public.project pr on pr.id = c.project_id where c.id = p_channel), false)
$$;

-- The channels the current person reads. The policies below read it once a query, not once a row, so a
-- channel of 50,000 messages opens as fast as one of fifty. The rule is app.reads_channel's, written out:
-- every query on every table of the conversation asks this, and PostgreSQL plans a function in SQL, with
-- each one it calls, again for every query, where it keeps this one's plan. A test holds the two together
-- for every role.
create function app.my_channel_ids() returns setof uuid
language plpgsql stable security definer rows 10 set search_path = pg_catalog, public, pg_temp as $$
begin
  return query
  select c.id
  from public.project_member pm
  join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
  join public.conversation_channel c on c.org_id = pm.org_id and c.project_id = pm.project_id
  where pm.user_id = app.user_id() and pm.org_id = app.org_id() and pm.access_ended_at is null
    and pm.role in ('manager', 'co_manager', 'team') and m.role <> 'guest' and c.kind = 'team';
end
$$;

-- The caller's own standing in a channel they read, for the server: their roles, themselves as a person of the
-- project, whether it is archived and its time zone. No row to anyone who does not read the channel. Every
-- open browser asks this at every message, and reading the project's and the members' own tables for it costs
-- ten times as much.
create function app.channel_reader(p_channel uuid)
returns table (project_id uuid, org_role org_role, project_role project_role, person_id uuid, archived boolean, time_zone text)
language plpgsql stable security definer rows 1 set search_path = pg_catalog, public, pg_temp as $$
begin
  return query
  select pr.id, app.org_role(), app.project_role(pr.id), pm.person_id, pr.archived_at is not null, pr.time_zone
  from public.conversation_channel c
  join public.project pr on pr.id = c.project_id
  join public.project_member pm on pm.project_id = c.project_id and pm.user_id = app.user_id()
  where c.id = p_channel and c.id in (select app.my_channel_ids());
end
$$;

-- Who can read a channel, for the line at its top and the "@" list, to those who read it: the names, never
-- who has read anything. `p_channel` null asks for the team channel, whether or not its row is made yet.
-- The same rule as app.reads_team_channel, asked about other people; a test holds the two together.
create function app.channel_readers(p_project uuid, p_channel uuid) returns table (person_id uuid, user_id uuid, name text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.person_id, pm.user_id, coalesce(pe.name, u.name)
  from public.project_member pm
  join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
  join public.app_user u on u.id = pm.user_id
  left join public.person pe on pe.id = pm.person_id
  where pm.project_id = p_project and pm.org_id = app.org_id() and pm.access_ended_at is null
    and pm.role in ('manager', 'co_manager', 'team') and m.role <> 'guest'
    and case when p_channel is null then app.reads_team_channel(p_project)
        else app.reads_channel(p_channel) and exists (select 1 from public.conversation_channel c where c.id = p_channel and c.project_id = p_project) end
  order by pm.role, coalesce(pe.name, u.name), pm.user_id
$$;

-- The names of a project's people, for those who read its team channel, who read them all: what its messages
-- are signed with and whom they mention. Asked once here and not once a person, as the table's own rule asks.
create function app.people_named(p_project uuid, p_people uuid[]) returns table (id uuid, name text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return query
  select pe.id, pe.name from public.person pe
  where pe.project_id = p_project and pe.id = any (p_people)
    and exists (select 1 from public.conversation_channel c where c.project_id = p_project and c.id in (select app.my_channel_ids()));
end
$$;

-- The rows of the plan that messages name, for those who read the team channel, all of whom read the whole
-- plan: what a card shows of each, without working the plan out. The question is asked once here and not once
-- a row, as the plan's own tables ask it, because every open browser asks at the moment a message names one.
-- `due` is the contract's date, else the newest baseline's; `sprints` says that it, or something above or
-- under it, runs in sprints or waits in a backlog, and that only the whole plan knows its dates; `under` is
-- null for a task and, for a phase, how far the tasks under it are: by length, and by number.
create function app.tasks_named(p_project uuid, p_tasks uuid[])
returns table (id uuid, name text, status task_status, duration integer, due date, sprints boolean, owners text[], under jsonb)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.reads_team_channel(p_project) then return; end if;
  return query
  with recursive below as (
    select t.id as named, t.id, t.duration, t.percent_complete, t.in_sprints or t.kind <> 'task' or t.backlog_rank is not null as sprints
    from public.plan_task t where t.project_id = p_project and t.id = any (p_tasks)
    union all
    select b.named, c.id, c.duration, c.percent_complete, c.in_sprints or c.kind <> 'task' or c.backlog_rank is not null
    from below b join public.plan_task c on c.parent_id = b.id
  ), above as (
    select t.id as named, t.parent_id, false as sprints from public.plan_task t where t.project_id = p_project and t.id = any (p_tasks)
    union all
    select a.named, t.parent_id, t.in_sprints or t.kind <> 'task' from above a join public.plan_task t on t.id = a.parent_id
  ), baseline as (
    select x.tasks from public.plan_baseline x where x.project_id = p_project order by x.saved_at desc limit 1
  )
  select t.id, t.name, t.status, t.duration, coalesce(t.deadline, (select (x.tasks -> t.id::text ->> 'finish')::date from baseline x)),
    exists (select 1 from below b where b.named = t.id and b.sprints) or exists (select 1 from above a where a.named = t.id and a.sprints),
    array(select pe.name from public.task_assignment a join public.person pe on pe.id = a.person_id where a.task_id = t.id order by a.created_at, a.id),
    (select jsonb_build_object('length', sum(b.duration), 'done', sum(b.duration * b.percent_complete), 'count', count(*), 'percents', sum(b.percent_complete))
     from below b where b.named = t.id and b.id <> t.id and not exists (select 1 from public.plan_task c where c.parent_id = b.id)
     having count(*) > 0)
  from public.plan_task t where t.project_id = p_project and t.id = any (p_tasks);
end
$$;

-- Whether the person writing may mention a record: one of the project that they read themselves, as each
-- table's own rules give it to the managers and the team members, the only ones who write in the team
-- channel (a test compares it with those rules, record by record). A letter or a report is mentioned once
-- sent. For app.set_message_marks alone.
create function app.may_mention_record(p_project uuid, p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(case p_type
    when 'plan_task' then exists (select 1 from public.plan_task t where t.id = p_id and t.project_id = p_project) and app.sees_plan(p_project)
    when 'decision' then exists (
      select 1 from public.decision d where d.id = p_id and d.project_id = p_project
        and (app.manages_project(p_project)
             or (app.register_role(p_project) = 'team' and d.kind <> 'request' and app.names_me(null, d.involved_person_ids || d.agreed_with_person_ids))))
    when 'register_entry' then exists (
      select 1 from public.register_entry e where e.id = p_id and e.project_id = p_project
        and (app.manages_project(p_project)
             or (app.register_role(p_project) = 'team' and e.state = 'confirmed' and app.names_me(e.owner_person_id, e.named_person_ids))))
    when 'source_document' then exists (select 1 from public.source_document sd where sd.id = p_id and sd.project_id = p_project)
      and app.document_access(p_id) = 'content'
    when 'outgoing' then exists (
      select 1 from public.outgoing o where o.id = p_id and o.project_id = p_project and o.status = 'sent'
        and (app.manages_project(p_project) or app.project_role(p_project) = any (o.shared_with_roles)))
    else false end, false)
$$;

-- ---------------------------------------------------------------------------------------------
-- What never changes, for every role and the tables' owner alike (docs/conversation.md section 11.3).

create function app.keep_channel_fixed() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if (new.id, new.org_id, new.project_id, new.kind, new.party_id) is distinct from (old.id, old.org_id, old.project_id, old.kind, old.party_id) then
    raise exception 'a channel keeps its kind, its party and its project' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger conversation_channel_fixed before update on conversation_channel for each row execute function app.keep_channel_fixed();

-- A reply answers a message, never another reply; a message keeps its channel, its place and who said it;
-- and one removed stays removed.
create function app.keep_message_fixed() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.reply_to is not null and exists (select 1 from public.message m where m.channel_id = new.channel_id and m.id = new.reply_to and m.reply_to is not null) then
      raise exception 'replyToReply' using errcode = '22023', detail = 'A reply has no replies of its own.';
    end if;
    return new;
  end if;
  if (new.id, new.org_id, new.project_id, new.channel_id, new.number, new.reply_to, new.author_id, new.origin, new.said_by_person_id, new.said_where, new.said_on, new.on_day, new.saved_at)
     is distinct from (old.id, old.org_id, old.project_id, old.channel_id, old.number, old.reply_to, old.author_id, old.origin, old.said_by_person_id, old.said_where, old.said_on, old.on_day, old.saved_at) then
    raise exception 'a message keeps its channel, its place and who said it' using errcode = '42501';
  end if;
  if old.removed_at is not null and (new.removed_at, new.removed_how, new.words) is distinct from (old.removed_at, old.removed_how, old.words) then
    raise exception 'a removed message stays removed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger message_fixed before insert or update on message for each row execute function app.keep_message_fixed();

create function app.keep_message_file_fixed() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if (new.id, new.org_id, new.project_id, new.channel_id, new.kind, new.file_key, new.uploaded_by) is distinct from
     (old.id, old.org_id, old.project_id, old.channel_id, old.kind, old.file_key, old.uploaded_by)
     or (old.message_id is not null and new.message_id is distinct from old.message_id) then
    raise exception 'a file keeps its channel and its message' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger message_file_fixed before update on message_file for each row execute function app.keep_message_file_fixed();

-- ---------------------------------------------------------------------------------------------
-- Live updates (E159): the organisation, the project and the channel, and nothing else. Never for a file
-- still waiting to be sent, "Got it" or a place, so no browser stirs because someone reads or is about to write.

create function app.notify_talk() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_notify('almodeer_talk', json_build_object('org', new.org_id, 'project', new.project_id,
    'channel', case when tg_table_name = 'conversation_channel' then to_jsonb(new)->>'id' else to_jsonb(new)->>'channel_id' end)::text);
  return null;
end $$;
create trigger message_talk after insert or update on message for each row execute function app.notify_talk();
create trigger message_file_talk after update on message_file for each row when (new.message_id is not null) execute function app.notify_talk();
create trigger conversation_channel_talk after update on conversation_channel for each row
  when ((new.who_writes, new.deputy_reads, new.teams_url, new.state) is distinct from (old.who_writes, old.deputy_reads, old.teams_url, old.state))
  execute function app.notify_talk();

-- ---------------------------------------------------------------------------------------------
-- The steps the writing functions share. Granted to no one.

-- The channel a write is for, its row locked, so writes to one channel follow each other. `p_channel` null
-- is the team's, made here when the project has none. Refused as not found to anyone who does not read it.
create function app.channel_to_write(p_project uuid, p_channel uuid) returns public.conversation_channel
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.conversation_channel;
begin
  if p_channel is null then
    if not app.reads_team_channel(p_project) then raise exception 'channel not found' using errcode = 'P0002'; end if;
    if app.project_archived(p_project) then raise exception 'projectArchived' using errcode = '22023'; end if;
    select * into c from public.conversation_channel x where x.project_id = p_project and x.kind = 'team' for no key update;
    if c.id is null then
      insert into public.conversation_channel (id, org_id, project_id, kind, deputy_reads) values (app.uuidv7(), app.org_id(), p_project, 'team', true)
      on conflict (project_id) where kind = 'team' do nothing;
      select * into c from public.conversation_channel x where x.project_id = p_project and x.kind = 'team' for no key update;
    end if;
  else
    if not app.reads_channel(p_channel) then raise exception 'channel not found' using errcode = 'P0002'; end if;
    select * into c from public.conversation_channel x where x.id = p_channel and x.project_id = p_project for no key update;
    if c.id is null then raise exception 'channel not found' using errcode = 'P0002'; end if;
    if app.project_archived(p_project) then raise exception 'projectArchived' using errcode = '22023'; end if;
    if c.state <> 'open' then raise exception 'channelClosed' using errcode = '22023'; end if;
  end if;
  if not app.writes_channel(c.id) then raise exception 'not a writer of this channel' using errcode = '42501'; end if;
  return c;
end $$;

-- The message a change is for, its channel and its row locked. Not found, to anyone who does not read its
-- channel; refused once it was removed, whose place takes no change.
create function app.message_to_change(p_message uuid) returns public.message
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message;
begin
  select * into m from public.message x where x.id = p_message and x.org_id = app.org_id();
  if m.id is null or not app.reads_channel(m.channel_id) then raise exception 'message not found' using errcode = 'P0002'; end if;
  perform app.channel_to_write(m.project_id, m.channel_id);
  select * into m from public.message x where x.id = p_message for no key update;
  if m.removed_at is not null then raise exception 'messageRemoved' using errcode = '22023'; end if;
  return m;
end $$;

-- Words as they are kept: line ends made one, the ends trimmed, none read as null; 4,000 characters at most.
create function app.message_words(p text) returns text
language plpgsql immutable set search_path = pg_catalog, public, pg_temp as $$
declare
  w text := nullif(regexp_replace(regexp_replace(coalesce(p, ''), '\r\n?', E'\n', 'g'), '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
begin
  if length(w) > 4000 then raise exception 'messageTooLong' using errcode = '22023', detail = 'A message is 4,000 characters at most.'; end if;
  return w;
end $$;

-- The people and the records a message names, written again whole. Someone newly named reads the channel and
-- has an account; a record newly named is one the writer reads; those it named already may stay. The
-- records come in the order of their marks in the words, one for each.
create function app.set_message_marks(m public.message, p_words text, p_mentions uuid[], p_refs jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_people uuid[] := array(select distinct x from unnest(p_mentions) x where x is not null);
  v_refs jsonb := coalesce(p_refs, '[]'::jsonb);
  v_marks integer := length(coalesce(p_words, '')) - length(replace(coalesce(p_words, ''), U&'\FFFC', ''));
begin
  if jsonb_typeof(v_refs) <> 'array' then raise exception 'badReferences' using errcode = '22023'; end if;
  if jsonb_array_length(v_refs) > 20 or jsonb_array_length(v_refs) <> v_marks
     or exists (select 1 from jsonb_array_elements(v_refs) r where jsonb_typeof(r) <> 'object' or coalesce(r->>'type', '') = ''
                or coalesce(r->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
    raise exception 'badReferences' using errcode = '22023', detail = 'Up to 20 records, one for each mark in the words.';
  end if;
  if exists (select 1 from unnest(v_people) x
             where not exists (select 1 from app.channel_readers(m.project_id, m.channel_id) r where r.person_id = x)
               and not exists (select 1 from public.message_mention mm where mm.message_id = m.id and mm.person_id = x)) then
    raise exception 'notAReader' using errcode = '22023', detail = 'A message mentions people who read its channel.';
  end if;
  if exists (select 1 from jsonb_array_elements(v_refs) r
             where not app.may_mention_record(m.project_id, r->>'type', (r->>'id')::uuid)
               and not exists (select 1 from public.message_ref mr where mr.message_id = m.id and mr.record_type = r->>'type' and mr.record_id = (r->>'id')::uuid)) then
    raise exception 'recordNotReadable' using errcode = '22023', detail = 'A message mentions records of the project its writer reads.';
  end if;
  delete from public.message_mention where message_id = m.id and person_id <> all (v_people);
  insert into public.message_mention (org_id, project_id, channel_id, message_id, person_id)
  select m.org_id, m.project_id, m.channel_id, m.id, x from unnest(v_people) x
  on conflict do nothing;
  delete from public.message_ref where message_id = m.id;
  insert into public.message_ref (org_id, project_id, channel_id, message_id, place, record_type, record_id)
  select m.org_id, m.project_id, m.channel_id, m.id, r.n - 1, r.x->>'type', (r.x->>'id')::uuid
  from jsonb_array_elements(v_refs) with ordinality as r(x, n);
end $$;

-- Saves a message in a channel whose row the caller holds, once: the same id sent again by the same person
-- is the message already there, and changes nothing. An id another message of this channel has is refused by
-- name; one used anywhere else is not found, as everything of a channel the caller does not read is. Returns
-- its number.
create function app.save_message(c public.conversation_channel, p_id uuid, p_words text, p_reply_to uuid, p_files uuid[],
  p_mentions uuid[], p_refs jsonb, p_said_by uuid, p_said_where text, p_said_on date, p_until date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message;
  r public.message;
  v_words text := app.message_words(p_words);
  v_files uuid[] := coalesce(p_files, '{}');
  v_day date := app.project_day(c.project_id);
  v_number integer;
  v_sent integer;
begin
  if p_id is null then raise exception 'a message has an id' using errcode = '23502'; end if;
  select * into m from public.message x where x.id = p_id;
  if m.id is not null then
    if m.channel_id <> c.id then raise exception 'message not found' using errcode = 'P0002'; end if;
    if m.author_id = app.user_id() then return m.number; end if;
    raise exception 'messageTaken' using errcode = '22023';
  end if;
  if v_words is null and cardinality(v_files) = 0 then
    raise exception 'messageEmpty' using errcode = '22023', detail = 'A message has words, a file, or both.';
  end if;
  if cardinality(v_files) > 10 then raise exception 'tooManyFiles' using errcode = '22023', detail = 'A message carries 10 files at most.'; end if;
  if p_reply_to is not null then
    select * into r from public.message x where x.id = p_reply_to and x.channel_id = c.id;
    if r.id is null then raise exception 'message not found' using errcode = 'P0002'; end if;
    if r.removed_at is not null then raise exception 'messageRemoved' using errcode = '22023'; end if;
  end if;
  if p_said_by is not null or p_said_where is not null or p_said_on is not null then
    if v_words is null or p_said_where is null or p_said_on is null or p_said_on > v_day
       or p_said_where not in ('teams', 'email', 'whatsapp', 'phone', 'in_person', 'other')
       or not exists (select 1 from public.person pe where pe.id = p_said_by and pe.project_id = c.project_id) then
      raise exception 'badSaid' using errcode = '22023', detail = 'What was said elsewhere has its words, a person of the project, where, and a day not after today.';
    end if;
  end if;
  update public.conversation_channel x set last_number = x.last_number + 1 where x.id = c.id returning x.last_number into v_number;
  insert into public.message (id, org_id, project_id, channel_id, number, reply_to, author_id, author_person_id, words, origin, said_by_person_id, said_where, said_on, on_day, announced_until)
  values (p_id, c.org_id, c.project_id, c.id, v_number, p_reply_to, app.user_id(), app.my_person(c.project_id), v_words,
    case when p_said_by is null then 'app' else 'added' end, p_said_by, p_said_where, p_said_on, v_day, p_until)
  returning * into m;
  -- Its files: the writer's own, uploaded to this channel and not sent before.
  update public.message_file f set message_id = m.id, place = o.n - 1
  from unnest(v_files) with ordinality as o(id, n)
  where f.id = o.id and f.channel_id = c.id and f.uploaded_by = app.user_id() and f.message_id is null;
  get diagnostics v_sent = row_count;
  if v_sent <> cardinality(v_files) then raise exception 'unknownFile' using errcode = '22023', detail = 'A file is sent once, by who uploaded it, in the channel it was uploaded to.'; end if;
  perform app.set_message_marks(m, v_words, p_mentions, p_refs);
  return v_number;
end $$;

-- Whether a message is an announcement still standing on the project's day: not past its last day, not
-- ended and not removed.
create function app.announcement_stands(m public.message) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.announced_until is not null and not m.announcement_ended and m.removed_at is null and m.announced_until >= app.project_day(m.project_id)
$$;

-- ---------------------------------------------------------------------------------------------
-- Writing.

-- Posts a message, or a reply to one, in a channel; `p_channel` null is the team's, made with its first
-- message. `p_id` is the app's own, so a message sent twice is kept once. Returns the channel and the
-- message's number.
create function app.post_message(p_project uuid, p_channel uuid, p_id uuid, p_words text, p_reply_to uuid, p_files uuid[], p_mentions uuid[], p_refs jsonb)
returns table (channel_id uuid, number integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  c public.conversation_channel := app.channel_to_write(p_project, p_channel);
begin
  return query select c.id, app.save_message(c, p_id, p_words, p_reply_to, p_files, p_mentions, p_refs, null, null, null, null);
end $$;

-- "Add what was said elsewhere" (E150): words from Teams, an email or a corridor, with who said them, where
-- and the day, into the team channel alone. It is the adder's row and never drawn as the person's own post.
create function app.add_said(p_project uuid, p_id uuid, p_words text, p_said_by uuid, p_where text, p_on date, p_mentions uuid[], p_refs jsonb)
returns table (channel_id uuid, number integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  c public.conversation_channel := app.channel_to_write(p_project, null);
begin
  if p_said_by is null then raise exception 'badSaid' using errcode = '22023'; end if;
  return query select c.id, app.save_message(c, p_id, p_words, null, null, p_mentions, p_refs, p_said_by, p_where, p_on, null);
end $$;

-- The project manager's announcement to the team (E151), on top until each person presses "Got it" or its
-- last day passes: 7 days ahead when none is given, 14 at most, three standing at once.
create function app.announce(p_project uuid, p_id uuid, p_words text, p_until date, p_files uuid[], p_mentions uuid[], p_refs jsonb)
returns table (channel_id uuid, number integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  c public.conversation_channel;
  v_day date := app.project_day(p_project);
  v_until date := coalesce(p_until, v_day + 7);
  v_new boolean;
  v_number integer;
begin
  if not app.reads_team_channel(p_project) then raise exception 'channel not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(p_project) then raise exception 'only the project manager announces' using errcode = '42501'; end if;
  c := app.channel_to_write(p_project, null);
  -- Sent again after a dropped connection, it is the announcement already there: neither counted nor audited twice.
  v_new := not exists (select 1 from public.message m where m.id = p_id);
  if v_new and (v_until < v_day or v_until > v_day + 14) then
    raise exception 'badLastDay' using errcode = '22023', detail = 'An announcement''s last day is from today to 14 days ahead.';
  end if;
  if v_new and (select count(*) from public.message m
                where m.channel_id = c.id and m.announced_until is not null and not m.announcement_ended and app.announcement_stands(m)) >= 3 then
    raise exception 'tooManyAnnouncements' using errcode = '22023', detail = 'Three announcements stand at once.';
  end if;
  v_number := app.save_message(c, p_id, p_words, null, p_files, p_mentions, p_refs, null, null, null, v_until);
  if v_new then
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), c.org_id, c.project_id, app.user_id(), 'conversation.announce', 'message', p_id, jsonb_build_object('channel', c.id));
  end if;
  return query select c.id, v_number;
end $$;

-- Ends an announcement early, for everyone; it stays among the messages, and who pressed "Got it" goes.
create function app.end_announcement(p_message uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message := app.message_to_change(p_message);
begin
  if not app.is_project_manager(m.project_id) then raise exception 'only the project manager ends an announcement' using errcode = '42501'; end if;
  if m.announced_until is null then raise exception 'notAnAnnouncement' using errcode = '22023'; end if;
  update public.message set announcement_ended = true where id = m.id and not announcement_ended;
  delete from public.announcement_read where message_id = m.id;
end $$;

-- Changes the words of one's own message, and whom and what it names. It then reads "Edited", whether its
-- words changed or a record named among them; the earlier words are not kept.
create function app.edit_message(p_message uuid, p_words text, p_mentions uuid[], p_refs jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message := app.message_to_change(p_message);
  v_words text := app.message_words(p_words);
  v_named jsonb := (select jsonb_agg(jsonb_build_array(r.record_type, r.record_id) order by r.place) from public.message_ref r where r.message_id = p_message);
begin
  if m.author_id <> app.user_id() then raise exception 'only the person who wrote a message changes it' using errcode = '42501'; end if;
  if v_words is null and (m.origin <> 'app' or not exists (select 1 from public.message_file f where f.message_id = m.id)) then
    raise exception 'messageEmpty' using errcode = '22023';
  end if;
  perform app.set_message_marks(m, v_words, p_mentions, p_refs);
  if v_words is distinct from m.words
     or v_named is distinct from (select jsonb_agg(jsonb_build_array(r.record_type, r.record_id) order by r.place) from public.message_ref r where r.message_id = m.id) then
    update public.message set words = v_words, edited_at = now(), edited_on = app.project_day(m.project_id) where id = m.id;
  end if;
end $$;

-- Removes a message (E153): its words, whom and what it names and its files go now, search with them; its
-- place stays, so replies still make sense. By the person who wrote it, the person it quotes, or the
-- project manager, whose removal of someone else's message is the only one the audit trail names, by ids.
-- Returns how it was removed.
create function app.remove_message(p_message uuid) returns text
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message := app.message_to_change(p_message);
  v_how text := case
    when m.author_id = app.user_id() then 'writer'
    when m.said_by_person_id is not null and app.is_me(m.said_by_person_id) then 'quoted'
    when app.is_project_manager(m.project_id) then 'manager' end;
begin
  if v_how is null then raise exception 'only the person who wrote or said it, or the project manager, removes a message' using errcode = '42501'; end if;
  delete from public.message_mention where message_id = m.id;
  delete from public.message_ref where message_id = m.id;
  delete from public.announcement_read where message_id = m.id;
  with gone as (delete from public.message_file f where f.message_id = m.id returning f.file_key, f.thumbnail_key)
  insert into public.conversation_file_removed (file_key)
  select distinct k from gone, unnest(array[gone.file_key, gone.thumbnail_key]) k where k is not null
  on conflict (file_key) do update set removed_at = now();
  update public.message set words = null, pinned = false, announcement_ended = announced_until is not null, removed_at = now(), removed_how = v_how where id = m.id;
  if v_how = 'manager' then
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), m.org_id, m.project_id, app.user_id(), 'conversation.remove', 'message', m.id, jsonb_build_object('channel', m.channel_id));
  end if;
  return v_how;
end $$;

-- Pins a message or unpins it, 10 at most in a channel. The row does not say who did.
create function app.pin_message(p_message uuid, p_pinned boolean) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message := app.message_to_change(p_message);
begin
  if m.pinned is not distinct from coalesce(p_pinned, false) then return; end if;
  if p_pinned and (select count(*) from public.message x where x.channel_id = m.channel_id and x.pinned) >= 10 then
    raise exception 'tooManyPins' using errcode = '22023', detail = '10 messages are pinned in a channel at most.';
  end if;
  update public.message set pinned = coalesce(p_pinned, false) where id = m.id;
end $$;

-- "Got it" on an announcement (E151), for the person pressing it alone: nothing is returned, announced or
-- audited, and pressing it again, or on one that has ended, changes nothing. It saves on an archived
-- project too, as one's own reading marks do.
create function app.got_it(p_message uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message;
begin
  -- Read under a lock that ending or removing the announcement waits for, so no mark is left behind it.
  select * into m from public.message x where x.id = p_message and x.org_id = app.org_id() and app.reads_channel(x.channel_id) for share;
  if m.id is null then raise exception 'message not found' using errcode = 'P0002'; end if;
  if not app.announcement_stands(m) then return; end if;
  insert into public.announcement_read (org_id, project_id, channel_id, message_id, user_id)
  values (m.org_id, m.project_id, m.channel_id, m.id, app.user_id())
  on conflict do nothing;
end $$;

-- Keeps one's own place in a channel: the last message shown, never moving back. Nothing is returned,
-- announced or audited.
create function app.keep_place(p_channel uuid, p_number integer) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.conversation_channel;
begin
  select * into c from public.conversation_channel x where x.id = p_channel and app.reads_channel(x.id);
  if c.id is null then raise exception 'channel not found' using errcode = 'P0002'; end if;
  insert into public.channel_place as p (org_id, project_id, channel_id, user_id, last_number)
  values (c.org_id, c.project_id, c.id, app.user_id(), greatest(0, least(coalesce(p_number, 0), c.last_number)))
  on conflict (channel_id, user_id) do update set last_number = excluded.last_number where p.last_number < excluded.last_number;
end $$;

-- The project manager's changes to the team channel: whether Deputy reads it, and its Teams link (null or
-- empty takes the link off). Only the keys given change. Writes no audit row: the line at the channel's top
-- says so to everyone who reads it. Returns the channel.
create function app.set_channel(p_project uuid, p_channel uuid, p_changes jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.conversation_channel;
  v_url text := nullif(btrim(coalesce(p_changes->>'teamsUrl', '')), '');
begin
  if not (case when p_channel is null then app.reads_team_channel(p_project) else app.reads_channel(p_channel) end) then
    raise exception 'channel not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(p_project) then raise exception 'only the project manager changes a channel' using errcode = '42501'; end if;
  if jsonb_typeof(p_changes) is distinct from 'object' or exists (select 1 from jsonb_object_keys(p_changes) k where k not in ('deputyReads', 'teamsUrl'))
     or (p_changes ? 'deputyReads' and jsonb_typeof(p_changes->'deputyReads') <> 'boolean')
     or (p_changes ? 'teamsUrl' and jsonb_typeof(p_changes->'teamsUrl') not in ('string', 'null')) then
    raise exception 'badChange' using errcode = '22023';
  end if;
  if v_url is not null and (length(v_url) > 2000 or v_url !~ '^https://(teams\.microsoft\.com|teams\.live\.com)/[^[:space:][:cntrl:]"<>\\]*$') then
    raise exception 'badTeamsLink' using errcode = '22023', detail = 'A link on teams.microsoft.com or teams.live.com.';
  end if;
  c := app.channel_to_write(p_project, p_channel);
  update public.conversation_channel x
  set deputy_reads = coalesce((p_changes->>'deputyReads')::boolean, x.deputy_reads),
      teams_url = case when p_changes ? 'teamsUrl' then v_url else x.teams_url end
  where x.id = c.id;
  return c.id;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Files.

-- Hands a stored file to the sweep: one that was stored and that no row then took, or one the sweep found
-- stored again since it was let go. The sweep asks, a grace later, whether a row of any project uses it by
-- then, so a file in use never goes. A key of the caller's own organisation, or, from the worker, any; for
-- any other it does nothing, and says nothing.
create function app.let_file_go(p_key text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if app.user_id() is null or (starts_with(p_key, app.org_id()::text || '/') and app.org_role() is not null) then
    insert into public.conversation_file_removed (file_key) values (p_key) on conflict (file_key) do update set removed_at = now();
  end if;
end $$;

-- Keeps an uploaded file for a message not sent yet, seen by its uploader alone. The server has stored the
-- bytes and read the type from them. Returns the channel.
create function app.add_message_file(p_project uuid, p_channel uuid, p_id uuid, p_kind text, p_file_key text, p_sha256 text, p_file_name text, p_file_size integer, p_content_type text)
returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.conversation_channel := app.channel_to_write(p_project, p_channel);
begin
  insert into public.message_file (id, org_id, project_id, channel_id, kind, file_key, sha256, file_name, file_size, content_type, uploaded_by)
  values (p_id, c.org_id, c.project_id, c.id, p_kind, p_file_key, p_sha256, p_file_name, p_file_size, p_content_type, app.user_id());
  return c.id;
end $$;

-- Takes back one's own file before it is sent. A file already sent goes with its message.
create function app.drop_message_file(p_file uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  f public.message_file;
begin
  select * into f from public.message_file x where x.id = p_file and x.org_id = app.org_id() and x.uploaded_by = app.user_id() and x.message_id is null;
  if f.id is null then raise exception 'file not found' using errcode = 'P0002'; end if;
  perform app.channel_to_write(f.project_id, f.channel_id);
  delete from public.message_file x where x.id = f.id and x.message_id is null;
  if not found then raise exception 'file not found' using errcode = 'P0002'; end if;
  insert into public.conversation_file_removed (file_key)
  select distinct k from unnest(array[f.file_key, f.thumbnail_key]) k where k is not null
  on conflict (file_key) do update set removed_at = now();
end $$;

-- A photo's thumbnail, drawn by the job `message_thumbnail` as the person who uploaded it. Returns whether
-- the photo is still there: one removed while its thumbnail was drawn leaves only the drawing to remove.
create function app.set_message_thumbnail(p_file uuid, p_key text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.message_file f set thumbnail_key = p_key
  where f.id = p_file and f.org_id = app.org_id() and f.kind = 'photo' and f.uploaded_by = app.user_id() and app.reads_channel(f.channel_id);
  if found then return true; end if;
  perform app.let_file_go(p_key);
  return false;
end $$;

-- The worker's sweep, for its own connection only. It drops files left a day without being sent and the
-- "Got it" of announcements past their last day, and hands back the stored files of removed messages that
-- no row of any project uses any more, for the worker to take out of storage before it commits. `p_before`
-- leaves alone what went since, as every removal from storage does (docs/architecture.md section 8).
create function app.sweep_conversation(p_before timestamptz) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  v_keys text[];
begin
  if app.user_id() is not null then raise exception 'only the worker sweeps the conversation' using errcode = '42501'; end if;
  delete from public.announcement_read r using public.message m where m.id = r.message_id and not app.announcement_stands(m);
  with gone as (
    delete from public.message_file f using public.project pr
    where pr.id = f.project_id and pr.archived_at is null and f.message_id is null and f.uploaded_at < now() - interval '1 day'
    returning f.file_key, f.thumbnail_key)
  insert into public.conversation_file_removed (file_key)
  select distinct k from gone, unnest(array[gone.file_key, gone.thumbnail_key]) k where k is not null
  on conflict (file_key) do nothing;
  with taken as (delete from public.conversation_file_removed x where x.removed_at <= p_before returning x.file_key)
  select coalesce(array_agg(t.file_key), '{}') into v_keys from taken t;
  return query select k from unnest(v_keys) k where not exists (select 1 from app.file_keys_in_use(v_keys) u where u = k);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Finding a message by its words, or by a file's name, in the channels of a project the caller reads,
-- newest first, 200 at most (E158). By words only: there is no filter, order or group by person, here or
-- anywhere (section 10). A definer, so the index serves it: Postgres keeps a table's own rules ahead of a
-- search's comparison, which would then read every message; the caller's channels are asked first instead.
create function app.search_messages(p_project uuid, p_words text) returns table (message_id uuid, channel_id uuid, file_id uuid, rank real)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  v_channels uuid[] := array(select c.id from public.conversation_channel c where c.project_id = p_project and app.reads_channel(c.id));
  v_query tsquery := app.search_query(p_words);
begin
  if v_query is null or cardinality(v_channels) = 0 then return; end if;
  return query
  with said as (
    select m.id, m.channel_id, m.number, m.words from public.message m
    where m.channel_id = any (v_channels) and m.words is not null and app.search_vector(m.words) @@ v_query
    order by m.number desc limit 200),
  files as (
    select f.message_id, f.channel_id, m.number, f.id, f.file_name from public.message_file f join public.message m on m.id = f.message_id
    where f.channel_id = any (v_channels) and f.message_id is not null and app.search_vector(translate(f.file_name, '-_.()[]', '       ')) @@ v_query
    order by m.number desc limit 200),
  found as (
    select s.id as message_id, s.channel_id, null::uuid as file_id, s.number, ts_rank(app.search_vector(s.words), v_query) as rank from said s
    union all
    select f.message_id, f.channel_id, f.id, f.number, ts_rank(app.search_vector(translate(f.file_name, '-_.()[]', '       ')), v_query) from files f)
  select x.message_id, x.channel_id, x.file_id, x.rank from found x order by x.number desc, x.file_id nulls first limit 200;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Rules and grants.

alter table conversation_channel enable row level security;
alter table message enable row level security;
alter table message_mention enable row level security;
alter table message_ref enable row level security;
alter table message_file enable row level security;
alter table announcement_read enable row level security;
alter table channel_place enable row level security;
alter table conversation_file_removed enable row level security;

create policy conversation_channel_select on conversation_channel for select using (org_id = app.org_id() and id in (select app.my_channel_ids()));
create policy message_select on message for select using (org_id = app.org_id() and channel_id in (select app.my_channel_ids()));
create policy message_mention_select on message_mention for select using (org_id = app.org_id() and channel_id in (select app.my_channel_ids()));
create policy message_ref_select on message_ref for select using (org_id = app.org_id() and channel_id in (select app.my_channel_ids()));
-- A file not yet sent is its uploader's alone.
create policy message_file_select on message_file for select using (
  org_id = app.org_id() and channel_id in (select app.my_channel_ids()) and (message_id is not null or uploaded_by = app.user_id()));
-- One's own marks, and no one else's, with no exception for any role: not for the project manager who
-- announced it, not for an owner or an admin.
create policy announcement_read_select on announcement_read for select using (org_id = app.org_id() and user_id = app.user_id());
create policy channel_place_select on channel_place for select using (org_id = app.org_id() and user_id = app.user_id());

-- Read only: every write goes through the functions above. The channel and the message by their named
-- columns, never the system's own (the head of this file says why).
grant select (id, org_id, project_id, kind, party_id, who_writes, deputy_reads, teams_url, state, opened_by, opened_at, last_number)
  on conversation_channel to almodeer_app;
grant select (id, org_id, project_id, channel_id, number, reply_to, author_id, author_person_id, words, origin, said_by_person_id, said_where, said_on, on_day,
  saved_at, edited_at, edited_on, removed_at, removed_how, pinned, announced_until, announcement_ended) on message to almodeer_app;
grant select on message_mention, message_ref, message_file, announcement_read, channel_place to almodeer_app;

revoke execute on function app.reads_team_channel(uuid), app.reads_channel(uuid), app.writes_channel(uuid), app.my_channel_ids(), app.channel_reader(uuid), app.channel_readers(uuid, uuid), app.people_named(uuid, uuid[]), app.tasks_named(uuid, uuid[]),
  app.may_mention_record(uuid, text, uuid), app.keep_channel_fixed(), app.keep_message_fixed(), app.keep_message_file_fixed(), app.notify_talk(),
  app.channel_to_write(uuid, uuid), app.message_to_change(uuid), app.message_words(text), app.set_message_marks(public.message, text, uuid[], jsonb),
  app.save_message(public.conversation_channel, uuid, text, uuid, uuid[], uuid[], jsonb, uuid, text, date, date), app.announcement_stands(public.message),
  app.post_message(uuid, uuid, uuid, text, uuid, uuid[], uuid[], jsonb), app.add_said(uuid, uuid, text, uuid, text, date, uuid[], jsonb),
  app.announce(uuid, uuid, text, date, uuid[], uuid[], jsonb), app.end_announcement(uuid), app.edit_message(uuid, text, uuid[], jsonb), app.remove_message(uuid),
  app.pin_message(uuid, boolean), app.got_it(uuid), app.keep_place(uuid, integer), app.set_channel(uuid, uuid, jsonb),
  app.add_message_file(uuid, uuid, uuid, text, text, text, text, integer, text), app.drop_message_file(uuid), app.let_file_go(text), app.set_message_thumbnail(uuid, text),
  app.sweep_conversation(timestamptz), app.search_messages(uuid, text) from public;
grant execute on function app.reads_team_channel(uuid), app.reads_channel(uuid), app.writes_channel(uuid), app.my_channel_ids(), app.channel_reader(uuid), app.channel_readers(uuid, uuid), app.people_named(uuid, uuid[]), app.tasks_named(uuid, uuid[]),
  app.post_message(uuid, uuid, uuid, text, uuid, uuid[], uuid[], jsonb), app.add_said(uuid, uuid, text, uuid, text, date, uuid[], jsonb),
  app.announce(uuid, uuid, text, date, uuid[], uuid[], jsonb), app.end_announcement(uuid), app.edit_message(uuid, text, uuid[], jsonb), app.remove_message(uuid),
  app.pin_message(uuid, boolean), app.got_it(uuid), app.keep_place(uuid, integer), app.set_channel(uuid, uuid, jsonb),
  app.add_message_file(uuid, uuid, uuid, text, text, text, text, integer, text), app.drop_message_file(uuid), app.let_file_go(text), app.set_message_thumbnail(uuid, text),
  app.sweep_conversation(timestamptz), app.search_messages(uuid, text) to almodeer_app;

-- ---------------------------------------------------------------------------------------------
-- The queue: a photo's thumbnail, drawn once by the worker.

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive', 'rehearse_failures', 'suggest_habit',
  'draft_handover_letter', 'export_closure_pack', 'message_thumbnail'));
insert into job_subject_table (kind, table_name) values ('message_thumbnail', 'message_file');

-- ---------------------------------------------------------------------------------------------
-- An archived project's conversation is read-only, but for a person's own marks (section 7.4).

insert into archive_guard_exemption (table_name, reason) values
  ('announcement_read', 'Each person''s own "Got it", read by that person alone.'),
  ('channel_place', 'Each person''s own place in a channel, read by that person alone.');
select app.install_archive_guards();
