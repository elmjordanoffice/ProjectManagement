-- The portfolio says how much of the late work only waits (docs/closure-and-portfolio.md section 6.4).
--
-- Of a project's late commitments, some are late by themselves and some only wait for earlier work that is late. Run
-- tells the two apart, and the organisation's leaders read the same of each project: one more count, a whole number of
-- 0 or more. Figures recorded before this migration don't hold it until they are worked out again.
create or replace function app.portfolio_figure_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array[
    'commitmentsOpen', 'commitmentsDone', 'commitmentsOverdue', 'commitmentsOverdueWaiting', 'commitmentsLandLate', 'commitmentsBehind',
    'risksOpen', 'risksNeedAttention', 'risksPastReview', 'issuesOpen', 'issuesPastReview',
    'assumptionsOpen', 'assumptionsPastVerify', 'dependenciesOpen', 'dependenciesPastNeeded', 'lessonsConfirmed', 'entriesConfirmed',
    'decisionsOpen', 'decisionsPastDecideBy', 'readyNow', 'readyTotal',
    'budgetSpentMinor', 'budgetWorkDoneMinor', 'budgetForecastMinor',
    'closureDone', 'closureTotal', 'packsSent', 'packsAnswered', 'packsAccepted']
$$;
