-- What is left waiting on somebody who was removed from the organisation (docs/knowledge-and-archive.md section 15),
-- from the second reading of the code of 24 December 2026.
--
-- An item of the Library whose keeper had left could be handed on and nothing else: every change of it was refused, because its
-- keeper is no member.

-- As migration 0088 has it, but whoever keeps an item is looked at only as they come to keep it, so an owner or admin can still
-- say that the item of a keeper who left is right, change it and retire it.
create or replace function app.knowledge_item_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if (tg_op = 'INSERT' or new.keeper_id is distinct from old.keeper_id)
     and not exists (select 1 from public.membership m where m.org_id = new.org_id and m.user_id = new.keeper_id and m.role <> 'guest') then
    raise exception 'a keeper is a member of the organisation' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;
  if new.kind <> old.kind or new.created_by <> old.created_by or new.created_at <> old.created_at or new.org_id <> old.org_id then
    raise exception 'an item keeps its kind and its author' using errcode = '23514';
  end if;
  if (to_jsonb(new) - 'version' - 'updated_at' - 'updated_by') is distinct from (to_jsonb(old) - 'version' - 'updated_at' - 'updated_by') then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- As migration 0125 has it, but nobody is asked who has left: the ask would stand with no one to meet it. One asked while they
-- were still here stands, and goes to whoever the item is handed on to.
create or replace function app.ask_keeper(p_item uuid, p_on boolean) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  k public.knowledge_item;
begin
  select * into k from public.knowledge_item where id = p_item and org_id = app.org_id() and app.reads_knowledge() for update;
  if k.id is null or k.status <> 'published' then raise exception 'item not found' using errcode = 'P0002'; end if;
  if p_on then
    if k.keeper_id = app.user_id() then raise exception 'invalid' using errcode = '22023'; end if;
    if not exists (select 1 from public.membership m where m.org_id = k.org_id and m.user_id = k.keeper_id and m.role <> 'guest') then
      raise exception 'keeperLeft' using errcode = '22023', detail = 'Whoever kept the item has left the organisation. It is handed on before anybody is asked about it.';
    end if;
    if k.check_asked_at is null then
      update public.knowledge_item set check_asked_by = app.user_id(), check_asked_at = now() where id = k.id;
    end if;
  elsif k.check_asked_at is not null then
    if k.check_asked_by <> app.user_id() and not app.edits_knowledge(k.id) then raise exception 'only the asker or those who change the item' using errcode = '42501'; end if;
    update public.knowledge_item set check_asked_by = null, check_asked_at = null where id = k.id;
  end if;
end $$;
