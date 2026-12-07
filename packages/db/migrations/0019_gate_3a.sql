-- Gate 3a review fixes. Additive only.

-- The project manager's choice between a payment term's percentage and its amount when the two
-- disagree (docs/living-plans.md 6.2). Null when code worked the figure out because the term gives
-- only one, or both come to the same amount: composing again then works it out afresh, and asks the
-- project manager once the two stop agreeing. A choice the project manager made is kept.
alter table outgoing add column method_choice text check (method_choice in ('percentage', 'amount'));
grant update (method_choice) on outgoing to almodeer_app;

-- Only the project manager makes that choice.
create function app.check_method_choice() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.method_choice is not null and not app.is_project_manager(new.project_id) then
    if tg_op = 'INSERT' then
      raise exception 'only the project manager chooses between the percentage and the amount' using errcode = '42501';
    elsif new.method_choice is distinct from old.method_choice then
      raise exception 'only the project manager chooses between the percentage and the amount' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger outgoing_method_choice before insert or update of method_choice on outgoing
  for each row execute function app.check_method_choice();

-- A payment request whose term gives a percentage and an amount that disagree, as they stand now, is
-- approved only with the figure the project manager chose. They agree when the amount is in the
-- fee's currency and comes, exactly, to the percentage of the fee as app.payment_amount computes it.
create function app.check_method_chosen() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  cs public.contract_setup;
  term public.contract_item;
  v_percentage numeric;
  v_amount numeric;
begin
  select * into cs from public.contract_setup where project_id = new.project_id and org_id = new.org_id;
  select * into term from public.contract_item where id = new.trigger_fact_id and project_id = new.project_id;
  v_percentage := app.jsonb_number(term.fields->'percentage');
  v_amount := app.jsonb_number(term.fields->'amount');
  if v_percentage is not null and v_amount is not null
     and (term.fields->>'currency' is distinct from cs.currency::text
          or v_amount * power(10::numeric, cs.minor_digits) is distinct from round(cs.fee_minor::numeric * round(v_percentage, 4) / 100))
     and new.content->'basis'->>'method' is distinct from new.method_choice then
    raise exception 'amountMismatch' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger outgoing_method_chosen before update of status on outgoing
  for each row when (old.status = 'draft' and new.status = 'approved' and new.kind = 'payment_request')
  execute function app.check_method_chosen();
