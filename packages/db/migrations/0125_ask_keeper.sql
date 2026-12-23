-- "Ask Hana to check it" (docs/ui/pages/paper.md, Library): a member who doubts an item of the Library
-- asks its keeper to look at it, and the keeper meets that on their Today. One ask stands at a time: the
-- first, until the keeper says it is still right, changes it or retires it, or the asker takes it back.
-- Handing the item on hands the ask on too. An ask is not a change to the item, so its version stays.
alter table knowledge_item
  add column check_asked_by uuid references app_user(id),
  add column check_asked_at timestamptz,
  add constraint knowledge_item_asked check ((check_asked_by is null) = (check_asked_at is null));
create index knowledge_item_asked_idx on knowledge_item(keeper_id) where check_asked_at is not null;

drop trigger knowledge_item_row on knowledge_item;
create trigger knowledge_item_row before insert on knowledge_item for each row execute function app.knowledge_item_row();
create trigger knowledge_item_row_change before update on knowledge_item for each row
  when (old.check_asked_at is not distinct from new.check_asked_at) execute function app.knowledge_item_row();

-- What whoever keeps it writes answers the ask; handing it on does not, unless it goes to the one who asked. After the version has moved.
create function app.answer_keeper_ask() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.check_asked_by := null;
  new.check_asked_at := null;
  return new;
end $$;
create trigger knowledge_item_z_answered before update on knowledge_item for each row
  when (old.check_asked_at is not null and new.check_asked_at is not distinct from old.check_asked_at 
        and new.keeper_id in (old.keeper_id, old.check_asked_by))
  execute function app.answer_keeper_ask();
revoke all on function app.answer_keeper_ask() from public;

-- Asks, or takes the ask back. Any member asks, never a guest and never of themselves; it is taken back
-- by whoever asked, or answered by those who may change the item: a term and a template file keep no
-- review date, so "Still right" on one is this answer and nothing else.
create function app.ask_keeper(p_item uuid, p_on boolean) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  k public.knowledge_item;
begin
  select * into k from public.knowledge_item where id = p_item and org_id = app.org_id() and app.reads_knowledge() for update;
  if k.id is null or k.status <> 'published' then raise exception 'item not found' using errcode = 'P0002'; end if;
  if p_on then
    if k.keeper_id = app.user_id() then raise exception 'invalid' using errcode = '22023'; end if;
    if k.check_asked_at is null then
      update public.knowledge_item set check_asked_by = app.user_id(), check_asked_at = now() where id = k.id;
    end if;
  elsif k.check_asked_at is not null then
    if k.check_asked_by <> app.user_id() and not app.edits_knowledge(k.id) then raise exception 'only the asker or those who change the item' using errcode = '42501'; end if;
    update public.knowledge_item set check_asked_by = null, check_asked_at = null where id = k.id;
  end if;
end $$;
revoke all on function app.ask_keeper(uuid, boolean) from public;
grant execute on function app.ask_keeper(uuid, boolean) to almodeer_app;

-- Nobody adds an item with an ask on it already: only the function above asks.
drop policy knowledge_item_insert on knowledge_item;
create policy knowledge_item_insert on knowledge_item for insert with check (
  org_id = app.org_id() and app.reads_knowledge() and created_by = app.user_id() and keeper_id = app.user_id()
  and updated_by = app.user_id() and status = 'published' and check_asked_at is null);
