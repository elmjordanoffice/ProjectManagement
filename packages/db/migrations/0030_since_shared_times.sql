-- Step 3c: "Since you last looked" (docs/reports-and-sponsor.md section 13) lists a document or report
-- sent or shared to the reader from the moment it was sent. app.shared_outgoing gives the project's
-- day it was sent (sent_on), which cannot be compared with when the reader last cleared the list
-- (last_seen.seen_at, a moment); outgoing.sent_at holds the moment, and only the managers read
-- outgoing itself. This gives that moment for exactly the documents app.shared_outgoing returns to the
-- caller, and nothing else: no content, no recipients, no other column.
create function app.shared_outgoing_sent_at(p_project uuid) returns table (id uuid, sent_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.id, o.sent_at
  from public.outgoing o
  where o.project_id = p_project and o.org_id = app.org_id()
    and o.id in (select s.id from app.shared_outgoing(p_project) s)
$$;

revoke execute on function app.shared_outgoing_sent_at(uuid) from public;
grant execute on function app.shared_outgoing_sent_at(uuid) to almodeer_app;
