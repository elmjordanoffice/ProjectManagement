-- Phase 4b: the private milestone review (docs/foresight.md section 9; decisions E104 and E105).
--
-- For the project manager who holds the project when a milestone is done, or when its date passes with
-- it not done, and at closing: what was caught early and late, how their decisions turned out, one habit
-- to work on, and their own words. It is theirs alone at the database. Every rule below compares
-- `owner_user_id` with `app.user_id()`, with no exception for the co-manager, the organisation's
-- owners and admins, a portfolio lead, the sponsor or the team. It is in no search, Ask, Since you last
-- looked, report, export, archive index, readiness, health ring or count.
--
-- A review is composed by packages/domain/src/privateReview.ts from records the project manager reads,
-- and written in their own transaction when they open Today (`privateReview.prepare`), as people
-- prompts are: no job and no other account ever composes one. Its facts are frozen once written. They
-- name no person but their reader: `app.check_review_names()` refuses a review whose facts hold any
-- other person's id or full name in the organisation, and the server asks the same rule first
-- (`app.review_names_someone`), so a record whose name would name someone is kept by its kind and date.

create table private_review (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- The milestone it is about: done, or its date passed with it not done. Null at closing. Held by id,
  -- with no key to plan_task, as penalty_anchor holds its milestone: the facts keep its name as it was, a
  -- milestone deleted later leaves the review as it is (and its id, so a restored milestone is the same
  -- one), and no other user's deletion or undo is ever stopped by, or learns of, a private row.
  milestone_task_id uuid,
  occasion text not null check (occasion in ('done', 'passed', 'closing')),
  owner_user_id uuid not null references app_user(id) on delete cascade,
  prepared_on date not null,
  -- The day the milestone was done, or the date it passed.
  milestone_on date not null,
  period_from date not null,
  period_to date not null,
  facts jsonb not null check (jsonb_typeof(facts) = 'object' and octet_length(facts::text) <= 60000),
  -- Up to three habits from the fixed list, by key, matched to the facts.
  habits_offered text[] not null default '{}' check (cardinality(habits_offered) <= 3),
  -- The habit chosen: a key from the fixed list, or the project manager's own words.
  habit_key text check (habit_key ~ '^[a-z_]{1,40}$'),
  habit_own text check (length(btrim(habit_own)) between 1 and 200),
  own_words text check (length(own_words) <= 4000),
  -- Deputy's suggested habit, asked for only when the project manager pressed "Suggest a habit".
  suggestion jsonb check (suggestion is null or (jsonb_typeof(suggestion) = 'object' and octet_length(suggestion::text) <= 4000)),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  check (period_from <= period_to),
  check (occasion <> 'closing' or milestone_task_id is null),
  check (habit_key is null or habit_own is null)
);
-- One review for each milestone and occasion, for each holder: one at closing, whose milestone is null.
create unique index private_review_once_idx on private_review(owner_user_id, project_id, milestone_task_id, occasion) nulls not distinct;
create index private_review_owner_idx on private_review(owner_user_id, project_id, prepared_on desc);

-- Which milestones a review was prepared for, for its holder, so a review they delete is not made again.
-- It holds no word of the review, only that one was prepared; read and written by its holder alone.
create table private_review_made (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  owner_user_id uuid not null references app_user(id) on delete cascade,
  milestone_task_id uuid,
  occasion text not null check (occasion in ('done', 'passed', 'closing')),
  milestone_on date not null,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade
);
create unique index private_review_made_once_idx on private_review_made(owner_user_id, project_id, milestone_task_id, occasion) nulls not distinct;

alter table private_review enable row level security;
alter table private_review_made enable row level security;

-- Its owner alone reads, changes and deletes it, whatever their role now, on an archived project too.
-- Only the project manager makes one, for themselves.
create policy private_review_select on private_review for select using (org_id = app.org_id() and owner_user_id = app.user_id());
create policy private_review_insert on private_review for insert with check (
  org_id = app.org_id() and owner_user_id = app.user_id() and app.is_project_manager(project_id));
create policy private_review_update on private_review for update
  using (org_id = app.org_id() and owner_user_id = app.user_id())
  with check (org_id = app.org_id() and owner_user_id = app.user_id());
create policy private_review_delete on private_review for delete using (org_id = app.org_id() and owner_user_id = app.user_id());

create policy private_review_made_select on private_review_made for select using (org_id = app.org_id() and owner_user_id = app.user_id());
create policy private_review_made_insert on private_review_made for insert with check (
  org_id = app.org_id() and owner_user_id = app.user_id() and app.is_project_manager(project_id));

-- The facts and dates are frozen when prepared: only the habit, the own words, Deputy's suggestion and
-- when it was read change.
grant select, insert, delete on private_review to almodeer_app;
grant select, insert on private_review_made to almodeer_app;
grant update (habit_key, habit_own, own_words, suggestion, read_at, updated_at) on private_review to almodeer_app;

-- A review names no one but its reader: whether a text holds the id or the full name of any person in
-- the organisation, or of any of its members' accounts, other than the review's holder. The one rule the
-- trigger below and the server's composing share (app.review_names_someone). Read as the owner, since the
-- caller may not see every person.
create function app.review_text_names_someone(p_org uuid, p_owner uuid, p_text text) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
           select 1 from public.person pe
           where pe.org_id = p_org and pe.user_id is distinct from p_owner
             and (strpos(p_text, pe.id::text) > 0 or strpos(p_text, pe.name) > 0))
      or exists (
           select 1 from public.membership m join public.app_user u on u.id = m.user_id
           where m.org_id = p_org and m.user_id <> p_owner
             and (strpos(p_text, u.id::text) > 0 or strpos(p_text, u.name) > 0))
$$;

create function app.check_review_names() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if app.review_text_names_someone(new.org_id, new.owner_user_id, new.facts::text) then
    raise exception 'namesSomeone' using errcode = '22023';
  end if;
  return new;
end $$;

-- For the project manager composing their own review: for each text, whether the review could not hold
-- it, by the rule above, so a record whose name would name someone is kept by its kind and date instead
-- of the review failing. A yes or no each, to the project manager alone, who could learn no more by
-- trying the insert the trigger refuses.
create function app.review_names_someone(p_project uuid, p_texts text[]) returns boolean[]
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not coalesce(app.is_project_manager(p_project), false) then raise exception 'notAllowed' using errcode = '42501'; end if;
  return array(select app.review_text_names_someone(app.org_id(), app.user_id(), t.x) from unnest(p_texts) with ordinality as t(x, n) order by t.n);
end $$;
create trigger private_review_names before insert or update of facts on private_review for each row execute function app.check_review_names();

-- Saving the habit and the own words, by the owner. Returns false when there is no such review of theirs.
create function app.save_private_review(p_id uuid, p_habit_key text, p_habit_own text, p_own_words text) returns boolean
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.private_review
  set habit_key = p_habit_key, habit_own = nullif(btrim(p_habit_own), ''), own_words = nullif(p_own_words, ''), updated_at = now()
  where id = p_id and owner_user_id = app.user_id();
  return found;
end $$;

-- Deleting a review, by its owner, at any time, on an archived project too. Returns false when there is
-- no such review of theirs.
create function app.delete_private_review(p_id uuid) returns boolean
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.private_review where id = p_id and owner_user_id = app.user_id();
  return found;
end $$;

-- When a membership of the organisation ends, that person's reviews in it go, in the same transaction.
-- Leaving a project keeps them, frozen, readable by their holder.
create function app.drop_private_reviews() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.private_review where org_id = old.org_id and owner_user_id = old.user_id;
  delete from public.private_review_made where org_id = old.org_id and owner_user_id = old.user_id;
  return old;
end $$;
create trigger membership_private_reviews after delete on membership for each row execute function app.drop_private_reviews();

revoke execute on function app.check_review_names(), app.drop_private_reviews(), app.review_text_names_someone(uuid, uuid, text), app.review_names_someone(uuid, text[]) from public;
grant execute on function app.save_private_review(uuid, text, text, text), app.delete_private_review(uuid), app.review_names_someone(uuid, text[]) to almodeer_app;

-- The read-only guard leaves it writable, so its holder may still delete a review on an archived project.
insert into archive_guard_exemption (table_name, reason) values
  ('private_review', 'The project manager''s own review, theirs alone: they may still read and delete it once the project is archived.'),
  ('private_review_made', 'Which milestones the project manager''s own reviews were prepared for, so a deleted one is not made again: theirs alone.');

select app.install_archive_guards();
