-- Step 3h-a: an archived project is read-only at the database (docs/knowledge-and-archive.md section
-- 10.2; docs/architecture.md section 3.15).
--
-- `app.refuse_when_archived()` refuses an insert, an update or a delete of a row that belongs to an
-- archived project, for every role, the table owner's own writes included, unless the transaction holds
-- a grant that only `app.archive_project`, `app.restore_project` and `app.delete_project` open and close
-- (archive_write_grant, migration 0081). A row belongs to a project through its own `project_id`, through
-- its id on `project` itself, or, for the tables that hang from another (document_text and passage hang
-- from source_document), through its parent's.
--
-- `app.install_archive_guards()` puts the trigger on every table with a `project_id` column, apart from
-- those archive_guard_exemption lists with their reason, and on the child tables it names. It can run
-- again at any time and adds only what is missing, so a later migration that adds a table with a
-- project's id calls it at its end; packages/db/test/archive.test.ts reads the catalog and fails for any
-- table with a `project_id` that carries neither the trigger nor an exemption.

create function app.refuse_when_archived() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_projects uuid[];
  v_parent uuid;
  r jsonb;
begin
  if exists (select 1 from public.archive_write_grant g where g.txid = txid_current()) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  foreach r in array array[case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end] loop
    continue when r is null;
    if tg_table_name = 'project' then
      v_projects := v_projects || (r->>'id')::uuid;
    elsif tg_nargs = 2 then
      -- A child table: its project is its parent's, found by the column that points to the parent.
      execute format('select project_id from public.%I where id = $1', tg_argv[0]) using (r->>tg_argv[1])::uuid into v_parent;
      v_projects := v_projects || v_parent;
    else
      v_projects := v_projects || (r->>'project_id')::uuid;
    end if;
  end loop;
  -- A project being made has no archive yet; only an update or a delete of the project row itself is checked.
  if tg_table_name = 'project' and tg_op = 'INSERT' then return new; end if;
  if exists (select 1 from public.project pr where pr.id = any (v_projects) and pr.archived_at is not null) then
    raise exception 'projectArchived' using errcode = '22023', detail = 'An archived project is read-only.', hint = tg_table_name;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- The child tables that hold a project's data without its id, each with its parent and the column that points to it.
create function app.archive_guard_children() returns table (table_name text, parent text, via text)
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  values ('document_text', 'source_document', 'document_id'), ('passage', 'source_document', 'document_id')
$$;

create function app.install_archive_guards() returns integer
language plpgsql volatile set search_path = pg_catalog, public, pg_temp as $$
declare
  t record;
  v_added integer := 0;
begin
  for t in
    select c.table_name::text as name, null::text as parent, null::text as via
    from information_schema.columns c join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE'
      and not exists (select 1 from public.archive_guard_exemption e where e.table_name = c.table_name)
    union all select 'project', null, null
    union all select ch.table_name, ch.parent, ch.via from app.archive_guard_children() ch
  loop
    continue when exists (select 1 from pg_trigger tr where tr.tgrelid = format('public.%I', t.name)::regclass and tr.tgname = t.name || '_archived' and not tr.tgisinternal);
    if t.parent is null then
      execute format('create trigger %I before insert or update or delete on public.%I for each row execute function app.refuse_when_archived()', t.name || '_archived', t.name);
    else
      execute format('create trigger %I before insert or update or delete on public.%I for each row execute function app.refuse_when_archived(%L, %L)',
        t.name || '_archived', t.name, t.parent, t.via);
    end if;
    v_added := v_added + 1;
  end loop;
  return v_added;
end $$;

revoke execute on function app.refuse_when_archived(), app.install_archive_guards(), app.archive_guard_children() from public;

select app.install_archive_guards();
