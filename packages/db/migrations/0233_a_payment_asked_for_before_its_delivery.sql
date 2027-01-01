-- A delivery may release a payment that was already asked for by hand (docs/living-plans.md section 6.1).
--
-- A manager can give the day of what releases a share of the fee and ask for it, and record the delivery afterwards. Until now the
-- delivery had to say that no payment rests on it, and its milestone then said the same. It may now point to that share: the request
-- that stands is its payment's, and no other is made. A share that another delivery releases is still refused, and so is a second
-- request for one share (outgoing_instalment_idx, and the check below on every new request).
create or replace function app.check_instalment_claim() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'payment_request', 0));
  if tg_table_name = 'acceptance' then
    if exists (
      select 1 from public.outgoing o
      where o.project_id = new.project_id and o.kind = 'payment_request' and o.status <> 'cancelled'
        and o.trigger_fact_key = new.pay_fact_key and o.acceptance_id is not null and o.acceptance_id <> new.id) then
      raise exception 'duplicate' using errcode = '23505';
    end if;
    return new;
  end if;
  -- One that was asked for by hand, and stands, goes on as it was when a delivery points to its share.
  if tg_op = 'UPDATE' then
    if new.acceptance_id is null and old.status <> 'cancelled' and new.trigger_fact_key = old.trigger_fact_key then return new; end if;
  end if;
  if exists (
      select 1 from public.acceptance a
      where a.project_id = new.project_id and a.pay_fact_key = new.trigger_fact_key and a.id is distinct from new.acceptance_id) then
    raise exception 'duplicate' using errcode = '23505';
  end if;
  return new;
end $$;
