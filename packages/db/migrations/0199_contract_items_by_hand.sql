-- What the contract asks, added by hand. Until now only a date could be typed (apps/server/src/reading/written.ts): in a copy with no
-- Deputy a project had no deliverable, no test and no promise, so nothing of its scope could be accepted. A manager now adds any kind of
-- fact themselves (apps/server/src/reading/byHand.ts). It is confirmed as it is saved, belongs to no reading, and rests on a clause only
-- where the person names one.

-- Who added it. The database writes it, so nobody adds a fact in somebody else's name; `reviewed_by` is whoever touched it last.
alter table contract_item
  add column added_by uuid references app_user(id),
  -- The fact somebody added by hand that this one, read later, says again: it is not listed a second time.
  add column same_as uuid,
  -- What that one said before this one's words took their place, so that taking it back puts them back: its fields, what was first
  -- typed where they had been changed, and the version it had afterwards.
  add column stood jsonb check (stood is null or jsonb_typeof(stood) = 'object'),
  add constraint contract_item_project_key unique (project_id, id),
  add constraint contract_item_same_as_fkey foreign key (project_id, same_as) references contract_item(project_id, id),
  add constraint contract_item_added_by_hand check (added_by is null or origin = 'manual'),
  add constraint contract_item_same_as_check check (same_as is null or (origin <> 'manual' and same_as <> id)),
  add constraint contract_item_stood_with_same_as check (stood is null or same_as is not null);
create index contract_item_same_as_idx on contract_item(same_as) where same_as is not null;

create function app.stamp_added_by() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.added_by := case when new.origin = 'manual' then coalesce(app.user_id(), new.added_by) end;
  return new;
end $$;
revoke all on function app.stamp_added_by() from public;
create trigger contract_item_added_by before insert on contract_item for each row execute function app.stamp_added_by();

-- A fact that a person typed and then changed keeps what they first typed, also while it is taken back: putting it back finds the same
-- fact, with all that hangs on it. One that was read goes back to what was read when it is left out, as before.
alter table contract_item drop constraint contract_item_check1,
  add constraint contract_item_was_check check (
    case review_status when 'corrected' then extracted_fields is not null when 'rejected' then extracted_fields is null or origin = 'manual' else extracted_fields is null end);

grant update (same_as, stood) on contract_item to almodeer_app;

-- The dates kept until now are facts added by hand too, by whoever the trail says. An archived project's are named as well.
select app.open_archive_writes();
update contract_item i set added_by = coalesce(
    (select e.actor_user_id from audit_event e where e.subject_type = 'contract_item' and e.subject_id = i.id and e.action = 'contract_item.add' order by e.at limit 1), i.reviewed_by)
where i.origin = 'manual';
select app.close_archive_writes();

-- Takes off the quotes of a fact added by hand, but those given: another clause was named, or none. A quote that a document cites stays,
-- because the document shows it. What was read keeps every quote it was read from.
create function app.take_off_quotes(p_item uuid, p_keep uuid[] default '{}') returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  i public.contract_item;
  v_count integer;
begin
  select * into i from public.contract_item where id = p_item and org_id = app.org_id();
  if i.id is null then raise exception 'fact not found' using errcode = 'P0002'; end if;
  if i.origin <> 'manual' or not app.manages_project(i.project_id) then
    raise exception 'only a manager changes the clause of a fact added by hand' using errcode = '42501';
  end if;
  delete from public.citation c
  where c.subject_type = 'contract_item' and c.subject_id = i.id and c.org_id = i.org_id and not (c.id = any (p_keep))
    and not exists (select 1 from public.outgoing o where o.project_id = i.project_id and c.id::text in (select app.outgoing_citation_ids(o.content)));
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function app.take_off_quotes(uuid, uuid[]) from public;
grant execute on function app.take_off_quotes(uuid, uuid[]) to almodeer_app;

-- About the contract, typed. The fee, the basis of its VAT and how the days to pay are counted still come with their words where the
-- contract's file has them. Where it hasn't, or there is no file, the project manager who confirms them says them: `confirmed_by` and
-- `confirmed_at` are whose word it is, and the app says that no clause stands behind the figure. The row says which of the two it is, so a
-- figure rests on its quote or on somebody's word, and never on neither.
alter table contract_setup
  drop constraint contract_setup_check1,
  drop constraint contract_setup_check2,
  add column fee_by_hand boolean not null default false,
  add column vat_by_hand boolean not null default false,
  add constraint contract_setup_fee_quote_check check (
    case when fee_minor is null then fee_citation_id is null and not fee_by_hand else (fee_citation_id is null) = fee_by_hand end),
  add constraint contract_setup_vat_quote_check check (
    case when coalesce(vat_basis in ('excluded', 'included'), false) then (vat_citation_id is null) = vat_by_hand else vat_citation_id is null and not vat_by_hand end),
  -- How the days to pay are counted, where the term's own words don't say it.
  add column pay_unit text check (pay_unit in ('calendar_days', 'working_days')),
  add constraint contract_setup_pay_unit_with_term check (pay_unit is null or pay_fact_id is not null);
grant update (pay_unit, fee_by_hand, vat_by_hand) on contract_setup to almodeer_app;

-- As migration 0013 has it, and a fact added by hand with no clause is cited by an empty list: there is nothing to quote. One that has a
-- quote is still cited by it. A delivery is never counted as accepted on such a fact: app.record_deemed_acceptance asks for the quote itself.
create or replace function app.cites_fact(p_ids jsonb, p_project uuid, p_fact uuid) returns boolean
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select case when jsonb_typeof(p_ids) = 'array' and p_fact is not null then
    case when jsonb_array_length(p_ids) = 0 then
      exists (select 1 from public.contract_item i where i.id = p_fact and i.project_id = p_project and i.origin = 'manual')
      and not exists (select 1 from public.citation c where c.project_id = p_project and c.subject_type = 'contract_item' and c.subject_id = p_fact)
    else not exists (
      select 1 from jsonb_array_elements(p_ids) e
      where jsonb_typeof(e) <> 'string' or not exists (
        select 1 from public.citation c
        where c.id::text = e #>> '{}' and c.project_id = p_project and c.subject_type = 'contract_item' and c.subject_id = p_fact)) end
  else false end
$$;
