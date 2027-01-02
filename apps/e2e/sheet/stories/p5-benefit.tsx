import { BenefitView, type BenefitOpen } from '@/benefits/BenefitView';
import { BenefitWaiting } from '@/benefits/BenefitWaiting';
import type { BenefitActs, BenefitSeen } from '@/benefits/contract';
import { benefit, CALLS, entryOf, historyOf, PEOPLE, SOONER, TODAY, type BenefitGiven } from '@/benefits/test/qamar';
import { keptKey } from '@/lib/kept';
import { verdictsOffered } from '@almodeer/domain';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** One benefit in each of its states, and what opens beside it. */

const facts = manager(() => ({ here: { space: 'plan', page: 'scope' } }));
const none = async () => {};
const ACTS: BenefitActs = { did: (_words, back) => () => void back(), record: none, setMeasure: none, judge: none, change: none, setAside: none, excuse: async () => none, ask: none };
const page = (behind: React.ReactNode) => whole({ facts, behind });

const SET = ['unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom'] as const;
const CLAUSE = { documentId: 'c1', passageId: 'p1', documentTitle: 'Contract', page: 4, clause: '2.3', quote: 'The app shall reduce calls to clinics asking for results to 1,500 a month within six months of go-live.', text: 'The app shall reduce calls to clinics asking for results to 1,500 a month within six months of go-live.', language: 'en' as const };

function seen(of: BenefitGiven, more: Partial<BenefitSeen> = {}, today = TODAY): BenefitSeen {
  const row = benefit(of, today);
  return {
    today,
    manages: true,
    archivedOn: null,
    benefit: row,
    verdictBy: row.verdict ? 'Hana Aziz' : null,
    offered: verdictsOffered({ measure: row.measure, targetDate: row.targetDate, startedOn: row.startedOn, values: [], verdict: row.verdict }, today),
    measureSet: row.measureReady ? SET.filter((field) => row.measure[field] !== undefined).map((field) => ({ field, on: '2026-10-20', by: 'Hana Aziz' })) : [],
    history: historyOf(of),
    milestones: [{ id: 'go-live', name: 'Go-live', deadline: '2026-11-03' }, { id: 'staff', name: 'Staff trained', deadline: null }],
    entry: entryOf(of),
    written: [],
    owner: row.owner ? (PEOPLE.find(({ id }) => id === row.owner!.id) ?? null) : null,
    answerers: PEOPLE,
    gap: null,
    excused: null,
    letterKept: keptKey('layla', 'none', `letter.benefit.${row.id}`),
    liveBy: null,
    ...more,
  };
}
const show = (of: BenefitGiven, more: Partial<BenefitSeen> = {}, opens: BenefitOpen | null = null, today = TODAY) => page(<BenefitView seen={seen(of, more, today)} acts={ACTS} opens={opens} />);

const later: Partial<BenefitGiven> = { startedOn: null, values: [] };
const waits = { ...CALLS, values: CALLS.values!.slice(0, 3) };
const short = { ...CALLS, verdict: { verdict: 'not_realised' as const, on: TODAY, reason: null } };
const LONG = 'المراجعون الذين يحجزون مواعيدهم بأنفسهم من التطبيق بدل الاتصال بمركز الخدمة أو الحضور إلى مكتب الاستقبال في العيادة قبل يوم كامل من الموعد.';
const monthEnd = (i: number) => new Date(Date.UTC(2024, 7 + i, 0)).toISOString().slice(0, 10);
const long = { ...CALLS, before: ['2024-06-30', '4200.00'] as [string, string], startedOn: '2024-07-04', values: Array.from({ length: 31 }, (_, i): [string, string] => [monthEnd(i + 1), String(4100 - i * 55)]) };
const corrected = historyOf(CALLS).flatMap((row) => {
  if (row.type !== 'value' || row.for !== '2027-01-31') return [row];
  const was = { ...row, id: 'was', value: '2900.00', replaced: true };
  return [{ ...row, id: 'now', at: '2027-02-09T09:00:00.000Z', on: '2027-02-09', by: 'Hana Aziz', reason: 'The first count left out two clinics.', replaces: { id: 'was', value: '2900.00' } } as unknown as typeof row, was];
});
const unset: BenefitGiven = { id: 'B4', title: 'Fewer missed appointments.', owner: null, start: null, startedOn: null, measure: {}, words: { measure: 'Appointments missed without notice, a month.', target: 'A third fewer by the end of 2027', startingValue: 'About 900 a month' }, targetDate: '2027-12-31' };
const begun: BenefitGiven = { ...unset, owner: 'omar', start: { kind: 'go_live' }, words: {}, targetDate: null, measure: { unit: '% of bookings', better: 'up', decimals: 0, targetValue: 60, measureFrom: { milestone: 'go-live' } } };
const gap = { check: 'benefit_incomplete', key: 'entry:B4', variant: 'owner', target: { kind: 'entry', id: 'B4', entryKind: 'benefit' }, register: 'benefits' } as never;
const excused = { ...(gap as object), answer: { by: 'Hana Aziz', on: '2027-03-01', reason: 'The clinics answer for it together.' } } as never;

const stories: Stories = {
  short: show({ ...CALLS, restsOn: ['Lab results app', 'Clinic training'] }, { written: [CLAUSE] }),
  marked: show(short),
  due: show(waits),
  realised: show(SOONER),
  met: show({ ...SOONER, verdict: null }, { offered: ['realised', 'not_realised', 'stopped'] }),
  ready: show({ ...SOONER, verdict: null, values: [...SOONER.values!, ['2027-02-28', '1.70']] }, { offered: ['realised', 'not_realised', 'stopped'] }),
  missed: show({ ...CALLS, targetDate: '2027-02-28' }),
  /** Its target's date came and nobody recorded that month: the last value says no more than its own month. */
  awaited: show(CALLS, {}, null, '2027-05-03'),
  before: show({ ...CALLS, ...later }, { liveBy: { on: '2027-08-31', from: 'contract' } }),
  'before-unset': show({ ...unset, owner: 'omar', start: { kind: 'go_live' }, targetDate: null, words: { measure: 'Appointments missed without notice, a month.' } }, { liveBy: { on: '2027-08-31', from: 'contract' } }),
  undated: show({ ...CALLS, ...later, start: { kind: 'go_live', undated: true } }),
  unset: show(unset, { gap }),
  /** All but how often is set. */
  begun: show(begun, { measureSet: SET.filter((field) => begun.measure![field] !== undefined).map((field) => ({ field, on: TODAY, by: 'Hana Aziz' })), liveBy: { on: '2027-08-31', from: 'contract' } }),
  'begun-read': show({ ...begun, canRecord: false }, { manages: false, offered: [], measureSet: [] }),
  excused: show(unset, { excused }),
  'set-again': show(CALLS, { measureSet: SET.map((field) => ({ field, on: field === 'valuesFrom' || field === 'targetValue' ? TODAY : '2026-10-20', by: field === 'targetValue' ? 'Layla Haddad' : 'Hana Aziz' })) }),
  early: show({ ...CALLS, values: CALLS.values!.slice(0, 2), before: null }),
  novalue: show({ ...CALLS, values: [], before: null, startedOn: '2027-02-20', start: { kind: 'date', date: '2027-02-20' } }),
  corrected: show(CALLS, { history: corrected }),
  years: show(long),
  long: show({ ...CALLS, title: LONG, words: { measure: LONG, target: LONG }, measure: { ...CALLS.measure, unit: 'مكالمة شهريًا', valuesFrom: LONG } }, { entry: entryOf(CALLS, { description: LONG }) }),
  reader: show({ ...CALLS, canRecord: false, sharing: 'external_safe' }, { manages: false, offered: [] }),
  owner: show({ ...waits, owner: 'omar' }, { manages: false, owner: { ...PEOPLE[1]!, me: true } }),
  archived: show(waits, { archivedOn: '2027-03-05' }),
  record: show(waits, {}, { is: 'record', of: { correcting: false, kind: 'value', for: '2027-02-28' } }),
  correct: show(CALLS, {}, { is: 'record', of: { correcting: true } }),
  measure: show(CALLS, {}, { is: 'measure' }),
  change: show(CALLS, {}, { is: 'change' }),
  judge: show(CALLS, {}, { is: 'judge', verdict: 'not_realised' }),
  aside: show(CALLS, {}, { is: 'aside' }),
  loading: page(<BenefitWaiting failed={null} onRetry={() => {}} />),
  failed: page(<BenefitWaiting failed={new Error('offline')} onRetry={() => {}} />),
  gone: page(<BenefitWaiting failed={null} gone onRetry={() => {}} />),
  refused: page(<BenefitWaiting failed={null} gone lists={false} onRetry={() => {}} />),
};
export default stories;
