import type { ReactNode } from 'react';
import { BenefitsTable } from '@/benefits/BenefitsTable';
import { BenefitsView, type BenefitsOpen } from '@/benefits/BenefitsView';
import type { BenefitsActs, BenefitsSeen } from '@/benefits/contract';
import { benefit, CALLS, entryOf, PEOPLE, PRINTS, SOONER, THREE, TODAY } from '@/benefits/test/qamar';
import { ScopeWaiting, type ScopeViews } from '@/registers/scope/ScopeFrame';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** The project's benefits in each of their states, what opens beside them, and the full table. */

const facts = manager(() => ({ here: { space: 'plan', page: 'scope' } }));
const none = async () => {};
const back = async () => none;
const ACTS: BenefitsActs = { did: (_words, back) => () => void back(), record: none, add: async () => ({ id: 'b9', label: 'B4' }), change: none, confirm: none, setAside: none, excuse: back, exportLink: async () => ({ url: '' }) };
const views = (offered: ScopeViews['offered'] = ['deliverables', 'changes', 'benefits']): ScopeViews => ({ offered, view: 'benefits', onView: () => {} });
const SEEN: BenefitsSeen = { today: TODAY, manages: true, archivedOn: null, benefits: THREE, drafts: [], gaps: [], answerers: PEOPLE, liveBy: null };
const page = (behind: ReactNode) => whole({ facts, behind });
const show = (more: Partial<BenefitsSeen> = {}, opens: BenefitsOpen | null = null, offered?: ScopeViews['offered']) =>
  page(<BenefitsView seen={{ ...SEEN, ...more }} acts={ACTS} views={views(offered)} tableHref="/plan/scope?view=benefits&table=1" opens={opens} />);

const later = { startedOn: null, values: [] };
const waits = benefit({ ...CALLS, values: CALLS.values!.slice(0, 2) });
const LONG = 'المراجعون الذين يحجزون مواعيدهم بأنفسهم من التطبيق بدل الاتصال بمركز الخدمة أو الحضور إلى مكتب الاستقبال في العيادة قبل يوم كامل من الموعد.';
const DRAFTS = [
  entryOf({ ...CALLS, id: 'B4', title: 'Fewer missed appointments.', words: { measure: 'Appointments missed without notice, a month.', target: 'A third fewer by the end of 2027', startingValue: 'About 900 a month' } }, { state: 'draft', origin: 'deputy', number: null, label: null, why: 'The contract names missed appointments as the reason for the reminders.' }),
  entryOf({ ...CALLS, id: 'B5', title: 'Patients book without calling.', owner: null, words: { target: 'Half of all bookings by June 2027' } }, { state: 'draft', origin: 'contract', number: null, label: null }),
];
const gap = (id: string, variant: 'owner' | 'measure') => ({ check: 'benefit_incomplete', key: `entry:${id}`, variant, target: { kind: 'entry', id, entryKind: 'benefit' }, register: 'benefits' }) as never;
const bare = benefit({ id: 'B4', title: 'Fewer missed appointments.', owner: null, start: null, startedOn: null, measure: {}, words: { target: 'A third fewer by the end of 2027' }, targetDate: '2027-12-31' });
// As the contract gave them: what they are, and nothing yet of how they are measured.
const fresh = ['Patients book appointments without calling the clinic.', 'Patients see their test results and request prescription renewals in the portal.'].map((title, i) => benefit({ id: `B${i + 1}`, title, start: null, startedOn: null, before: null, targetDate: null, verdict: null, values: [], measure: {}, words: {} }));
const many = Array.from({ length: 13 }, (_, i) => benefit({ ...[CALLS, SOONER, PRINTS][i % 3]!, id: `B${i + 1}`, title: `${[CALLS, SOONER, PRINTS][i % 3]!.title.replace('.', '')} in area ${i + 1}.` }));
const missed = benefit({ ...CALLS, targetDate: '2027-02-28' });

const stories: Stories = {
  three: show(),
  list: show({ benefits: many }, { is: 'list' }),
  due: show({ benefits: [waits, ...THREE.slice(1)] }),
  record: show({ benefits: [waits, ...THREE.slice(1)] }, { is: 'record', id: 'B1', for: '2027-01-31' }),
  awaited: show({ today: '2027-05-03', benefits: [CALLS, SOONER, PRINTS].map((one) => benefit(one, '2027-05-03')) }),
  missed: show({ benefits: [missed, benefit({ ...PRINTS, verdict: { verdict: 'not_realised', on: '2027-03-02', reason: 'The clinics still print for the file.' } }), THREE[1]!] }),
  before: show({ benefits: [benefit({ ...CALLS, ...later }), benefit({ ...SOONER, ...later, before: null, verdict: null }), bare], liveBy: { on: '2027-08-31', from: 'contract' } }),
  live: show({ benefits: [benefit({ ...CALLS, ...later }), benefit({ ...SOONER, ...later, before: null, verdict: null })], liveBy: { on: '2027-08-31', from: 'contract' } }),
  fresh: show({ benefits: fresh }),
  /** The same before go-live, whose day is known. */
  'fresh-live': show({ benefits: fresh.map((one) => ({ ...one, start: { kind: 'go_live' as const } })), liveBy: { on: '2027-08-31', from: 'contract' } }),
  undated: show({ benefits: [benefit({ ...CALLS, ...later, start: { kind: 'go_live', undated: true } }), benefit({ ...SOONER, ...later, before: null, verdict: null, start: { kind: 'milestone', name: 'Staff trained' } })] }),
  empty: show({ benefits: [] }),
  drafts: show({ drafts: DRAFTS, gaps: [gap('B1', 'owner')] }),
  'only-drafts': show({ benefits: [], drafts: DRAFTS }),
  'drafts-open': show({ drafts: DRAFTS }, { is: 'drafts' }),
  gaps: show({ benefits: [...THREE, bare], gaps: [gap('B4', 'measure'), gap('B3', 'owner')] }),
  excuse: show({ benefits: [...THREE, bare], gaps: [gap('B4', 'measure')] }, { is: 'excuse', gap: gap('B4', 'measure') }),
  add: show({}, { is: 'add' }),
  many: show({ benefits: many }),
  long: show({ benefits: [benefit({ ...CALLS, title: LONG, words: { measure: LONG }, measure: { ...CALLS.measure, unit: 'مكالمة شهريًا' } }), ...THREE.slice(1)] }),
  reader: show({ manages: false, benefits: THREE.map((one) => ({ ...one, canRecord: false })) }, null, ['benefits']),
  archived: show({ archivedOn: '2027-03-05', benefits: [waits, ...THREE.slice(1)] }),
  table: page(<BenefitsTable seen={SEEN} acts={ACTS} back="/plan/scope?view=benefits" onOpen={() => {}} />),
  loading: page(<ScopeWaiting views={views()} failed={null} onRetry={() => {}} />),
  failed: page(<ScopeWaiting views={views()} failed={new Error('offline')} onRetry={() => {}} />),
};
export default stories;
