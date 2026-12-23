-- Step 3g-a, track B: what is said in the project's conversation becomes a record (docs/conversation.md
-- sections 6, 8, 12 and 13; docs/architecture.md section 3.19).
--
-- message_proposal holds every record a message was turned into, and what waits for a manager's decision: what
-- a team member proposed, and what Deputy read. It keeps the words it rests on as they stood, and what the
-- sheet would save. It never makes a record: the record is the plan's own, the decision log's, a register's or
-- the change log's, made by its own code in the same transaction as app.settle_proposal, which writes the link
-- from the message and keeps the words. A card of Deputy's holds whole sentences of one message or two, and waits
-- while they stand in them; a person's follows its message (app.follow_messages).
--
-- Who reads one (section 9): the project's managers; the person who proposed it; and, while it waits, the person
-- in whose own words Deputy read a commitment. Always someone who reads the team channel, so never a guest,
-- the sponsor, a client's or a vendor's person, an observer or the organisation's leaders. Every write is a
-- function that decides who may. Set aside, a proposal keeps a digest of each sentence and nothing else, so that the
-- same words are not proposed again, and nobody reads even that.

create table message_proposal (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  kind text not null check (kind in ('commitment', 'task', 'decision', 'risk', 'issue', 'lesson', 'request')),
  state text not null check (state in ('waiting', 'recorded', 'dismissed')),
  -- A digest of each sentence that says it, in its message, by which the same words are known again (app.sentence_keys); of a
  -- person's, which rests on its whole message, one of the message (app.message_key).
  keys text[] not null check (cardinality(keys) > 0 and array_to_string(keys, ' ') ~ '^([0-9a-f]{64}( |$))+$'),
  origin text check (origin in ('deputy', 'person')),
  -- The person who proposed it, or the manager who recorded it at once. None for Deputy's.
  proposed_by uuid references app_user(id),
  proposed_on date,
  -- The messages it rests on, of its own channel and in the channel's order, and the words it was made from: each its
  -- message, the words as they stood, who said them, the day and the records they name, by type and id; `asked` on a request
  -- that is answered, `reason` on the words that give a decision's reason. A person's rests on its message whole.
  messages uuid[] not null default '{}' check (cardinality(messages) <= 2),
  quotes jsonb not null default '[]' check (jsonb_typeof(quotes) = 'array' and jsonb_array_length(quotes) <= 3),
  -- What the sheet would save, by packages/domain RECORD_FIELDS; kept once recorded only while it can wait again.
  fields jsonb check (jsonb_typeof(fields) = 'object' and length(fields::text) <= 8192),
  -- Whether its title is the sentence itself, for a person to shorten.
  needs_title boolean not null default false,
  -- Whose commitment Deputy read, and whether they have said that is right.
  speaker_person_id uuid,
  speaker_agreed boolean not null default false,
  -- The record it became; whether that record was made from it, and not one the project already held; and the
  -- kind it waited as before, so that taking the record back makes the same card wait again.
  record_type text check (record_type in ('plan_task', 'decision', 'register_entry', 'change_request')),
  record_id uuid,
  record_made boolean not null default false,
  waited_as text check (waited_as in ('commitment', 'task', 'decision', 'risk', 'issue', 'lesson', 'request')),
  -- Whether one of its messages was edited since it was made.
  changed boolean not null default false,
  -- The app's own id of the press that put it forward or recorded it, so that a press sent twice counts once.
  press_id uuid,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, channel_id) references conversation_channel(project_id, id) on delete cascade,
  foreign key (project_id, speaker_person_id) references person(project_id, id) on delete set null (speaker_person_id),
  unique (org_id, id),
  check ((record_type is null) = (record_id is null) and (record_id is null) = (state <> 'recorded')),
  check ((state = 'recorded') or (not record_made and waited_as is null)),
  check ((origin = 'person') = (proposed_by is not null)),
  check (state = 'dismissed' or (origin is not null and proposed_on is not null and cardinality(messages) > 0)),
  check (state <> 'waiting' or fields is not null),
  check (origin is distinct from 'deputy' or (kind in ('commitment', 'decision') or state = 'recorded')),
  -- Set aside, it holds nothing but its place in the project, its kind and the digests.
  constraint message_proposal_emptied check (state <> 'dismissed' or (origin is null and proposed_by is null and proposed_on is null and messages = '{}'
    and quotes = '[]' and fields is null and not needs_title and speaker_person_id is null and not speaker_agreed and not changed and press_id is null))
);
-- One card at a time for a message and a kind that people proposed.
create unique index message_proposal_person_idx on message_proposal((messages[1]), kind) where origin = 'person' and state = 'waiting';
create index message_proposal_keys_idx on message_proposal using gin (keys);
create unique index message_proposal_press_idx on message_proposal(channel_id, press_id) where press_id is not null;
create index message_proposal_project_idx on message_proposal(project_id, state);
create index message_proposal_messages_idx on message_proposal using gin (messages);
create index message_proposal_record_idx on message_proposal(record_id) where record_id is not null;

-- Set on a message Deputy is to read again: its words said something a card of Deputy's held, and an edit or a removal
-- took the card away. It names the card's other message, to be read beside it. Not for the app role, which has the
-- columns of `message` one by one: app.messages_to_read_again tells the managers' own runs.
alter table message add column deputy_reads_again uuid[];
create index message_reads_again_idx on message(channel_id) where deputy_reads_again is not null;

-- ---------------------------------------------------------------------------------------------
-- A message at the end of a link (E149): only ever the end it comes from, and only as what became a record.

alter table record_link drop constraint record_link_from_type_check;
alter table record_link add constraint record_link_ends_3g check (
  from_type in ('register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task', 'deliverable', 'message'));
alter table record_link add constraint record_link_message_3g check (
  from_type <> 'message' or (relation = 'became' and to_type in ('plan_task', 'decision', 'register_entry', 'change_request')));

create or replace function app.link_end_exists(p_type text, p_id uuid, p_fact uuid, p_project uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_found boolean;
begin
  if p_type = 'deliverable' then
    return exists (select 1 from public.contract_item ci where ci.id = p_fact and ci.project_id = p_project and ci.kind = 'deliverable');
  end if;
  if p_type not in ('register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task', 'message') then
    return false;
  end if;
  execute format('select exists (select 1 from public.%I where id = $1 and project_id = $2)', p_type) into v_found using p_id, p_project;
  return v_found;
end $$;

-- As before, each end under the reader's own rules: a message for whoever reads its channel. The sponsor, who
-- reads a confirmed risk and not the team channel, reads no link on it.
create or replace function app.reads_link_end(p_type text, p_id uuid, p_project uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select case p_type
    when 'register_entry' then exists (select 1 from public.register_entry e where e.id = p_id)
    when 'stakeholder' then exists (select 1 from public.stakeholder s where s.id = p_id)
    when 'decision' then exists (select 1 from public.decision d where d.id = p_id)
    when 'change_request' then exists (select 1 from public.change_request c where c.id = p_id)
    when 'plan_task' then exists (select 1 from public.plan_task t where t.id = p_id)
    when 'deliverable' then app.register_role(p_project) is not null
    when 'message' then exists (select 1 from public.message m where m.id = p_id)
    else false end
$$;

-- A message's link is written by app.settle_proposal alone, with the words it was made from: never by hand.
drop policy record_link_insert on record_link;
create policy record_link_insert on record_link for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and created_by = app.user_id() and from_type <> 'message');
-- And it is taken off only by a manager who reads the message: a deletion that names no row is judged by this rule
-- alone, so without it a guest made a co-manager would take off links they are never shown, and the kept words with them.
drop policy record_link_delete on record_link;
create policy record_link_delete on record_link for delete using (
  org_id = app.org_id() and app.manages_project(project_id) and (from_type <> 'message' or app.reads_link_end(from_type, from_id, project_id)));

-- ---------------------------------------------------------------------------------------------
-- The steps the functions below share, out of the app role's reach.

-- The sentences of a text, in their order and each without the space around it or the stop it ends with. packages/domain
-- `sentencesIn` cuts a text at the same places.
create function app.sentences(t text) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select s from (select n, btrim(regexp_replace(regexp_replace(x, '\s+', ' ', 'g'), '[\s.!…]+$', '')) as s
                              from regexp_split_to_table(regexp_replace(t, '[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]', ' ', 'g'), '(?<=[.!?؟…])\s+|\s*\n\s*') with ordinality as r(x, n)) y
               where s <> '' order by n)
$$;

-- The records a message names, each by its type and its id, in the order of their marks: from one of them on, that many.
create function app.message_records(p_message uuid, p_from integer default 0, p_count integer default 20) returns jsonb
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('type', r.record_type, 'id', r.record_id) order by r.place), '[]')
  from public.message_ref r where r.message_id = p_message and r.place >= p_from and r.place < p_from + p_count
$$;

-- Words with the id of each record they name after its mark. A mark is the same whatever it stands for, so without this two
-- sentences that differ in nothing but the task they name would be one.
create function app.named_words(p_words text, p_records jsonb) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select string_agg(case when n > 1 then coalesce(p_records->(n::integer - 2)->>'id', '') else '' end || w, U&'\FFFC' order by n)
  from regexp_split_to_table(p_words, U&'\FFFC') with ordinality as r(w, n)
$$;

-- What each sentence of a quote is known again by, however its letters, spaces and last mark are written. The same words said
-- another day are another message's, and the same words of another task are another sentence.
create function app.sentence_keys(q jsonb) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select encode(sha256(convert_to((q->>'messageId') || E'\n' || btrim(regexp_replace(app.fold(s), '[\s?؟,،;؛:]+$', '')), 'UTF8')), 'hex')
               from unnest(app.sentences(app.named_words(q->>'words', q->'records'))) s)
$$;

-- What a message is known by, whole: for what people made of it, who point at no sentence.
create function app.message_key(p_message uuid) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select encode(sha256(convert_to(p_message::text, 'UTF8')), 'hex')
$$;

-- The person whose words a message holds: the one it quotes, else the one who wrote it (section 5.6).
create function app.message_speaker(m public.message) returns uuid
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(m.said_by_person_id, m.author_person_id)
$$;

-- Words of a message as a card and a record keep them. `p_before`: how many records the message names before them.
create function app.message_quote(m public.message, p_words text, p_before integer default 0) returns jsonb
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object('messageId', m.id, 'words', p_words, 'personId', app.message_speaker(m), 'on', coalesce(m.said_on, m.on_day),
    'records', app.message_records(m.id, p_before, length(p_words) - length(replace(p_words, U&'\FFFC', ''))))
$$;

-- Whether two kinds are one thing said twice (section 6.1): a commitment is a task with a date, and an issue is a
-- risk that has happened.
create function app.same_thing(a text, b text) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select a = b or (a in ('commitment', 'task') and b in ('commitment', 'task')) or (a in ('risk', 'issue') and b in ('risk', 'issue'))
$$;

-- The messages whose words say the thing itself: all a proposal rests on, but for one that only gives the reason.
create function app.says_it(p public.message_proposal) returns uuid[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select x from unnest(p.messages) x where (select coalesce(bool_or(not q ? 'reason'), true) from jsonb_array_elements(p.quotes) q where q->>'messageId' = x::text))
$$;

-- What a sheet or a card was filled from: a digest of its messages as they stand. Recording, linking and proposing
-- send it back, so that a record is never made from words that were changed meanwhile and then kept with the new ones.
-- It runs as the caller, who gets one only for messages they read.
create function app.words_mark(p_messages uuid[]) returns text
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select encode(sha256(convert_to(coalesce(string_agg(m.id || ' ' || coalesce(extract(epoch from m.edited_at)::text, '-') || ' ' || coalesce(m.words, ''), E'\n' order by m.number), ''), 'UTF8')), 'hex')
  from public.message m where m.id = any (p_messages)
$$;

-- The card that waits on a message for a thing of this kind, of those the caller reads: the one a person put
-- forward, else the one whose words come first in the message. The sheet of the message opens with what it holds and
-- names it when it saves; another card, on other words of the same message, goes on waiting.
create function app.card_on(p_message uuid, p_kind text) returns uuid
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select x.id from public.message_proposal x join public.message m on m.id = p_message and m.channel_id = x.channel_id
  where x.state = 'waiting' and x.messages @> array[p_message] and app.same_thing(x.kind, p_kind) and app.says_it(x) @> array[p_message]
  order by x.origin = 'person' desc,
    (select min(strpos(app.named_words(m.words, app.message_records(m.id)), app.named_words(q->>'words', q->'records'))) from jsonb_array_elements(x.quotes) q
     where q->>'messageId' = p_message::text and not q ? 'reason'), x.id
  limit 1
$$;

-- Whether a mark is of a message as it stands: alone, or with the others that the card waiting on it rests on.
create function app.mark_stands(p_mark text, p_message uuid, p_card uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(p_mark = app.words_mark(array[p_message]) or p_mark = (select app.words_mark(x.messages) from public.message_proposal x where x.id = p_card), false)
$$;

-- The words of a text, each folded, and with "^" before it too where it is written with a capital: "Will" is a person, and
-- "will" is not. What stands between spaces, marks and signs is a word.
create function app.words_of(t text) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select distinct k from regexp_split_to_table(normalize(coalesce(t, ''), NFKC), '[[:space:]\u0001-/:-@\[-`{-©«-±´¶-¸»¿×÷،؛؟٪-٭۔\u2000-\u206F\u2190-\u22FF\u25A0-\u25FF\u3000-\u303F\uFFFC]+') w,
                 unnest(array[app.fold(w), case when left(w, 1) <> lower(left(w, 1)) then '^' || app.fold(w) end]) k where k <> '')
$$;

-- Has Deputy read some messages again, with others beside them, where a card it made of them went because one was changed
-- or removed: what it said may still be so, and nobody would know that it was read once. Not while its switch is off.
create function app.read_again(p_channel uuid, p_says uuid[], p_messages uuid[]) returns void
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  update public.message m set deputy_reads_again = array(select distinct x from unnest(coalesce(m.deputy_reads_again, '{}') || p_messages) x where x <> m.id)
  from public.conversation_channel c
  where c.id = p_channel and c.deputy_reads and m.channel_id = c.id and m.id = any (p_says) and m.removed_at is null and m.words is not null
$$;

-- Has proposals follow their messages as these stand now (sections 5.1 and 8.1): asked when a message is edited or
-- removed, and when a record is taken back and its card would wait again.
--
-- A card of Deputy's stands while every sentence it quotes is still one of its message's, and names the same records. Once a
-- message was edited around them it says so, and the writer's "that's right" is taken off. A person's stands while its message
-- does and names the records it did, with others after them at most, whose names the card may hold; and while it holds no word
-- that was in the message and is there no longer, a capital being part of the word but on the first of what they wrote. It
-- then takes the message's words of now.
--
-- One that no longer stands goes, digests and all, and what Deputy read is read again (app.read_again). A record made from
-- one stays, with the words its managers keep (section 6.4), and what its card would have waited with again goes.
create function app.follow_messages(p_ids uuid[], p_edited boolean) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
  m public.message;
  v_now jsonb;
  v_stands boolean;
  v_quotes jsonb;
begin
  for pr in select * from public.message_proposal x where x.id = any (p_ids) order by x.id for update loop
    select * into m from public.message x where x.id = pr.messages[1];
    v_now := app.message_quote(m, m.words);
    v_stands := case when pr.origin = 'deputy' then not exists (
        select 1 from jsonb_array_elements(pr.quotes) q left join public.message x on x.id = (q->>'messageId')::uuid
        where not coalesce(app.sentences(app.named_words(q->>'words', q->'records')) <@ app.sentences(app.named_words(x.words, app.message_records(x.id))), false))
      else m.removed_at is null and not exists (
        select 1 from jsonb_array_elements(pr.quotes->0->'records') with ordinality as r(x, n) where v_now->'records'->(n::integer - 1) is distinct from x)
      and not exists (
        select 1 from unnest(app.words_of(pr.quotes->0->>'words')) w
        where w <> all (app.words_of(m.words)) and w = any (app.words_of((
          select string_agg(lower(left(f #>> '{}', 1)) || substr(f #>> '{}', 2), E'\n') from jsonb_path_query(pr.fields - 'waits' - 'place', '$.** ? (@.type() == "string")') f)))) end;
    if v_stands then
      v_quotes := case when pr.origin = 'deputy' or pr.state = 'recorded' then pr.quotes when m.words is null then '[]'::jsonb else jsonb_build_array(v_now) end;
      update public.message_proposal set quotes = v_quotes, changed = changed or p_edited or quotes <> v_quotes, speaker_agreed = speaker_agreed and not p_edited where id = pr.id;
    elsif pr.state = 'recorded' then
      update public.message_proposal set fields = null, waited_as = null where id = pr.id;
    else
      delete from public.message_proposal where id = pr.id;
      if pr.origin = 'deputy' then perform app.read_again(pr.channel_id, app.says_it(pr), pr.messages); end if;
    end if;
  end loop;
end $$;

-- Sets proposals aside: everything of each goes but the digests that stop the same words being proposed again.
create function app.empty_proposals(p_ids uuid[]) returns void
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  update public.message_proposal set state = 'dismissed', kind = coalesce(waited_as, kind), origin = null, proposed_by = null, proposed_on = null, messages = '{}', quotes = '[]',
    fields = null, needs_title = false, speaker_person_id = null, speaker_agreed = false, record_type = null, record_id = null, record_made = false, waited_as = null,
    changed = false, press_id = null
  where id = any (p_ids)
$$;

-- The waiting proposal a change is for, its channel and its row locked. Not found, to anyone who does not read
-- the channel; refused by name once it is settled. The function that asked decides who may change it.
create function app.proposal_to_change(p_proposal uuid) returns public.message_proposal
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
begin
  select * into pr from public.message_proposal x where x.id = p_proposal and x.org_id = app.org_id();
  if pr.id is null or not app.reads_channel(pr.channel_id) or not app.reads_team_channel(pr.project_id) then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  perform app.channel_to_write(pr.project_id, pr.channel_id);
  select * into pr from public.message_proposal x where x.id = p_proposal for update;
  if pr.id is null or pr.state <> 'waiting' then raise exception 'proposalSettled' using errcode = '22023'; end if;
  return pr;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Proposing.

-- "Propose it" (section 6.3): anyone who writes in the channel puts what a message says before the managers,
-- filled as they would fill it. One card at a time for a message and a thing: a task beside a waiting commitment is
-- the same card twice. A message that is such a record already is refused by name, unless they cannot open that
-- record, whose being there is not theirs to know. Saying that it is another (`p_again`) passes that record, and a card
-- of Deputy's, which rests on its own words and not on the whole message as a person's does. The same press sent again
-- is the proposal it made.
create function app.propose_record(p_project uuid, p_message uuid, p_kind text, p_fields jsonb, p_press uuid, p_again boolean, p_mark text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.message := app.message_to_change(p_message);
  v_card public.message_proposal;
  v_id uuid;
begin
  if m.project_id <> p_project then raise exception 'message not found' using errcode = 'P0002'; end if;
  select x.id into v_id from public.message_proposal x where x.channel_id = m.channel_id and x.press_id = p_press and x.proposed_by = app.user_id();
  if v_id is not null then return v_id; end if;
  select * into v_card from public.message_proposal x where x.id = app.card_on(m.id, p_kind);
  if not app.mark_stands(p_mark, m.id, v_card.id) then raise exception 'messageChanged' using errcode = '22023'; end if;
  if length(p_fields::text) > 8192 then raise exception 'proposalTooLong' using errcode = '22023'; end if;
  if v_card.id is not null and not (v_card.origin = 'deputy' and coalesce(p_again, false)) then raise exception 'alreadyProposed' using errcode = '22023'; end if;
  if not coalesce(p_again, false) and exists (
    select 1 from public.message_proposal x
    where x.channel_id = m.channel_id and x.state = 'recorded' and x.messages @> array[m.id] and app.same_thing(x.kind, p_kind) and app.says_it(x) @> array[m.id]
      and app.link_end_exists(x.record_type, x.record_id, null, x.project_id)
      and (app.manages_project(p_project) or app.may_mention_record(p_project, x.record_type, x.record_id))) then
    raise exception 'alreadyRecorded' using errcode = '22023';
  end if;
  -- A person may propose again what was set aside: only Deputy is held to it.
  delete from public.message_proposal x where x.channel_id = m.channel_id and x.kind = p_kind and x.keys = array[app.message_key(m.id)] and x.state = 'dismissed';
  v_id := app.uuidv7();
  insert into public.message_proposal (id, org_id, project_id, channel_id, kind, state, keys, origin, proposed_by, proposed_on, messages, quotes, fields, press_id)
  values (v_id, m.org_id, m.project_id, m.channel_id, p_kind, 'waiting', array[app.message_key(m.id)], 'person', app.user_id(), app.project_day(m.project_id), array[m.id],
    case when m.words is null then '[]'::jsonb else jsonb_build_array(app.message_quote(m, m.words)) end, p_fields, p_press);
  return v_id;
end $$;

-- What Deputy read, saved by its job as the manager who opened the page (section 12.2). The checks that need the
-- words as they are now are made here, on the messages the channel holds: a message gone or changed since, a quote that is
-- not whole sentences of its message, and a commitment owed by anyone but the person who said it are left out. So is what
-- was proposed, recorded or set aside before, which the sentence tells and nothing Deputy calls it by: another thing found
-- in a sentence that is on record is that record. What people made of a message whole is the same where that message says
-- one such thing (`alone`, of a proposal: the messages of which the job found that so).
--
-- `p_sent`: the mark of each message as it was sent (app.words_mark). What Deputy answered of one changed since is not
-- kept, whatever it still says. Every message changed since is read again, with those that answer it, though Deputy had
-- nothing to say of it: it may hold a promise by now. `p_again`: those that were read again this time.
--
-- Returns the kinds saved, one a row. Its ids are random and not of their time, which would say when a manager opened the
-- page (section 10).
create function app.save_proposals(p_channel uuid, p_proposals jsonb, p_sent jsonb default '{}', p_again uuid[] default '{}') returns table (id uuid, kind text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  c public.conversation_channel;
  p jsonb;
  v_reason text;
  v_quotes jsonb;
  v_messages uuid[];
  v_owner uuid;
  v_speaks boolean;
  v_keys text[];
  v_alone text[];
  v_id uuid;
  v_changed uuid[];
begin
  select * into c from public.conversation_channel x where x.id = p_channel and x.org_id = app.org_id();
  if c.id is null or not app.reads_channel(p_channel) then raise exception 'channel not found' using errcode = 'P0002'; end if;
  if not app.manages_project(c.project_id) then raise exception 'Deputy proposes for the project''s managers' using errcode = '42501'; end if;
  c := app.channel_to_write(c.project_id, p_channel);
  if not c.deputy_reads then return; end if;
  if jsonb_typeof(p_proposals) <> 'array' or jsonb_array_length(p_proposals) > 5 then raise exception 'five proposals at most' using errcode = '23514'; end if;
  update public.message m set deputy_reads_again = null
  where m.channel_id = c.id and m.id = any (p_again) and coalesce(p_sent->>m.id::text, '') = app.words_mark(array[m.id]);
  v_changed := array(select m.id from public.message m where m.channel_id = c.id and p_sent ? m.id::text and m.words is not null and p_sent->>m.id::text <> app.words_mark(array[m.id]));
  perform app.read_again(c.id, array(select m.id from public.message m where m.channel_id = c.id and p_sent ? m.id::text and (m.id = any (v_changed) or m.reply_to = any (v_changed))), v_changed);
  for p in select x from jsonb_array_elements(p_proposals) x loop
    if p->>'kind' not in ('commitment', 'decision') or not exists (select 1 from jsonb_array_elements(p->'quotes') q where not (q ? 'asked' or q ? 'reason')) then
      raise exception 'Deputy proposes commitments and decisions, from words that say them' using errcode = '23514';
    end if;
    -- A reason is words of a sentence that is quoted, but where a record stands among them by its name.
    v_reason := p->'fields'->>'reason';
    if v_reason is not null and not exists (select 1 from jsonb_array_elements(p->'quotes') q where strpos(q->>'words', v_reason) > 0 or strpos(q->>'words', chr(65532)) > 0) then
      raise exception 'a reason is the words of a message' using errcode = '23514';
    end if;
    if exists (select 1 from jsonb_array_elements(p->'quotes') q where p_sent->>(q->>'messageId') <> app.words_mark(array[(q->>'messageId')::uuid])) then
      perform app.read_again(c.id, array(select (q->>'messageId')::uuid from jsonb_array_elements(p->'quotes') q where not q ? 'reason'), array(select (q->>'messageId')::uuid from jsonb_array_elements(p->'quotes') q));
      continue;
    end if;
    v_owner := case when p->>'kind' = 'commitment' then (p->'fields'->>'ownerPersonId')::uuid end;
    with quoted as (
      select m.id, m.number, q, app.message_speaker(m) as speaker, app.named_words(m.words, app.message_records(m.id)) as whole, app.message_quote(m, q->>'words', coalesce((q->>'before')::integer, 0)) as quote
      from jsonb_array_elements(p->'quotes') q join public.message m on m.id = (q->>'messageId')::uuid and m.channel_id = c.id
      where m.removed_at is null and m.words is not null),
    said as (
      select r.*, strpos(r.whole, w) as place, not (r.q ? 'asked' or r.q ? 'reason') as own
      from quoted r, app.named_words(r.quote->>'words', r.quote->'records') w
      where strpos(r.whole, w) > 0 and cardinality(app.sentences(w)) > 0 and app.sentences(w) <@ app.sentences(r.whole))
    select jsonb_agg(s.quote || case when s.q ? 'reason' then '{"reason": true}'::jsonb when s.q ? 'asked' then '{"asked": true}' else '{}' end order by s.number, s.place),
           array(select o.id from said o group by o.id, o.number order by o.number), bool_or(s.own and s.speaker = v_owner),
           array(select k from said o, unnest(app.sentence_keys(o.quote)) k where o.own),
           array(select app.message_key(o.id) from said o where not o.q ? 'reason' and p->'alone' ? o.id::text)
      into v_quotes, v_messages, v_speaks, v_keys, v_alone from said s;
    continue when v_quotes is null or jsonb_array_length(v_quotes) <> jsonb_array_length(p->'quotes') or (p->>'kind' = 'commitment' and v_speaks is not true);
    continue when exists (select 1 from public.message_proposal x where x.channel_id = c.id and
      ((x.keys && v_keys and (x.state = 'recorded' or app.same_thing(x.kind, p->>'kind'))) or (x.keys && v_alone and app.same_thing(x.kind, p->>'kind'))));
    v_id := gen_random_uuid();
    insert into public.message_proposal (id, org_id, project_id, channel_id, kind, state, keys, origin, proposed_on, messages, quotes, fields, needs_title, speaker_person_id)
    values (v_id, c.org_id, c.project_id, c.id, p->>'kind', 'waiting', v_keys, 'deputy', app.project_day(c.project_id), v_messages, v_quotes, p->'fields', coalesce((p->>'needsTitle')::boolean, false), v_owner);
    id := v_id;
    kind := p->>'kind';
    return next;
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- The person whose words they are, first (section 6.3).

-- A commitment Deputy read in the caller's own words, still waiting. Not found, to anyone else.
create function app.my_words_proposal(p_proposal uuid) returns public.message_proposal
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal := app.proposal_to_change(p_proposal);
begin
  if pr.origin is distinct from 'deputy' or pr.kind <> 'commitment' or not coalesce(app.is_me(pr.speaker_person_id), false) then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  return pr;
end $$;

-- "That's right": marks the card, and leaves the rest to the managers.
create function app.say_right(p_proposal uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal := app.my_words_proposal(p_proposal);
begin
  update public.message_proposal set speaker_agreed = true where id = pr.id and not speaker_agreed;
end $$;

-- "Not a commitment": it leaves every list, with no reason asked and nobody told.
create function app.not_a_commitment(p_proposal uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal := app.my_words_proposal(p_proposal);
begin
  perform app.empty_proposals(array[pr.id]);
end $$;

-- "Dismiss": a manager, on any card; the person who proposed one, on their own.
create function app.dismiss_proposal(p_proposal uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal := app.proposal_to_change(p_proposal);
begin
  if not app.manages_project(pr.project_id) and pr.proposed_by is distinct from app.user_id() then
    raise exception 'a manager dismisses a proposal, or the person who made it' using errcode = '42501';
  end if;
  perform app.empty_proposals(array[pr.id]);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Recording.

-- Joins a record of the project to the message it came from, or to the proposal that waited on one: called in the
-- transaction that made the record, or with one the project already held ("Link to this instead"). A manager
-- alone. Writes the link both pages read, from each message it came from, and keeps the words: the sentences a card of
-- Deputy's quotes, or the message as it stands. The audit trail names the link by its ids (app.audit_registers). Returns the
-- proposal that keeps them.
--
-- One thing never gets two records (section 6.1). Under the channel's lock: a card that waits is settled only by its
-- own id, so by someone who was shown it; the message itself is refused by name while a card waits on it for a thing of
-- this kind (app.card_on), and so is a second record of the same thing while the first is there, unless the manager
-- says that it is another (`p_again`), whose words are then the message's own; and a card of the same words that would
-- become the same thing is set aside. A message changed since the sheet was filled from it is refused by name too
-- (`p_mark`, app.words_mark).
create function app.settle_proposal(p_project uuid, p_message uuid, p_proposal uuid, p_kind text, p_record uuid, p_made boolean,
  p_press uuid, p_again boolean, p_mark text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
  m public.message;
  v_card uuid;
  v_table text := case p_kind when 'commitment' then 'plan_task' when 'task' then 'plan_task' when 'decision' then 'decision'
                  when 'risk' then 'register_entry' when 'issue' then 'register_entry' when 'lesson' then 'register_entry' when 'request' then 'change_request' end;
  v_fits boolean;
  v_messages uuid[];
  v_new integer;
begin
  if (p_message is null) = (p_proposal is null) then raise exception 'a message or a proposal' using errcode = '23514'; end if;
  if p_proposal is not null then
    pr := app.proposal_to_change(p_proposal);
    if pr.project_id <> p_project then raise exception 'proposal not found' using errcode = 'P0002'; end if;
  else
    m := app.message_to_change(p_message);
    if m.project_id <> p_project then raise exception 'message not found' using errcode = 'P0002'; end if;
    v_card := app.card_on(m.id, p_kind);
  end if;
  if not app.manages_project(p_project) then raise exception 'the project''s managers record' using errcode = '42501'; end if;
  if v_card is not null and not coalesce(p_again, false) then raise exception 'cardWaits' using errcode = '22023'; end if;
  -- A card of Deputy's rests on its own sentences, and a message can hold two promises; the message itself, or a card a person put forward, stands for all of it.
  if p_made and not coalesce(p_again, false) and exists (
    select 1 from public.message_proposal o
    where o.channel_id = coalesce(pr.channel_id, m.channel_id) and o.state = 'recorded' and app.same_thing(o.kind, p_kind)
      and case when pr.origin = 'deputy' then o.keys && pr.keys else app.says_it(o) && coalesce(pr.messages, array[m.id]) end
      -- Deleted on its own page since, there is no such record.
      and app.link_end_exists(o.record_type, o.record_id, null, o.project_id)) then
    raise exception 'alreadyRecorded' using errcode = '22023';
  end if;
  v_messages := coalesce(pr.messages, array[m.id]);
  if not coalesce(p_mark = app.words_mark(v_messages), false) and not (p_proposal is null and app.mark_stands(p_mark, m.id, v_card)) then
    raise exception 'messageChanged' using errcode = '22023';
  end if;
  v_fits := case v_table
    when 'plan_task' then exists (select 1 from public.plan_task t where t.id = p_record and t.project_id = p_project)
    when 'decision' then exists (select 1 from public.decision d where d.id = p_record and d.project_id = p_project and d.kind <> 'request')
    when 'register_entry' then exists (select 1 from public.register_entry e where e.id = p_record and e.project_id = p_project and e.kind::text = p_kind and e.state = 'confirmed')
    when 'change_request' then exists (select 1 from public.change_request c where c.id = p_record and c.project_id = p_project)
    else false end;
  if not v_fits then raise exception 'recordUnfit' using errcode = '22023'; end if;
  insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
  select app.uuidv7(), app.org_id(), p_project, 'message', x, v_table, p_record, 'became', app.user_id() from unnest(v_messages) x
  on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then raise exception 'alreadyLinked' using errcode = '22023'; end if;
  if pr.id is not null then
    update public.message_proposal set state = 'recorded', kind = p_kind, record_type = v_table, record_id = p_record, record_made = p_made, waited_as = pr.kind,
      press_id = p_press
    where id = pr.id;
    perform app.empty_proposals(array(select x.id from public.message_proposal x
      where x.id <> pr.id and x.channel_id = pr.channel_id and x.state = 'waiting' and x.keys && pr.keys and app.same_thing(x.kind, p_kind)));
    return pr.id;
  end if;
  insert into public.message_proposal (id, org_id, project_id, channel_id, kind, state, keys, origin, proposed_by, proposed_on, messages, quotes, record_type, record_id, record_made, press_id)
  values (app.uuidv7(), m.org_id, p_project, m.channel_id, p_kind, 'recorded', array[app.message_key(m.id)], 'person', app.user_id(), app.project_day(p_project),
    v_messages, case when m.words is null then '[]'::jsonb else jsonb_build_array(app.message_quote(m, m.words)) end, v_table, p_record, p_made, p_press)
  returning * into pr;
  return pr.id;
end $$;

-- "Undo", for a commitment or a task, or for a link to a record the project held: its links go, but for one that
-- another card on the same record rests on; a card that was waiting waits again while its messages still say what it
-- says, and one that never waited is gone. A task made from the message is deleted the plan's own way, which refuses one
-- changed since (`p_version`), and no copy of it is kept as of one deleted on the plan: nobody is offered it back, and its
-- name can be the very sentence that its writer takes back next. One that another message was linked to since stays.
create function app.undo_record(p_project uuid, p_proposal uuid, p_version integer) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
  v_trash uuid;
begin
  select * into pr from public.message_proposal x where x.id = p_proposal and x.project_id = p_project and x.org_id = app.org_id();
  if pr.id is null or not app.reads_channel(pr.channel_id) or not app.reads_team_channel(p_project) then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  perform app.channel_to_write(p_project, pr.channel_id);
  if not app.manages_project(p_project) then raise exception 'the project''s managers record' using errcode = '42501'; end if;
  select * into pr from public.message_proposal x where x.id = p_proposal for update;
  if pr.state is distinct from 'recorded' then raise exception 'proposalSettled' using errcode = '22023'; end if;
  -- A decision, an entry or a request made from a message is changed on its own page.
  if pr.record_made and pr.record_type <> 'plan_task' then raise exception 'recordUnfit' using errcode = '22023'; end if;
  if pr.record_made and exists (select 1 from public.message_proposal o where o.id <> pr.id and o.state = 'recorded' and o.record_id = pr.record_id) then
    raise exception 'changedElsewhere' using errcode = '40001', detail = 'Another message was linked to this record since.';
  end if;
  -- Unless the same words were put forward again since, or, for Deputy's, set aside.
  if pr.waited_as is not null and not exists (select 1 from public.message_proposal o where o.id <> pr.id and o.channel_id = pr.channel_id and app.same_thing(o.kind, pr.waited_as)
                                              and o.keys && pr.keys and (o.state = 'waiting' or (o.state = 'dismissed' and pr.origin = 'deputy'))) then
    update public.message_proposal set state = 'waiting', kind = waited_as, record_type = null, record_id = null, record_made = false, waited_as = null, press_id = null where id = pr.id;
    perform app.follow_messages(array[pr.id], false);
  else
    delete from public.message_proposal where id = pr.id;
    -- Its words were changed while it was recorded, so there is no card to wait again: they are read again in its place.
    if pr.origin = 'deputy' and pr.waited_as is null and pr.quotes <> '[]' then perform app.read_again(pr.channel_id, app.says_it(pr), pr.messages); end if;
  end if;
  delete from public.record_link l
  where l.project_id = p_project and l.from_type = 'message' and l.from_id = any (pr.messages) and l.to_type = pr.record_type and l.to_id = pr.record_id
    and not exists (select 1 from public.message_proposal o where o.id <> pr.id and o.state = 'recorded' and o.record_id = pr.record_id and o.messages @> array[l.from_id]);
  if pr.record_made then
    v_trash := app.delete_tasks(p_project, jsonb_build_array(jsonb_build_object('id', pr.record_id, 'version', p_version)));
    delete from public.plan_trash t where t.id = v_trash;
  end if;
end $$;

-- Takes the words a record was made from off it, for a manager: the record and its link stay (section 6.4). What its
-- card held goes with them, made of the same words, so taking the record back brings none of it back.
create function app.drop_quotes(p_proposal uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
begin
  select * into pr from public.message_proposal x where x.id = p_proposal and x.org_id = app.org_id();
  if pr.id is null or pr.state <> 'recorded' or not app.reads_channel(pr.channel_id) or not app.manages_project(pr.project_id) then
    raise exception 'proposal not found' using errcode = 'P0002';
  end if;
  perform app.channel_to_write(pr.project_id, pr.channel_id);
  update public.message_proposal set quotes = '[]', fields = null, waited_as = null
  where id = pr.id and state = 'recorded' and (quotes <> '[]' or waited_as is not null);
end $$;

-- ---------------------------------------------------------------------------------------------
-- What goes with what.

-- A message edited, a record it names among its words included, or removed: what waits on it follows, and what a record made from it would wait with again
-- (app.follow_messages). A record already made stays, and the managers keep the words it was made from (section 8.1).
create function app.message_proposals_follow() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform app.follow_messages(array(select p.id from public.message_proposal p
    where p.channel_id = new.channel_id and p.messages @> array[new.id] and (p.state = 'waiting' or p.waited_as is not null)), true);
  return null;
end $$;
create trigger message_proposals_follow after update of words, edited_at, removed_at on message
  for each row when ((new.words, new.edited_at, new.removed_at) is distinct from (old.words, old.edited_at, old.removed_at)) execute function app.message_proposals_follow();

-- A link a manager takes off a record that is still there takes the words the record was made from with it. A
-- task deleted from the plan keeps both for the day its deletion can be undone, then they go with it.
create function app.message_link_gone() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if exists (select 1 from public.project pr where pr.id = old.project_id)
     and (old.to_type <> 'plan_task' or app.link_end_exists(old.to_type, old.to_id, null, old.project_id)) then
    perform app.empty_proposals(array(select p.id from public.message_proposal p
      where p.project_id = old.project_id and p.state = 'recorded' and p.record_id = old.to_id and p.messages @> array[old.from_id]));
  end if;
  return null;
end $$;
create trigger record_link_message_gone after delete on record_link for each row when (old.from_type = 'message') execute function app.message_link_gone();

create function app.trashed_links_gone() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform app.empty_proposals(array(
    select p.id from jsonb_array_elements(old.saved->'record_link') l join public.message_proposal p on p.project_id = old.project_id
      and p.state = 'recorded' and p.record_id = (l->>'to_id')::uuid and p.messages @> array[(l->>'from_id')::uuid]
    join public.project pr on pr.id = p.project_id and pr.archived_at is null
    where l->>'from_type' = 'message' and not exists (select 1 from public.record_link k where k.id = (l->>'id')::uuid)));
  return null;
end $$;
create trigger plan_trash_links_gone after delete on plan_trash for each row when (old.saved ? 'record_link') execute function app.trashed_links_gone();

-- Live updates: the project's own side is told that what waits, or what was recorded, changed. Which, whose and
-- how many are for each reader to ask under their own rules.
create function app.notify_proposal() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec public.message_proposal := case tg_op when 'DELETE' then old else new end;
begin
  perform pg_notify('almodeer_talk', json_build_object('org', rec.org_id, 'project', rec.project_id, 'channel', rec.channel_id, 'proposal', true)::text);
  return null;
end $$;
create trigger message_proposal_talk after insert or update or delete on message_proposal for each row execute function app.notify_proposal();

-- ---------------------------------------------------------------------------------------------
-- Deputy's switch, turned on again: it reads what is written from then on, and never what was written while the
-- top of the channel said that it was not read.

alter table conversation_channel add column deputy_reads_after integer not null default 0 check (deputy_reads_after >= 0);
create function app.deputy_reads_from_here() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.deputy_reads_after := old.last_number;
  return new;
end $$;
create trigger conversation_channel_deputy_from before update of deputy_reads on conversation_channel
  for each row when (new.deputy_reads and not old.deputy_reads) execute function app.deputy_reads_from_here();
grant select (deputy_reads_after) on conversation_channel to almodeer_app;

-- The messages of a channel that Deputy is to read again, each with those to read beside it, for its job alone: once the
-- last change to any of them is as old as the wait, as what is new waits.
create function app.messages_to_read_again(p_channel uuid, p_wait_minutes integer) returns table (id uuid, beside uuid[])
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.id, m.deputy_reads_again
  from public.conversation_channel c join public.message m on m.channel_id = c.id
  where c.id = p_channel and c.org_id = app.org_id() and app.reads_channel(p_channel) and app.manages_project(c.project_id) and c.deputy_reads
    and m.deputy_reads_again is not null and m.number > c.deputy_reads_after and m.removed_at is null and m.words is not null
    and not exists (select 1 from public.message x where (x.id = m.id or x.id = any (m.deputy_reads_again)) and coalesce(x.removed_at, x.edited_at) > now() - make_interval(mins => p_wait_minutes))
  order by m.number
$$;

-- ---------------------------------------------------------------------------------------------
-- Deputy's runs (section 12.1): one for the same messages, whoever of the managers opened the page.

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'answer_question', 'read_archive_text', 'make_thumbnail', 'export_archive', 'rehearse_failures', 'suggest_habit',
  'draft_handover_letter', 'export_closure_pack', 'message_thumbnail', 'propose_from_conversation'));
insert into job_subject_table (kind, table_name) values ('propose_from_conversation', 'conversation_channel');
create unique index job_propose_from_conversation_key_idx on job (subject_id, (payload->>'key')) where kind = 'propose_from_conversation' and status <> 'failed';

-- A channel's runs, the latest first, for either manager whoever's opening asked for them: their state, the
-- numbers of their first and last message and a fingerprint; never a word. Not who asked, when, or in which
-- language, any of which says when the other manager was last there (section 10).
create function app.conversation_runs(p_channel uuid) returns table (status job_status, payload jsonb)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select j.status, j.payload - 'language' - 'again' - 'beside'
  from public.conversation_channel c join public.job j on j.kind = 'propose_from_conversation' and j.subject_id = c.id and j.org_id = c.org_id
  where c.id = p_channel and app.reads_channel(p_channel) and app.manages_project(c.project_id)
  order by j.created_at desc, j.id desc
  limit 50
$$;

-- Nobody asks for this one: it runs when a manager opens the conversation or Today. So its row in What Deputy did
-- names nobody and holds the project's day in place of the time, in its id too: "when someone was last there" is not
-- held (section 10). app.log_conversation_run alone writes it.
alter table assistant_action alter column requested_by drop not null;
alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers',
  'custom_report_query', 'suggest_approach', 'answer_question', 'rehearse_failures', 'suggest_habit', 'draft_handover_letter', 'propose_from_conversation'));
alter table assistant_action drop constraint assistant_action_subject_type_check;
alter table assistant_action add constraint assistant_action_subject_type_check check (subject_type in ('extraction_run', 'plan_run',
  'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing', 'organisation', 'conversation_channel'));
alter table assistant_action drop constraint assistant_action_5a;
alter table assistant_action add constraint assistant_action_3ga check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
    'rehearse_failures', 'suggest_habit', 'draft_handover_letter', 'propose_from_conversation')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing', 'organisation', 'conversation_channel')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task not in ('draft_registers', 'custom_report_query', 'suggest_approach', 'rehearse_failures', 'suggest_habit')
       or (subject_type = 'project' and subject_id = project_id))
  and (task not in ('draft_report', 'draft_handover_letter') or subject_type = 'outgoing')
  and (task <> 'answer_question'
       or (subject_type = 'project' and subject_id = project_id)
       or (subject_type = 'organisation' and subject_id = org_id and project_id is null))
  and ((project_id is null) = (subject_type = 'organisation'))
  and ((task = 'propose_from_conversation') = (subject_type = 'conversation_channel'))
  and ((task = 'propose_from_conversation') = (requested_by is null))
  and (subject_type not in ('decision', 'project', 'outgoing', 'organisation')
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
                   'rehearse_failures', 'suggest_habit', 'draft_handover_letter'))
  and (proposal is null
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach', 'answer_question',
                   'rehearse_failures', 'suggest_habit', 'draft_handover_letter', 'propose_from_conversation')));

-- Restrictive: that Deputy read a channel is for those who read the channel. A guest made a co-manager reads the
-- project's other rows of What Deputy did, and not these; and nobody writes one by hand.
create policy assistant_action_channel_readers on assistant_action as restrictive for all
  using (task <> 'propose_from_conversation' or app.reads_channel(subject_id))
  with check (task <> 'propose_from_conversation');

-- Writes what one run did, as the person it ran as: once for a run, however often it was tried. `r`: status, error,
-- model, promptVersion, inputKey, kept, dropped, usage and proposal, as every other job's row has them.
create function app.log_conversation_run(p_job uuid, r jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c public.conversation_channel;
  v_day timestamptz;
begin
  select ch.* into c from public.job j join public.conversation_channel ch on ch.id = j.subject_id and ch.org_id = j.org_id
  where j.id = p_job and j.kind = 'propose_from_conversation' and j.org_id = app.org_id() and j.requested_by = app.user_id();
  if c.id is null or not app.reads_channel(c.id) or not app.manages_project(c.project_id) then raise exception 'job not found' using errcode = 'P0002'; end if;
  select date_trunc('day', now(), p.time_zone) into v_day from public.project p where p.id = c.project_id;
  insert into public.assistant_action (id, org_id, project_id, job_id, task, subject_type, subject_id, requested_by, model, prompt_version, input_key, status, error, kept, dropped,
    input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, proposal, created_at)
  values (
    -- A time-ordered id, as every row's here is, of the start of the day.
    encode(set_bit(set_bit(overlay(uuid_send(gen_random_uuid()) placing substring(int8send((extract(epoch from v_day) * 1000)::bigint) from 3) from 1 for 6), 52, 1), 53, 1), 'hex')::uuid,
    c.org_id, c.project_id, p_job, 'propose_from_conversation', 'conversation_channel', c.id, null, left(r->>'model', 100), left(r->>'promptVersion', 100), r->>'inputKey',
    r->>'status', r->>'error', (r->>'kept')::integer, (r->>'dropped')::integer, coalesce((r->'usage'->>'inputTokens')::integer, 0), coalesce((r->'usage'->>'outputTokens')::integer, 0),
    coalesce((r->'usage'->>'cacheReadTokens')::integer, 0), coalesce((r->'usage'->>'cacheWriteTokens')::integer, 0), nullif(r->'proposal', 'null'::jsonb), v_day)
  on conflict (job_id) do nothing;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Row-level security and privileges.

alter table message_proposal enable row level security;
create policy message_proposal_select on message_proposal for select using (
  org_id = app.org_id() and state <> 'dismissed' and channel_id in (select app.my_channel_ids()) and app.reads_team_channel(project_id)
  and (app.manages_project(project_id) or proposed_by = app.user_id()
       or (state = 'waiting' and origin = 'deputy' and kind = 'commitment' and app.is_me(speaker_person_id))));
grant select on message_proposal to almodeer_app;

revoke execute on function app.sentences(text), app.message_records(uuid, integer, integer), app.named_words(text, jsonb), app.sentence_keys(jsonb), app.message_key(uuid), app.message_speaker(public.message),
  app.message_quote(public.message, text, integer),
  app.same_thing(text, text), app.says_it(public.message_proposal), app.words_mark(uuid[]), app.card_on(uuid, text), app.mark_stands(text, uuid, uuid), app.words_of(text),
  app.read_again(uuid, uuid[], uuid[]), app.messages_to_read_again(uuid, integer), app.follow_messages(uuid[], boolean),
  app.empty_proposals(uuid[]), app.proposal_to_change(uuid), app.my_words_proposal(uuid), app.message_proposals_follow(), app.message_link_gone(),
  app.trashed_links_gone(), app.notify_proposal(), app.deputy_reads_from_here(), app.propose_record(uuid, uuid, text, jsonb, uuid, boolean, text), app.save_proposals(uuid, jsonb, jsonb, uuid[]), app.say_right(uuid),
  app.not_a_commitment(uuid), app.dismiss_proposal(uuid), app.settle_proposal(uuid, uuid, uuid, text, uuid, boolean, uuid, boolean, text), app.undo_record(uuid, uuid, integer),
  app.drop_quotes(uuid), app.conversation_runs(uuid), app.log_conversation_run(uuid, jsonb) from public;
grant execute on function app.propose_record(uuid, uuid, text, jsonb, uuid, boolean, text), app.save_proposals(uuid, jsonb, jsonb, uuid[]), app.messages_to_read_again(uuid, integer), app.say_right(uuid), app.not_a_commitment(uuid),
  app.dismiss_proposal(uuid), app.settle_proposal(uuid, uuid, uuid, text, uuid, boolean, uuid, boolean, text), app.undo_record(uuid, uuid, integer), app.drop_quotes(uuid),
  app.conversation_runs(uuid), app.log_conversation_run(uuid, jsonb), app.same_thing(text, text), app.says_it(public.message_proposal), app.words_mark(uuid[]), app.card_on(uuid, text),
  app.message_records(uuid, integer, integer), app.named_words(text, jsonb) to almodeer_app;

select app.install_archive_guards();
