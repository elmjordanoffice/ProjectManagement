import type { ReadinessItem } from '@almodeer/domain';
import type { StagesActs, StagesSeen } from '@/stages/contract';
import { StagesView, type StagesViewProps } from '@/stages/StagesView';
import { StagesWaiting } from '@/stages/StagesWaiting';
import { checksOf, DONE, markBy, pack, packsOf, seenOf, START } from '@/stages/test/portal';
import type { Stories } from '../story';
import { manager, whole } from './frame';

/** Stages in each of its states: each stage's list, a check being marked, and whoever is given the path alone. */

const facts = manager(() => ({ here: { space: 'report', page: 'stages' } }));
const page = (behind: React.ReactNode) => whole({ facts, behind });
const none = async () => {};
const ACTS: StagesActs = { did: (_words, back) => () => void back(), mark: none, clear: none, move: async () => none, prepare: none, retry: () => {} };
const show = (more: Partial<StagesSeen> = {}, { stage, check }: { stage?: StagesViewProps['shows']; check?: StagesViewProps['opens'] } = {}) => page(<StagesView seen={seenOf(more)} acts={ACTS} shows={stage} opens={check} />);

const BY = 'Hana Aziz';
const READY = [markBy('commitmentsTracked', 'ready', 'Reviewed in every weekly meeting since January.', '2027-02-14', BY)];
const LONG = 'The steering committee agreed that this project keeps no separate register of its own, because the programme office already keeps one for all of its projects and reviews it every second Sunday with the client.';
const sprint = (key: string, status: ReadinessItem['status'], reason: ReadinessItem['reason'], count: number | null = null, release: string | null = null): ReadinessItem => ({ key, status, auto: true, reason, count, plan: null, release, note: null });
const closed = { ...DONE, acceptances: { recorded: 5, waiting: 0 }, payments: { due: 5, sent: 4 } };

const stories: Stories = {
  start: show(),
  planning: show({}, { stage: 'planning' }),
  'delivering-ahead': show({ checks: checksOf(START, { marks: READY }) }, { stage: 'executing' }),
  along: show({}, { stage: 'monitoring' }),
  why: show({}, { stage: 'monitoring', check: { key: 'earlyWarning', as: 'ready' } }),
  out: show({}, { check: { key: 'gapsRaised', as: 'not_applicable' } }),
  marked: show({ checks: checksOf(START, { marks: [markBy('gapsRaised', 'not_applicable', 'The client answered them all at the kickoff.')] }) }),
  ready: show({ checks: checksOf(DONE) }),
  'ready-other': show({ checks: checksOf(DONE, { canMove: false }) }),
  one: show({ checks: checksOf({ ...DONE, sponsorNamed: false }) }),
  closing: show({ stage: 'closing', checks: checksOf(closed) }),
  'closing-ahead': show({ stage: 'executing', checks: checksOf(closed) }, { stage: 'closing' }),
  passed: show({ stage: 'closing', checks: checksOf(closed, { stagesLeft: [{ stage: 'initiating', on: '2027-01-12' }, { stage: 'planning', on: '2027-02-03' }] }) }),
  sent: show({ stage: 'closing', checks: checksOf({ ...closed, handover: { owed: 1, prepared: 1, answered: [] } }), packs: packsOf([pack({ state: 'sent', sentOn: '2027-03-10' })]) }),
  accepted: show({
    stage: 'closing',
    checks: checksOf({ ...closed, payments: { due: 5, sent: 5 }, handover: { owed: 1, prepared: 1, answered: [{ party: 'Qamar Health Cluster', on: '2027-03-08', via: 'app' }] } }, { marks: [markBy('lessons', 'ready', 'Written with the team on Sunday.', '2027-03-09', BY)] }),
    packs: packsOf([pack({ number: 2, state: 'accepted', sentOn: '2027-03-01', outcomeOn: '2027-03-08', outcomeBy: 'Salma Rahman' }), pack({ id: 'p0', state: 'returned', outcomeOn: '2027-02-24', reason: 'The user guide has no Arabic edition.' })]),
  }),
  parties: show({
    stage: 'closing',
    checks: checksOf({ ...closed, handover: { owed: 2, prepared: 1, answered: [] } }),
    packs: packsOf([pack({ number: 2, state: 'returned', outcomeOn: '2027-03-09', reason: 'The user guide has no Arabic edition.' }), pack({ id: 'p0' })], { parties: [{ id: 'qamar', name: 'Qamar Health Cluster' }, { id: 'noor', name: 'مؤسسة نور للرعاية الصحية' }] }),
  }),
  nobody: show({ stage: 'closing', checks: checksOf({ ...closed, handover: { owed: 0, prepared: 0, answered: [] } }), packs: packsOf([], { parties: [] }) }),
  'packs-unread': show({ stage: 'closing', checks: checksOf(closed), packs: 'unread' }),
  sprints: show({ stage: 'planning', checks: checksOf(START, { more: { initiating: [sprint('productOwnerNamed', 'missing', 'product_owner_missing')], planning: [sprint('doneDefined', 'ready', 'done_defined', 4), sprint('firstReleaseEstimated', 'missing', 'release_unestimated', 3, '1')] } }) }),
  long: show({ stage: 'executing', checks: checksOf(START, { marks: [markBy('commitmentsTracked', 'ready', LONG, '2026-12-14', 'Abdulrahman Al-Mansour'), markBy('reportsOnTime', 'not_applicable', LONG)] }) }),
  team: show({ checks: checksOf(START, { canMark: false, canMove: false }), packs: null }),
  delivering: show({ stage: 'executing' }),
  unbegun: show({ checks: checksOf(START, { begun: 0 }) }),
  'lead-mark': show({ stage: 'closing', checks: checksOf({ ...closed, payments: { due: 5, sent: 5 }, handover: { owed: 1, prepared: 1, answered: [{ party: 'Qamar Health Cluster', on: '2027-03-08', via: 'app' }] } }) }, { check: { key: 'lessons', as: 'ready' } }),
  comanager: show({ checks: checksOf(START, { canMove: false }) }),
  client: show({ stage: 'planning', checks: null, packs: null }),
  archived: show({ stage: 'closing', archivedOn: '2027-03-05', checks: checksOf(closed, { marks: READY }), packs: packsOf([pack({ state: 'sent', sentOn: '2027-03-01' })], { canPrepare: false }) }),
  unread: show({ checks: 'unread', packs: null }),
  loading: page(<StagesWaiting failed={null} onRetry={() => {}} />),
  failed: page(<StagesWaiting failed={new TypeError('Failed to fetch')} onRetry={() => {}} />),
};

export default stories;
