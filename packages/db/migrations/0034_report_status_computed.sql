-- Step 3c: one status for everyone, in reports too (docs/reports-and-sponsor.md sections 2, 9 and
-- 12.4). A report's status block carries the status, the day it holds since and the finish
-- forecast's dates as figures, so its files and live link page show them as approved. Those figures
-- are the rule's: no hand edit may stand for them, so a report can never state a status, a "since"
-- or a finish the rule did not produce, whoever reads it. "Compose again" is the only way they
-- change. A figure counts as the status's own when its source's measure is `status` or `forecast`;
-- every other figure may still carry a hand edit. Approval compares each figure in the content with
-- its row (`figuresChanged`), so content that claims such an edit is refused there too.

alter table report_figure add constraint report_figure_computed_only
  check (edited is null or coalesce(source->>'measure', '') not in ('status', 'forecast'));
