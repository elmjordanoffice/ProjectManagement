import type { AppRouterOutputs } from '@almodeer/server/router';
import { reads } from '../answers/p3Team';
import { form, type Name } from '../pressed';
import { Refused } from '../served';
import type { Stories } from '../story';
import { commitments, type Of } from './p3CommitmentsPage';
import { owed, owes, PARTY, SALMA } from './p3Party';
import { CHECKINS, TODAY } from './p3Records';

/** All commitments in one table, a client's own page, and the page before and without its records. The records are the demo project's. */

const LONG = 'Write the solution design document with the interface specification of the national appointments exchange and the data dictionary of the hospital information system';
const LONG_SAID = 'The booking flow needs another round with the clinicians, and the two hospitals read the calendar of the national appointments exchange in different ways, so neither the times nor the names of the clinics agree yet.';

const all = ({ params, ...of }: Of = {}) => commitments({ params: { view: 'list', ...params }, ...of });
const MORE: Name = ['More', 'المزيد'];
/** On a phone the filters are a step further in, in the sheet of its one control. */
const FILTER: readonly Name[] = form === 'phone' ? [/^(What is shown|ما يظهر): /, ['By person, phase or due date', 'حسب الشخص أو المرحلة أو الموعد']] : [['Filter', 'تصفية']];

type Trend = AppRouterOutputs['status']['trend'];
/** The weeks from the first check-in to this one, with how many commitments their owners said were at risk or would miss at the end of each. */
const weeks = (...counts: number[]): Trend => {
  const points = counts.map((count, i) => ({ weekOf: new Date(Date.UTC(2027, 2, 7 - 7 * (counts.length - 1 - i))).toISOString().slice(0, 10), count }));
  return { today: TODAY, checkins: 5 + counts.length, weeks: counts.length, enough: true, points };
};
const tooFew = (checkins: number, of: number): Trend => ({ today: TODAY, checkins, weeks: of, enough: false, points: [] });
const trend = (answer: Trend | Refused | undefined) => all({ over: { 'status.trend': answer }, press: [MORE, ['Risk week by week', 'الخطر أسبوعًا بأسبوع']] });

const EXPORT: readonly Name[] = [MORE, ['Export to Excel', 'تصدير إلى Excel']];
const exported = (link: unknown) => all({ over: { 'transfer.commitmentsExportLink': link }, press: EXPORT });

const client = (rows: typeof SALMA, press?: readonly Name[]) => commitments({ reader: 'salma', over: { 'commitments.party': { ...PARTY, commitments: rows } }, press });

const archived = (reads('layla')['projects.list'] as AppRouterOutputs['projects']['list']).map((p) => ({ ...p, archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }));
/** Somebody who only watches: the page isn't for them. */
const observer = (reads('salma')['projects.list'] as AppRouterOutputs['projects']['list']).map((p) => ({ ...p, myRole: 'observer' }));

const stories: Stories = {
  list: all(),
  late: all({ params: { show: 'late' } }),
  delivered: all({ delivered: true }),
  filters: all({ press: FILTER }),
  /** One person's, as an address that names a filter opens it. */
  narrowed: all({ params: { people: 'tariq' } }),
  finished: all({ finished: true }),
  long: all({ long: LONG, checkins: CHECKINS.map((said) => (said.note ? { ...said, note: LONG_SAID } : said)) }),
  member: all({ reader: 'yousef' }),
  sponsor: all({ reader: 'omar' }),
  /** A link to somebody who is on the project no more. */
  gone: commitments({ params: { who: 'nobody' } }),
  exporting: exported(() => new Promise(() => undefined)),
  exportFailed: exported(new Refused('INTERNAL_SERVER_ERROR')),
  trend: trend(weeks(0, 0, 1, 3)),
  /** A year of a large project's weeks: only the counts and the days that have room are written. */
  trendLong: trend(weeks(...Array.from({ length: 52 }, (_, i) => [0, 2, 2, 5, 9, 9, 12, 7, 4, 4, 11, 3, 3][i % 13]!))),
  trendSteady: trend(weeks(2, 2, 2)),
  trendNone: trend(weeks(1, 2, 0)),
  trendFew: trend(tooFew(5, 2)),
  trendEmpty: trend(tooFew(0, 0)),
  trendLoading: trend(undefined),
  trendFailed: trend(new Refused('INTERNAL_SERVER_ERROR')),
  clientDelivered: client([owed('10', 'Solution design accepted', '2027-03-07', { delivered: { on: '2027-03-10', daysAfter: null, answerBy: '2027-03-24' } }), ...SALMA.filter((r) => r.taskId !== '10' && r.taskId !== '9')]),
  /** Their own side's milestone, which our side counts as delivered and which they weren't asked about: nothing is said, and nothing is asked. */
  clientOwn: client(SALMA.map((r) => (r.relation === 'owes' && r.taskId === '35' ? { ...r, overdue: false, delivered: { on: null, daysAfter: null, answerBy: null } } : r))),
  clientHow: client([owes('21', 'Anonymised test data from the client', '2027-05-23', { agreed: true })], [['Say how sure you are: Anonymised test data from the client', 'تحديد مدى الثقة: Anonymised test data from the client']]),
  /** One of theirs is due on a Saturday in a clause they can read. */
  clientDayOff: client([...SALMA, owes('18', 'Production environment ready', '2027-05-13', { off: { on: '2027-05-15', by: '2027-05-13', holiday: false } })]),
  clientWhen: client(SALMA, [/^(Give the team a date|إبلاغ الفريق بموعد الإنجاز): /]),
  loading: all({ over: { 'commitments.list': undefined } }),
  failed: all({ over: { 'commitments.list': new Refused('INTERNAL_SERVER_ERROR') } }),
  empty: commitments({ plan: { tasks: [], links: [] } }),
  emptyFinished: commitments({ plan: { tasks: [], links: [] }, over: { 'projects.list': archived } }),
  hidden: commitments({ reader: 'salma', over: { 'projects.list': observer } }),
};

export default stories;
