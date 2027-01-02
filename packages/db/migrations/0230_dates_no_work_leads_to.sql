-- The portfolio counts a date of the contract that no work leads to apart (docs/closure-and-portfolio.md section 6.4).
--
-- Such a milestone stands on the date it was given whatever the plan does, so nothing says whether it will be met, and it was
-- counted among the commitments that are on time. One more count, a whole number of 0 or more. Figures recorded before this
-- migration don't hold it until they are worked out again.
create or replace function app.portfolio_figure_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array[
    'commitmentsOpen', 'commitmentsDone', 'commitmentsOverdue', 'commitmentsOverdueWaiting', 'commitmentsLandLate', 'commitmentsBehind',
    'commitmentsUnlinked',
    'risksOpen', 'risksNeedAttention', 'risksPastReview', 'issuesOpen', 'issuesPastReview',
    'assumptionsOpen', 'assumptionsPastVerify', 'dependenciesOpen', 'dependenciesPastNeeded', 'lessonsConfirmed', 'entriesConfirmed',
    'decisionsOpen', 'decisionsPastDecideBy', 'readyNow', 'readyTotal',
    'budgetSpentMinor', 'budgetWorkDoneMinor', 'budgetForecastMinor',
    'closureDone', 'closureTotal', 'packsSent', 'packsAnswered', 'packsAccepted']
$$;
