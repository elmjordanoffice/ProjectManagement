-- How a client's or vendor's commitments wait on one another (UX pass). Additive only.
--
-- A client or vendor representative does not read the plan or its links, so their Commitments page
-- showed the client's late review, the milestone owed to them and our late design work as unrelated
-- rows. This lists the links between the commitments already on their page (what their side owes,
-- what is owed to it, and what their people wait on), and nothing else: both ends of every link are
-- rows app.my_party_commitments already returns to them. Only finish-to-start and start-to-start
-- links count, the ones that make one piece of work wait for another, as in the page itself.

create function app.my_party_links(p_project uuid)
returns table (predecessor_id uuid, successor_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with mine as (
    select m.task_id from app.my_party_commitments(p_project) m
  )
  select k.predecessor_id, k.successor_id from public.task_link k
  where k.project_id = p_project and k.org_id = app.org_id() and k.type in ('FS', 'SS')
    and k.predecessor_id in (select task_id from mine)
    and k.successor_id in (select task_id from mine)
  order by k.predecessor_id, k.successor_id
$$;

revoke all on function app.my_party_links(uuid) from public;
grant execute on function app.my_party_links(uuid) to almodeer_app;
