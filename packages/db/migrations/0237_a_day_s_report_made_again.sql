-- A day on which a rule asks for a report has one of its own (docs/reports-and-sponsor.md section 12.9). One that was put away is none:
-- made again, it is the rule's own for that day again, so the day is answered by it even when it is given before the day comes.
drop index outgoing_rule_date_idx;
create unique index outgoing_rule_date_idx on outgoing(rule_id, occurs_on) where rule_id is not null and status <> 'cancelled';
