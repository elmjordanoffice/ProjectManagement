-- The link to a closure pack opens after its project is archived as well (docs/closure-and-portfolio.md section 4.6), and it went on
-- asking for an answer that nobody can give there by then. Its page says so now: what the link serves comes with whether the project
-- is archived, and with nothing else of the project.

-- What a live link serves, without counting an opening or a download: the page that it opened asks for a file's address again when
-- the first, good for five minutes, has run out. The pack's id is where its reader signs in to answer, and the covers of its files
-- are drawn as whoever approved it reads them.
drop function app.pack_link_holds(text);
create function app.pack_link_holds(p_token text) returns table (org_id uuid, project_id uuid, pack_id uuid, language document_language, items jsonb, approver uuid, archived boolean)
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.org_id, o.project_id, o.id, o.language, (select coalesce(jsonb_object_agg(i.id, jsonb_build_object('kind', i.kind, 'record', i.item_id)), '{}'::jsonb) from public.closure_pack_item i where i.pack_id = o.id), o.approved_by,
    pr.archived_at is not null
  from app.live_pack_link(p_token) l join public.outgoing o on o.id = l.pack_id join public.project pr on pr.id = o.project_id
$$;
revoke execute on function app.pack_link_holds(text) from public;
grant execute on function app.pack_link_holds(text) to almodeer_app;
