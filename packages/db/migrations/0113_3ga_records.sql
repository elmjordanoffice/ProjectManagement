-- Step 3g-a, track B: what is said in the project's conversation becomes a record (docs/conversation.md
-- sections 6, 8, 12 and 13; docs/architecture.md section 3.19).
--
-- message_proposal holds every record a message was turned into, and what waits for a manager's decision: what
-- a team member proposed, and what Deputy read. It keeps the words it rests on as they stood, and what the
-- sheet would save. It never makes a record: the record is the plan's own, the decision log's, a register's or
-- the change log's, made by its own code in the same transaction as app.settle_proposal, which writes the link
-- from the message and keeps the words. What waits follows its messages: it holds no word their writers have
-- taken out of them or removed (app.follow_messages).
--
-- Who reads one (section 9): the project's managers; the person who proposed it; and, while it waits, the person
-- in whose own words Deputy read a commitment. Always someone who reads the team channel, so never a guest,
-- the sponsor, a client's or a vendor's person, an observer or the organisation's leaders. Every write is a
-- function that decides who may. Set aside, a proposal keeps a key of its words and nothing else, so that the
-- same words are not proposed again, and nobody reads even that.

create table message_proposal (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  channel_id uuid not null,
  kind text not null check (kind in ('commitment', 'task', 'decision', 'risk', 'issue', 'lesson', 'request')),
  state text not null check (state in ('waiting', 'recorded', 'dismissed')),
  -- A digest of the messages it rests on and of the words Deputy quoted (app.proposal_key).
  words_key char(64) not null check (words_key ~ '^[0-9a-f]{64}$'),
  origin text check (origin in ('deputy', 'person')),
  -- The person who proposed it, or the manager who recorded it at once. None for Deputy's.
  proposed_by uuid references app_user(id),
  proposed_on date,
  -- The messages it rests on, of its own channel and in the channel's order, and the words it was made from: each
  -- its message, the words as they stood, who said them and the day; `reason` on the words a decision's reason was
  -- taken from, and `drawn` on those of other messages that Deputy's wording holds, with which of them its title
  -- holds (`took`); `quoted`, the part Deputy quoted, once the message was changed and the words
  -- are all of it. Two that say it, one reason, and the words drawn from each of the six.
  messages uuid[] not null default '{}' check (cardinality(messages) <= 6),
  quotes jsonb not null default '[]' check (jsonb_typeof(quotes) = 'array' and jsonb_array_length(quotes) <= 9),
  -- What the sheet would save, by packages/domain RECORD_FIELDS; kept once recorded only while it can wait again.
  fields jsonb check (jsonb_typeof(fields) = 'object' and length(fields::text) <= 8192),
  why text check (length(why) between 1 and 400),
  -- Where Deputy's own title gave way to the words of its quote: a digest of each word that title had, to see that the
  -- same promise read again says the same. Of its quote's words and of those no message holds, and of nobody else's.
  title_key text[] check (cardinality(title_key) <= 40 and array_to_string(title_key, ' ') ~ '^(#?[0-9a-f]{64}( |$))*$'),
  -- Whose commitment Deputy read, and whether they have said that is right.
  speaker_person_id uuid,
  speaker_agreed boolean not null default false,
  -- The record it became; whether that record was made from it, and not one the project already held; and the
  -- kind it waited as before, so that taking the record back makes the same card wait again.
  record_type text check (record_type in ('plan_task', 'decision', 'register_entry', 'change_request')),
  record_id uuid,
  record_made boolean not null default false,
  waited_as text check (waited_as in ('commitment', 'task', 'decision', 'risk', 'issue', 'lesson', 'request')),
  -- What waits on a message its writer has changed since: it holds the message's words of now.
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
  check (not changed or state = 'waiting'),
  check (title_key is null or origin is not distinct from 'deputy'),
  check (state = 'dismissed' or (origin is not null and proposed_on is not null and cardinality(messages) > 0)),
  check (state <> 'waiting' or fields is not null),
  check (origin is distinct from 'deputy' or (kind in ('commitment', 'decision') or state = 'recorded')),
  -- Set aside, it holds nothing but its place in the project, its kind and the key.
  constraint message_proposal_emptied check (state <> 'dismissed' or (origin is null and proposed_by is null and proposed_on is null and messages = '{}'
    and quotes = '[]' and fields is null and why is null and title_key is null and speaker_person_id is null and not speaker_agreed and press_id is null))
);
-- What Deputy read once, or what was set aside, is not proposed again for the same words. One recorded leaves the
-- index, since it can be recorded as another kind than it waited as; app.save_proposals asks about those itself.
create unique index message_proposal_key_idx on message_proposal(channel_id, kind, words_key) where origin is distinct from 'person' and state <> 'recorded';
-- One card at a time for a message and a kind that people proposed.
create unique index message_proposal_person_idx on message_proposal(channel_id, kind, words_key) where origin = 'person' and state = 'waiting';
create unique index message_proposal_press_idx on message_proposal(channel_id, press_id) where press_id is not null;
create index message_proposal_project_idx on message_proposal(project_id, state);
create index message_proposal_messages_idx on message_proposal using gin (messages);
create index message_proposal_record_idx on message_proposal(record_id) where record_id is not null;

-- Set on a message Deputy is to read again: its words said something a card of Deputy's held, and an edit or a removal
-- took the card away. It names the card's other messages, to be read beside it. Not for the app role, which has the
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

-- The key of a proposal: the messages it rests on and, for Deputy's, the words it quoted, folded, whatever mark each ends
-- with. The same words said again another day are another message, and another key.
create function app.proposal_key(p_messages uuid[], p_words text[]) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select encode(sha256(convert_to(
    (select string_agg(x::text, ',' order by x) from unnest(p_messages) x)
    || coalesce(E'\n' || (select string_agg(btrim(regexp_replace(regexp_replace(app.fold(w), '[\s.!?؟,،;؛:]+$', ''), '\s+', ' ', 'g')), E'\n' order by o) from unnest(p_words) with ordinality as t(w, o)), ''),
    'UTF8')), 'hex')
$$;

-- The person whose words a message holds: the one it quotes, else the one who wrote it (section 5.6).
create function app.message_speaker(m public.message) returns uuid
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(m.said_by_person_id, m.author_person_id)
$$;

create function app.message_quote(m public.message, p_words text) returns jsonb
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object('messageId', m.id, 'words', p_words, 'personId', app.message_speaker(m), 'on', coalesce(m.said_on, m.on_day))
$$;

-- Whether two kinds are one thing said twice (section 6.1): a commitment is a task with a date, and an issue is a
-- risk that has happened.
create function app.same_thing(a text, b text) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select a = b or (a in ('commitment', 'task') and b in ('commitment', 'task')) or (a in ('risk', 'issue') and b in ('risk', 'issue'))
$$;

-- Whether a quote is of the words that say the thing itself, and not of those that give the reason or lent a word.
create function app.states_it(q jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select not (q ? 'reason' or q ? 'drawn')
$$;

-- The messages whose words say the thing itself: all a proposal rests on, but for one that only gives the reason or
-- only lent its card a word.
create function app.says_it(p public.message_proposal) returns uuid[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select x from unnest(p.messages) x
    where not exists (select 1 from jsonb_array_elements(p.quotes) q where q->>'messageId' = x::text and not app.states_it(q))
       or exists (select 1 from jsonb_array_elements(p.quotes) q where q->>'messageId' = x::text and app.states_it(q)))
$$;

-- What a sheet or a card was filled from: a digest of its messages as they stand. Recording, linking and proposing
-- send it back, so that a record is never made from words that were changed meanwhile and then kept with the new ones.
-- It runs as the caller, who gets one only for messages they read.
create function app.words_mark(p_messages uuid[]) returns text
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select encode(sha256(convert_to(coalesce(string_agg(m.id || ' ' || coalesce(extract(epoch from m.edited_at)::text, '-') || ' ' || coalesce(m.words, ''), E'\n' order by m.number), ''), 'UTF8')), 'hex')
  from public.message m where m.id = any (p_messages)
$$;

-- The messages a record came from, and is linked to: all its card rests on, but for one that only lent the card a word.
create function app.came_from(p public.message_proposal) returns uuid[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select x from unnest(p.messages) x
    where not exists (select 1 from jsonb_array_elements(p.quotes) q where q->>'messageId' = x::text and q ? 'drawn')
       or exists (select 1 from jsonb_array_elements(p.quotes) q where q->>'messageId' = x::text and not q ? 'drawn'))
$$;

-- The card that waits on a message for a thing of this kind, of those the caller reads: the one a person put
-- forward, else the one whose words come first in the message. The sheet of the message opens with what it holds and
-- names it when it saves; another card, on other words of the same message, goes on waiting.
create function app.card_on(p_message uuid, p_kind text) returns uuid
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select x.id from public.message_proposal x join public.message m on m.id = p_message and m.channel_id = x.channel_id
  where x.state = 'waiting' and x.messages @> array[p_message] and app.same_thing(x.kind, p_kind) and app.says_it(x) @> array[p_message]
  order by x.origin = 'person' desc,
    (select min(strpos(m.words, coalesce(q->>'quoted', q->>'words'))) from jsonb_array_elements(x.quotes) q where q->>'messageId' = p_message::text and app.states_it(q)), x.id
  limit 1
$$;

-- Whether a mark is of a message as it stands: alone, or with the others that the card waiting on it rests on.
create function app.mark_stands(p_mark text, p_message uuid, p_card uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(p_mark = app.words_mark(array[p_message]) or p_mark = (select app.words_mark(x.messages) from public.message_proposal x where x.id = p_card), false)
$$;

-- The words of a text in their order, each folded: whether it is written with a capital, and the words before and after it.
-- What stands between spaces, marks and signs is a word.
create function app.words_in_order(t text) returns table (word text, capital boolean, word_before text, word_after text)
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select x.w, x.c, lag(x.w) over (order by x.n), lead(x.w) over (order by x.n)
  from (select app.fold(w) as w, left(w, 1) <> lower(left(w, 1)) as c, n
        from regexp_split_to_table(normalize(coalesce(t, ''), NFKC), '[[:space:]\u0001-/:-@\[-`{-©«-±´¶-¸»¿×÷،؛؟٪-٭۔\u2000-\u206F\u2190-\u22FF\u25A0-\u25FF\u3000-\u303F\uFFFC]+') with ordinality as s(w, n)) x
  where x.w <> ''
$$;

-- The words of a text, to see which of them an edit took out.
create function app.words_of(t text) returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array(select distinct o.word from app.words_in_order(t) o)
$$;

-- Whether a text holds each of some words, given as Deputy's wording was taken from them (`took`): one with a capital with
-- its capital, since "Will" and "Said" are people, and "will" and "said" are not.
create function app.holds_words(t text, p_words jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select bool_and(exists (select 1 from app.words_in_order(t) o where o.word = w.word and (o.capital or not w.capital)))
                   from jsonb_array_elements_text(p_words) x, app.words_in_order(x) w), true)
$$;

-- Whether a text still holds each of those words where it was before an edit: as often, and each time with the word before it
-- or after it that it had. The same letters elsewhere can be another word: «حسن» is a person, and is "good".
create function app.keeps_words(p_was text, t text, p_words jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  with looked as (select w.word, bool_or(w.capital) as capital from jsonb_array_elements_text(p_words) x, app.words_in_order(x) w group by w.word),
    was as (select o.* from app.words_in_order(p_was) o join looked l on l.word = o.word and (o.capital or not l.capital)),
    stands as (select o.* from app.words_in_order(t) o join looked l on l.word = o.word and (o.capital or not l.capital))
  select app.holds_words(t, p_words)
    and not exists (select 1 from was a where not exists (select 1 from stands b where b.word = a.word
      and (b.word_before = a.word_before or b.word_after = a.word_after or (a.word_before is null and a.word_after is null))))
    and not exists (select 1 from was a group by a.word having count(*) > (select count(*) from stands b where b.word = a.word))
$$;

-- What a record keeps of a message that its card was made from (section 6.4): the sentences that hold what Deputy quoted of
-- it, and one for each word its wording took from there. Those that stood apart are told as apart.
create function app.sentences_holding(t text, p_quoted text, p_took jsonb) returns text
language plpgsql immutable set search_path = pg_catalog, public, pg_temp as $$
declare
  -- Where a sentence ends: the spaces after its mark, or a new line.
  v_break constant text := '(?<=[.!?؟…])\s+|\s*\n\s*';
  v_quoted constant integer := coalesce(strpos(t, p_quoted), 0);
  v_took text[] := array(select jsonb_array_elements_text(p_took));
  v_sentence text;
  v_at integer := 1;
  v_end integer;
  v_next integer;
  -- What is kept: the parts so far, and the one that goes on, up to where the next sentence would begin.
  v_parts text[] := '{}';
  v_from integer;
  v_to integer;
  v_goes_on integer;
begin
  while v_at <= length(t) loop
    v_end := coalesce(nullif(regexp_instr(t, v_break, v_at), 0), length(t) + 1);
    v_next := coalesce(nullif(regexp_instr(t, v_break, v_at, 1, 1), 0), v_end);
    v_sentence := substr(t, v_at, v_end - v_at);
    if (v_quoted > 0 and v_at < v_quoted + length(p_quoted) and v_end > v_quoted) or exists (select 1 from unnest(v_took) w where app.holds_words(v_sentence, jsonb_build_array(w))) then
      if v_goes_on is distinct from v_at then
        if v_from is not null then v_parts := v_parts || substr(t, v_from, v_to - v_from); end if;
        v_from := v_at;
      end if;
      v_to := v_end;
      v_goes_on := v_next;
      v_took := array(select w from unnest(v_took) w where not app.holds_words(v_sentence, jsonb_build_array(w)));
    end if;
    v_at := v_next;
  end loop;
  if v_from is null then return coalesce(p_quoted, t); end if;
  return array_to_string(v_parts || substr(t, v_from, v_to - v_from), ' … ');
end $$;

-- Whether a text says some words, spaces, accents and capitals aside.
create function app.says_words(t text, p_words text) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(strpos(regexp_replace(app.fold(t), '\s+', ' ', 'g'), btrim(regexp_replace(app.fold(p_words), '\s+', ' ', 'g'))) > 0, false)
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
-- removed (`p_edited`, whose words were `p_was`), and when a record is taken back and its card would wait again.
--
-- A card of Deputy's stands while the words that say the thing, and those of a decision's reason, are still in their
-- messages, and each word its title took from another is still in that one, where it was. It then holds the words of now of
-- each message that was changed, and says that they changed; the words that named its day go, and the day with them, once no
-- message says them, and what they say by now is for its readers to read again (apps/server conversationRecords). Why
-- Deputy suggested it goes with any edit of a message that lent it a word, since it may say in words of its own what was
-- taken out. Nobody's "that's right" outlives the words it was said of.
--
-- A person's stands while its message does and it holds no word that was in the message and is there no longer, nor one
-- with a capital that is there without; it then takes the message's words of now, and says that they changed.
--
-- One that no longer stands goes, key and all, and what Deputy read is read again (app.read_again). A record made from one
-- stays, with the words its managers keep (section 6.4), and what its card would have waited with again goes.
create function app.follow_messages(p_ids uuid[], p_edited uuid, p_was text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
  m public.message;
  v_stands boolean;
  v_why boolean;
  v_dated boolean;
  v_restated boolean;
  v_changed boolean;
  v_quotes jsonb;
begin
  for pr in select * from public.message_proposal x where x.id = any (p_ids) order by x.id for update loop
    if pr.origin = 'deputy' then
      with said as (
        select t.n, t.q, x.words, app.states_it(t.q) as states, x.id is not distinct from p_edited as edited,
          x.words is not null and case when t.q ? 'took' then case when x.id is not distinct from p_edited then app.keeps_words(p_was, x.words, t.q->'took') else app.holds_words(x.words, t.q->'took') end else strpos(x.words, coalesce(t.q->>'quoted', t.q->>'words')) > 0 end as stands,
          -- What a record kept of it may be parts that stood apart (app.sentences_holding).
          case when t.q ? 'drawn' then exists (select 1 from unnest(string_to_array(t.q->>'words', ' … ')) part where strpos(x.words, part) = 0) else t.q ? 'quoted' or x.id is not distinct from p_edited end as changed,
          -- The part that was quoted, by which the card goes on standing and its day is read.
          case when t.q ? 'drawn' then '{}'::jsonb else jsonb_build_object('quoted', coalesce(t.q->>'quoted', t.q->>'words')) end as quoted
        from jsonb_array_elements(pr.quotes) with ordinality as t(q, n) left join public.message x on x.id = (t.q->>'messageId')::uuid)
      select bool_and(s.stands), bool_and(not (s.q ? 'drawn' and s.edited)), bool_or(s.states and app.says_words(s.words, pr.fields->>'dateWords')),
        bool_or(s.states and s.changed), bool_or(s.changed),
        -- Recorded, the words stay as they were read, until the card waits again.
        jsonb_agg(s.q || case when not s.changed then '{}'::jsonb when pr.state = 'waiting' then s.quoted || jsonb_build_object('words', s.words) else s.quoted end order by s.n)
      into v_stands, v_why, v_dated, v_restated, v_changed, v_quotes from said s;
      if v_stands then
        update public.message_proposal set quotes = v_quotes, why = case when v_why then why end, speaker_agreed = speaker_agreed and not v_restated,
          changed = state = 'waiting' and v_changed,
          fields = fields || case when fields->>'dateWords' is not null and not v_dated then '{"due": null, "dateWords": null}'::jsonb else '{}' end
        where id = pr.id;
      end if;
    else
      select * into m from public.message x where x.id = pr.messages[1];
      v_stands := m.removed_at is null and not exists (
        select 1 from unnest(app.words_of(pr.quotes->0->>'words')) w
        where w = any (app.words_of(app.jsonb_strings(pr.fields - 'waits' - 'place'))) and w <> all (app.words_of(m.words)))
        -- A capital where nothing calls for one is a name's.
        and not exists (
          select 1 from jsonb_path_query(pr.fields - 'waits' - 'place', '$.** ? (@.type() == "string")') f, app.words_in_order(f #>> '{}') w
          where w.capital and w.word_before is not null and app.holds_words(pr.quotes->0->>'words', jsonb_build_array(initcap(w.word))) and not app.holds_words(m.words, jsonb_build_array(initcap(w.word))));
      if v_stands and pr.state = 'waiting' then
        v_quotes := case when m.words is null then '[]'::jsonb else jsonb_build_array(app.message_quote(m, m.words)) end;
        update public.message_proposal set quotes = v_quotes, changed = true where id = pr.id and quotes <> v_quotes;
      end if;
    end if;
    if v_stands is true then continue; end if;
    if pr.state = 'recorded' then
      update public.message_proposal set fields = null, why = null, title_key = null, waited_as = null where id = pr.id and waited_as is not null;
    else
      delete from public.message_proposal where id = pr.id;
      if pr.origin = 'deputy' then perform app.read_again(pr.channel_id, app.says_it(pr), pr.messages); end if;
    end if;
  end loop;
end $$;

-- Sets proposals aside: everything of each goes but the key that stops the same words being proposed again. One
-- whose key is already kept goes whole.
create function app.empty_proposals(p_ids uuid[]) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.message_proposal;
begin
  for pr in select * from public.message_proposal x where x.id = any (p_ids) order by x.id for update loop
    if exists (select 1 from public.message_proposal o where o.id <> pr.id and o.channel_id = pr.channel_id and o.kind = coalesce(pr.waited_as, pr.kind)
               and o.words_key = pr.words_key and o.origin is distinct from 'person' and o.state <> 'recorded') then
      delete from public.message_proposal where id = pr.id;
    else
      update public.message_proposal set state = 'dismissed', kind = coalesce(waited_as, kind), origin = null, proposed_by = null, proposed_on = null, messages = '{}', quotes = '[]',
        fields = null, why = null, title_key = null, speaker_person_id = null, speaker_agreed = false, record_type = null, record_id = null, record_made = false, waited_as = null,
        changed = false, press_id = null
      where id = pr.id;
    end if;
  end loop;
end $$;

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
  v_key text := app.proposal_key(array[p_message], null);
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
  -- A person may propose again what was set aside: only Deputy is held to the key.
  delete from public.message_proposal x where x.channel_id = m.channel_id and x.kind = p_kind and x.words_key = v_key and x.state = 'dismissed';
  v_id := app.uuidv7();
  insert into public.message_proposal (id, org_id, project_id, channel_id, kind, state, words_key, origin, proposed_by, proposed_on, messages, quotes, fields, press_id)
  values (v_id, m.org_id, m.project_id, m.channel_id, p_kind, 'waiting', v_key, 'person', app.user_id(), app.project_day(m.project_id), array[m.id],
    case when m.words is null then '[]'::jsonb else jsonb_build_array(app.message_quote(m, m.words)) end, p_fields, p_press);
  return v_id;
end $$;

-- What was made of some messages of a channel, by what each is called, its day and whose it is: by people, waiting or on
-- record, and what a card of Deputy's became, with what that card held (`card`). Deputy's job asks, before it saves, to tell
-- a second promise of a message from the one that is there. Under the channel's lock, so that nobody makes another meanwhile.
create function app.made_of(p_channel uuid, p_messages uuid[])
returns table (id uuid, kind text, origin text, messages uuid[], title text, due date, owners uuid[], card jsonb)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  c public.conversation_channel;
begin
  select * into c from public.conversation_channel x where x.id = p_channel and x.org_id = app.org_id();
  if c.id is null or not app.reads_channel(p_channel) then raise exception 'channel not found' using errcode = 'P0002'; end if;
  if not app.manages_project(c.project_id) then raise exception 'Deputy proposes for the project''s managers' using errcode = '42501'; end if;
  c := app.channel_to_write(c.project_id, p_channel);
  return query
    select x.id, x.kind, x.origin, x.messages, coalesce(t.name, d.question, x.fields->>'title', x.fields->>'question'), case when x.state = 'recorded' then t.deadline else (x.fields->>'due')::date end,
      case when t.id is not null then (select array_agg(a.person_id order by a.person_id) from public.task_assignment a where a.task_id = t.id) else array[(x.fields->>'ownerPersonId')::uuid] end,
      case when x.origin = 'deputy' then x.fields end
    from public.message_proposal x left join public.plan_task t on x.record_type = 'plan_task' and t.id = x.record_id left join public.decision d on x.record_type = 'decision' and d.id = x.record_id
    where x.channel_id = c.id and x.messages && p_messages and x.kind in ('commitment', 'task', 'decision')
      and ((x.state = 'waiting' and x.origin = 'person') or (x.state = 'recorded' and app.link_end_exists(x.record_type, x.record_id, null, x.project_id)));
end $$;

-- What Deputy read, saved by its job as the manager who opened the page (section 12.2). The checks that need the
-- words as they are now are made here, on the messages the channel holds: a message gone or changed since, a
-- quote that is not in its message word for word, a commitment owed by anyone but the person who said a quoted
-- message, and words already proposed, recorded or set aside are left out. The words a decision's reason was taken
-- from (`reason`) are held to the same, and so are the words of other messages that Deputy's wording holds (`drawn`):
-- their messages are ones the card rests on. So is what people made of one of its messages meanwhile, but for what the
-- job found to be about something else that the message says (`beside`, of app.made_of).
--
-- `p_sent`: the mark of each message as it was sent (app.words_mark). What Deputy answered of one changed since is not
-- kept, whatever it still says. Every message changed since is read again, with those that answer it, though Deputy had
-- nothing to say of it: it may hold a promise by now. `p_again`: those that were read again this time.
--
-- `apart`, of a proposal: where another of the same answer rests on the same words, what this one is called by that the
-- other is not, in digests. "Can you send the minutes and book the hall?" and "Yes, both" are two promises, with a key each.
--
-- Returns the kinds saved, one a row. Its ids are random and not of their time, which would say when a manager opened the
-- page (section 10).
create function app.save_proposals(p_channel uuid, p_proposals jsonb, p_sent jsonb default '{}', p_again uuid[] default '{}') returns table (id uuid, kind text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  c public.conversation_channel;
  p jsonb;
  v_reason jsonb;
  v_given jsonb;
  v_found bigint;
  v_messages uuid[];
  v_says uuid[];
  v_words text[];
  v_quotes jsonb;
  v_speakers uuid[];
  v_owner uuid;
  v_key text;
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
    if p->>'kind' not in ('commitment', 'decision') or jsonb_array_length(p->'quotes') not between 1 and 2 then
      raise exception 'Deputy proposes commitments and decisions, from one message or two' using errcode = '23514';
    end if;
    -- A reason and the words it was taken from come together, and are the same words, but where a record stands among them by its name.
    v_reason := nullif(p->'reason', 'null'::jsonb);
    if (v_reason is null) <> (p->'fields'->>'reason' is null)
       or (strpos(v_reason->>'words', chr(65532)) = 0 and btrim(v_reason->>'words', E' \n\t') <> btrim(p->'fields'->>'reason', E' \n\t')) then
      raise exception 'a reason is the words of a message' using errcode = '23514';
    end if;
    v_given := (p->'quotes') || case when v_reason is null then '[]'::jsonb else jsonb_build_array(v_reason || '{"reason": true}') end
      || coalesce((select jsonb_agg(d || '{"drawn": true}') from jsonb_array_elements(p->'drawn') d), '[]');
    if exists (select 1 from jsonb_array_elements(v_given) q where p_sent->>(q->>'messageId') <> app.words_mark(array[(q->>'messageId')::uuid])) then
      perform app.read_again(c.id, array(select (q->>'messageId')::uuid from jsonb_array_elements(p->'quotes') q), array(select (q->>'messageId')::uuid from jsonb_array_elements(v_given) q));
      continue;
    end if;
    with said as (
      select m.id, m.number, app.message_speaker(m) as speaker, q->>'words' as words, app.states_it(q) as states,
        strpos(m.words, q->>'words') as place, app.message_quote(m, q->>'words') || case when q ? 'reason' then '{"reason": true}'::jsonb when not q ? 'drawn' then '{}'
          -- The words it took, where they are found in the message as they will be looked for; else it stands by all it quotes of it.
          when jsonb_array_length(q->'took') > 0 and app.holds_words(m.words, q->'took') then jsonb_build_object('drawn', true, 'took', q->'took') else '{"drawn": true}' end as quote
      from jsonb_array_elements(v_given) q join public.message m on m.id = (q->>'messageId')::uuid and m.channel_id = c.id
      where m.removed_at is null and length(q->>'words') > 0 and strpos(m.words, q->>'words') > 0)
    select count(*), array_agg(distinct s.id) filter (where s.states), array_agg(s.words order by s.number, s.place) filter (where s.states),
           array_agg(s.speaker) filter (where s.states), jsonb_agg(s.quote order by s.states desc, s.quote ? 'drawn', s.number, s.place),
           array(select o.id from said o group by o.id, o.number order by o.number)
      into v_found, v_says, v_words, v_speakers, v_quotes, v_messages from said s;
    continue when v_found <> jsonb_array_length(v_given);
    v_owner := case when p->>'kind' = 'commitment' then (p->'fields'->>'ownerPersonId')::uuid end;
    continue when p->>'kind' = 'commitment' and (v_owner is null or not v_owner = any (v_speakers));
    v_key := app.proposal_key(v_says, v_words || array(select jsonb_array_elements_text(p->'apart')));
    -- The same words settled before; or a card, or a record, that people already made of one of these messages; or their setting one aside.
    continue when exists (select 1 from public.message_proposal x where x.channel_id = c.id and x.words_key = v_key and (x.kind = p->>'kind' or x.state = 'recorded'))
      or exists (select 1 from public.message_proposal x where x.channel_id = c.id and x.origin = 'person' and x.messages && v_says and app.same_thing(x.kind, p->>'kind')
                    and not coalesce(p->'beside' ? x.id::text, false) and (x.state = 'waiting' or app.link_end_exists(x.record_type, x.record_id, null, x.project_id)))
      or exists (select 1 from public.message_proposal x where x.channel_id = c.id and x.state = 'dismissed' and app.same_thing(x.kind, p->>'kind')
                 and x.words_key in (select app.proposal_key(array[one], null) from unnest(v_says) one));
    v_id := gen_random_uuid();
    insert into public.message_proposal (id, org_id, project_id, channel_id, kind, state, words_key, origin, proposed_on, messages, quotes, fields, why, title_key, speaker_person_id)
    values (v_id, c.org_id, c.project_id, c.id, p->>'kind', 'waiting', v_key, 'deputy', app.project_day(c.project_id), v_messages, v_quotes, p->'fields', p->>'why',
      case when jsonb_typeof(p->'titleKey') = 'array' then array(select jsonb_array_elements_text(p->'titleKey')) end, v_owner);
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
-- alone. Writes the link both pages read, from each message it came from and none that only lent its card a word
-- (app.came_from), and keeps the words as they stood: of what a card of Deputy's was made from, the sentences that hold what
-- it quoted or took and no more (app.sentences_holding). The audit trail names the link by its ids (app.audit_registers).
-- Returns the proposal that keeps them.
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
  -- A card of Deputy's rests on its own words, and a message can hold two promises; the message itself, or a card a person put forward, stands for all of it.
  if p_made and not coalesce(p_again, false) and exists (
    select 1 from public.message_proposal o
    where o.channel_id = coalesce(pr.channel_id, m.channel_id) and o.state = 'recorded' and app.same_thing(o.kind, p_kind)
      and case when pr.origin = 'deputy' then o.words_key = pr.words_key else app.says_it(o) && coalesce(pr.messages, array[m.id]) end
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
  select app.uuidv7(), app.org_id(), p_project, 'message', x, v_table, p_record, 'became', app.user_id() from unnest(case when pr.id is null then v_messages else app.came_from(pr) end) x
  on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then raise exception 'alreadyLinked' using errcode = '22023'; end if;
  if pr.id is not null then
    update public.message_proposal set state = 'recorded', kind = p_kind, record_type = v_table, record_id = p_record, record_made = p_made, waited_as = pr.kind,
      changed = false, press_id = p_press,
      quotes = case when pr.origin = 'deputy' then (select jsonb_agg(case when q ? 'quoted' or q ? 'took' then q || jsonb_build_object('words', app.sentences_holding(q->>'words', q->>'quoted', q->'took')) else q end order by n)
                                                    from jsonb_array_elements(pr.quotes) with ordinality as t(q, n)) else quotes end
    where id = pr.id;
    perform app.empty_proposals(array(select x.id from public.message_proposal x
      where x.id <> pr.id and x.channel_id = pr.channel_id and x.state = 'waiting' and x.words_key = pr.words_key and app.same_thing(x.kind, p_kind)));
    return pr.id;
  end if;
  insert into public.message_proposal (id, org_id, project_id, channel_id, kind, state, words_key, origin, proposed_by, proposed_on, messages, quotes, record_type, record_id, record_made, press_id)
  values (app.uuidv7(), m.org_id, p_project, m.channel_id, p_kind, 'recorded', app.proposal_key(v_messages, null), 'person', app.user_id(), app.project_day(p_project),
    v_messages, case when m.words is null then '[]'::jsonb else jsonb_build_array(app.message_quote(m, m.words)) end, v_table, p_record, p_made, p_press)
  returning * into pr;
  return pr.id;
end $$;

-- "Undo", for a commitment or a task, or for a link to a record the project held: its links go, but for one that
-- another card on the same record rests on; a card that was waiting waits again while its messages still say what it
-- says, and one that never waited is gone. Says whether the task was made from the message, for the caller to delete
-- in the same transaction by the plan's own way (app.delete_tasks); one that another message was linked to since is not.
create function app.undo_record(p_project uuid, p_proposal uuid) returns table (record_id uuid, made boolean)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  pr public.message_proposal;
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
                                              and o.words_key = pr.words_key and (o.state = 'waiting' or (o.state = 'dismissed' and pr.origin = 'deputy'))) then
    update public.message_proposal set state = 'waiting', kind = waited_as, record_type = null, record_id = null, record_made = false, waited_as = null, press_id = null where id = pr.id;
    perform app.follow_messages(array[pr.id], null, null);
  else
    delete from public.message_proposal where id = pr.id;
    -- Its words were changed while it was recorded, so there is no card to wait again: they are read again in its place.
    if pr.origin = 'deputy' and pr.waited_as is null and pr.quotes <> '[]' then perform app.read_again(pr.channel_id, app.says_it(pr), pr.messages); end if;
  end if;
  delete from public.record_link l
  where l.project_id = p_project and l.from_type = 'message' and l.from_id = any (pr.messages) and l.to_type = pr.record_type and l.to_id = pr.record_id
    and not exists (select 1 from public.message_proposal o where o.id <> pr.id and o.state = 'recorded' and o.record_id = pr.record_id and app.came_from(o) @> array[l.from_id]);
  return query select pr.record_id, pr.record_made;
end $$;

-- Takes the words a record was made from off it, for a manager: the record and its link stay (section 6.4). What its
-- card held goes with them, drawn from the same words, so taking the record back brings none of it back.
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
  update public.message_proposal set quotes = '[]', messages = app.came_from(pr), fields = null, why = null, title_key = null, waited_as = null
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
    where p.channel_id = new.channel_id and p.messages @> array[new.id] and (p.state = 'waiting' or p.waited_as is not null)), new.id, old.words);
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
      where p.project_id = old.project_id and p.state = 'recorded' and p.record_id = old.to_id and app.came_from(p) @> array[old.from_id]));
  end if;
  return null;
end $$;
create trigger record_link_message_gone after delete on record_link for each row when (old.from_type = 'message') execute function app.message_link_gone();

create function app.trashed_links_gone() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform app.empty_proposals(array(
    select p.id from jsonb_array_elements(old.saved->'record_link') l join public.message_proposal p on p.project_id = old.project_id
      and p.state = 'recorded' and p.record_id = (l->>'to_id')::uuid and app.came_from(p) @> array[(l->>'from_id')::uuid]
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

revoke execute on function app.proposal_key(uuid[], text[]), app.message_speaker(public.message), app.message_quote(public.message, text),
  app.same_thing(text, text), app.states_it(jsonb), app.says_it(public.message_proposal), app.came_from(public.message_proposal), app.words_mark(uuid[]), app.card_on(uuid, text), app.mark_stands(text, uuid, uuid), app.words_in_order(text), app.words_of(text),
  app.holds_words(text, jsonb), app.keeps_words(text, text, jsonb), app.sentences_holding(text, text, jsonb), app.says_words(text, text), app.read_again(uuid, uuid[], uuid[]), app.messages_to_read_again(uuid, integer), app.made_of(uuid, uuid[]), app.follow_messages(uuid[], uuid, text),
  app.empty_proposals(uuid[]), app.proposal_to_change(uuid), app.my_words_proposal(uuid), app.message_proposals_follow(), app.message_link_gone(),
  app.trashed_links_gone(), app.notify_proposal(), app.deputy_reads_from_here(), app.propose_record(uuid, uuid, text, jsonb, uuid, boolean, text), app.save_proposals(uuid, jsonb, jsonb, uuid[]), app.say_right(uuid),
  app.not_a_commitment(uuid), app.dismiss_proposal(uuid), app.settle_proposal(uuid, uuid, uuid, text, uuid, boolean, uuid, boolean, text), app.undo_record(uuid, uuid),
  app.drop_quotes(uuid), app.conversation_runs(uuid), app.log_conversation_run(uuid, jsonb) from public;
grant execute on function app.propose_record(uuid, uuid, text, jsonb, uuid, boolean, text), app.save_proposals(uuid, jsonb, jsonb, uuid[]), app.messages_to_read_again(uuid, integer), app.made_of(uuid, uuid[]), app.say_right(uuid), app.not_a_commitment(uuid),
  app.dismiss_proposal(uuid), app.settle_proposal(uuid, uuid, uuid, text, uuid, boolean, uuid, boolean, text), app.undo_record(uuid, uuid), app.drop_quotes(uuid),
  app.conversation_runs(uuid), app.log_conversation_run(uuid, jsonb), app.same_thing(text, text), app.states_it(jsonb), app.says_it(public.message_proposal), app.words_mark(uuid[]), app.card_on(uuid, text) to almodeer_app;

select app.install_archive_guards();
