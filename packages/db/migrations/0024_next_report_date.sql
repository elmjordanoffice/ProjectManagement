-- Step 3b, third part: the date a risk's owner reviews it next (docs/spaces-and-registers.md
-- sections 6.2 and 18.3, journey R4; docs/architecture.md section 4.1).
--
-- "Still likely" records a review and moves the risk's next review to the next date of a progress
-- report in the communication plan. Those dates come from step 3a's contract rules, which only the
-- project manager and co-manager read, so a team member who owns a risk could not see the date their
-- tap should move to. app.next_report_date hands out that one date, and nothing of the rules, the
-- obligations, the facts or the clauses behind it, to anyone with a register role on the project (the
-- managers, a team member, the sponsor); everyone else gets null.
--
-- It dates the reports as the server's calendar does (packages/domain/src/dueDates.ts, occurrences):
-- each confirmed report of the communication plan whose obligation has a live rule, the first date
-- after the project's today and within a year, the earliest of them. A rule whose fact is gone gives
-- no date, as on the calendar. A repeating rule counts every date from its first one, so the end of a
-- month never drifts, and stops at its last date. A report due once is counted from its date in
-- calendar days, weeks, months, or working days of the project's calendar (its working weekdays and
-- holidays). The Schedule's dates are worked out only by the server, so:
--   * a report due once, counted from a task or from a fact, has a date this function cannot give: it
--     returns null, and the owner chooses the date;
--   * a repeating rule with no last date runs to the Schedule's finish. Here it runs to the
--     contract's finish date, and a date past that one, which only the Schedule could confirm, returns
--     null when it would be the earliest.

create function app.next_report_date(p uuid, p_today date default null) returns date
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_today date;
  v_contract_finish date;
  v_next date;
  v_unsure date;
  v_weekdays smallint[];
  v_holidays date[];
  v_on date;
  v_sign integer;
  v_counted integer;
  r record;
begin
  if app.register_role(p) is null then return null; end if;
  select coalesce(p_today, (now() at time zone pr.time_zone)::date), pr.finishes_on, pr.working_weekdays, pr.holidays
  into v_today, v_contract_finish, v_weekdays, v_holidays
  from public.project pr where pr.id = p and pr.org_id = app.org_id();
  if v_today is null then return null; end if;

  for r in
    select dr.mode::text as mode, dr.anchor::text as anchor, dr.anchor_on, dr.offset_n, dr.offset_unit::text as offset_unit,
           dr.offset_direction::text as offset_direction, dr.every_n, dr.every_unit::text as every_unit, dr.first_on, dr.until_on,
           -- Each fact the rule rests on, found as the calendar finds it: by its id, or again by its key after a new reading.
           not exists (
             select 1 from (values (dr.fact_fact_id, dr.fact_fact_key), (dr.anchor_fact_id, dr.anchor_fact_key), (dr.silence_fact_id, dr.silence_fact_key)) as l(id, key)
             where l.id is not null and not exists (select 1 from app.confirmed_facts(p) f where f.id = l.id or f.key = l.key)
           ) as facts_found
    from public.communication_item ci
    join public.due_rule dr on dr.project_id = ci.project_id and dr.status = 'active' and dr.fact_fact_key = ci.obligation_fact_key
    where ci.project_id = p and ci.state = 'confirmed' and ci.kind = 'report'
  loop
    -- A notice runs from an event, and a duty that always applies has no date.
    continue when r.mode not in ('once', 'repeats') or not r.facts_found;
    v_on := null;
    if r.mode = 'once' then
      if r.anchor is distinct from 'date' then return null; end if;
      v_sign := case when r.offset_direction = 'before' then -1 else 1 end;
      if r.offset_unit = 'working_days' then
        -- The n-th working day after the date (or before it), not counting the date itself.
        v_on := r.anchor_on;
        v_counted := 0;
        while v_counted < r.offset_n loop
          v_on := v_on + v_sign;
          if extract(dow from v_on)::smallint = any (v_weekdays) and not (v_on = any (v_holidays)) then v_counted := v_counted + 1; end if;
        end loop;
      else
        v_on := case r.offset_unit
          when 'months' then (r.anchor_on + make_interval(months => v_sign * r.offset_n))::date
          when 'weeks' then r.anchor_on + 7 * v_sign * r.offset_n
          else r.anchor_on + v_sign * r.offset_n
        end;
      end if;
    else
      continue when r.first_on is null or r.every_n is null or r.every_unit is null;
      for k in 0..519 loop
        v_on := case r.every_unit
          when 'weeks' then r.first_on + 7 * r.every_n * k
          else (r.first_on + make_interval(months => r.every_n * k))::date
        end;
        exit when v_on > v_today;
      end loop;
      continue when v_on <= v_today or v_on > v_today + 366 or (r.until_on is not null and v_on > r.until_on);
      if r.until_on is null and v_on > r.first_on and (v_contract_finish is null or v_on > v_contract_finish) then
        if v_unsure is null or v_on < v_unsure then v_unsure := v_on; end if;
        continue;
      end if;
    end if;
    continue when v_on <= v_today or v_on > v_today + 366;
    if v_next is null or v_on < v_next then v_next := v_on; end if;
  end loop;

  if v_unsure is not null and (v_next is null or v_unsure < v_next) then return null; end if;
  return v_next;
end $$;

revoke execute on function app.next_report_date(uuid, date) from public;
grant execute on function app.next_report_date(uuid, date) to almodeer_app;
