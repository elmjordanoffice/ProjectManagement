import { CustomPage } from '@/customReports/CustomPage';
import SavedReportScreen from '@/customReports/SavedReportScreen';
import { custom, keptAs } from '../answers/customReports';
import { as, project } from '../answers/reports';
import { Refused, served, type Answers } from '../served';

const { asks, catalogue, catalogueTeam, opened, openedTeam, phases, saved, savedTeam } = custom;
const page = (answers: Answers) => served({ at: '/report/reports/custom', answers: { ...project, 'customReports.catalogue': catalogue, 'customReports.saved': saved, ...answers } }, () => <CustomPage />);
const kept = (of: unknown, over: Answers = {}) => served({ at: '/report/reports/custom/k1', params: { id: 'k1' }, answers: { ...project, 'customReports.open': of, ...over } }, () => <SavedReportScreen />);
const team = as({ myRole: 'team' });

export default {
  page: page({}),
  none: page({ 'customReports.saved': { ...saved, reports: [] } }),
  /** Deputy is off, so what it counts is chosen. */
  deputyOff: page({ 'customReports.catalogue': { ...catalogue, deputy: false } }),
  team: page({ ...team, 'customReports.catalogue': catalogueTeam, 'customReports.saved': savedTeam }),
  loading: page({ 'customReports.catalogue': undefined }),
  failed: page({ 'customReports.catalogue': new Refused('INTERNAL_SERVER_ERROR') }),
  /** What a kept one says: one figure a group, two of them, a list of papers, nothing, and one that can't run. */
  kept: kept(opened),
  keptTwo: kept(keptAs('Work by phase', phases)),
  keptLate: kept(keptAs('Delays by vendor', { query: asks.late.a.draft!, run: asks.late.run })),
  keptPapers: kept(keptAs('What did we tell Qamar in March 2027?', { query: asks.told.a.draft!, run: asks.told.run })),
  keptNothing: kept(keptAs('Delays this quarter', { query: asks.quarter.a.draft!, run: asks.quarter.run })),
  keptRefused: kept(keptAs('Open risks by party', { query: asks.refused.a.draft!, run: asks.refused.run })),
  keptOutdated: kept({ ...opened, report: { ...opened.report, query: null } }),
  /** A member of the team sees what they may read of it. */
  keptTeam: kept(openedTeam, team),
};
