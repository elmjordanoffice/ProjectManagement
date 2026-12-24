import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { habitsFor, type ReviewFact, type ReviewFacts } from '@almodeer/domain';
import Review from '../../../app/app/(app)/today/review/[id]';
import Reviews from '../../../app/app/(app)/today/review/index';
import developer from '../answers/p1-mine.json';
import manager from '../answers/p1-today.json';
import { Refused, served, type Answers } from '../served';

type One = AppRouterOutputs['privateReview']['get'];
type Listed = AppRouterOutputs['privateReview']['list'][number];

/** The two reviews the demo project's manager holds on 10 March 2027, as the server prepares them, and what they become. */
const task = (id: string, name: string, eventOn: string, over: Partial<ReviewFact> = {}): ReviewFact => ({ id, kind: 'overdue_no_sign', record: { kind: 'task', id: name, name }, signOn: null, eventOn, ...over });
const DESIGN = 'Solution design accepted';

const facts: ReviewFacts = {
  milestone: { taskId: DESIGN, name: DESIGN, occasion: 'passed', on: '2027-03-07', due: '2027-03-07' },
  from: '2027-01-21',
  to: '2027-03-07',
  early: [],
  late: [
    task('F1', 'UX design and clickable prototype', '2027-02-10', { kind: 'low_checkin', signOn: '2027-03-04', confidence: 'at_risk' }),
    task('F2', 'Write the solution design document', '2027-02-14'),
    task('F3', 'Set up development and test environments', '2027-02-21'),
    task('F4', 'Client review of the design', '2027-02-28', { party: true }),
    task('F5', DESIGN, '2027-03-07', { kind: 'contract_date_missed', party: true }),
  ],
  decisions: [{ id: 'd1', question: 'How do we run the client’s design review?', decidedOn: '2027-02-24', lookBackOn: '2027-03-10', outcome: null, outcomeOn: null }],
  lastHabit: null,
};

const review = (over: Partial<One> = {}, of: ReviewFacts = facts): One => ({
  id: 'design',
  milestoneTaskId: of.milestone.taskId,
  milestone: of.milestone.name,
  occasion: of.milestone.occasion,
  milestoneOn: of.milestone.on,
  milestoneDue: of.milestone.due ?? null,
  preparedOn: '2027-03-10',
  read: true,
  projectId: 'qpp',
  periodFrom: of.from,
  periodTo: of.to,
  facts: of,
  habitsOffered: habitsFor(of),
  habitKey: null,
  habitOwn: null,
  ownWords: null,
  archived: false,
  suggestOffered: of.late.length + of.decisions.length > 0,
  suggestion: null,
  onProject: true,
  milestoneOpen: of.milestone.occasion === 'passed',
  today: '2027-03-10',
  ...over,
});

const kickoff = review({ id: 'kickoff', preparedOn: '2027-01-21' }, { milestone: { taskId: 'kickoff', name: 'Project kick-off', occasion: 'done', on: '2027-01-21', due: '2027-01-17' }, from: '2027-01-10', to: '2027-01-21', early: [], late: [], decisions: [], lastHabit: null });
const listed = ({ id, milestoneTaskId, milestone, occasion, milestoneOn, milestoneDue, preparedOn, read }: One): Listed => ({ id, milestoneTaskId, milestone, occasion, milestoneOn, milestoneDue, preparedOn, read });

/** A review as it is read again after each press. */
function living(first: One, over: Answers = {}): Answers {
  let one = first;
  return {
    ...manager,
    'privateReview.get': () => one,
    'privateReview.list': [listed(review()), listed(kickoff)],
    'privateReview.save': ({ habitKey, habitOwn, ownWords, suggested }: AppRouterInputs['privateReview']['save']) => {
      one = { ...one, habitKey, habitOwn: suggested ? (one.suggestion?.habit ?? null) : habitOwn, ownWords };
      return { ok: true };
    },
    'privateReview.suggestHabit': () => {
      one = { ...one, suggestion: suggested };
      return { state: 'waiting' };
    },
    ...over,
  };
}

const suggested: One['suggestion'] = {
  state: 'done',
  habit: 'Ask the client for word a week before each of their reviews ends.',
  reasoning: 'The client’s review of the design passed its date with no word asked for, and the acceptance waited behind it.',
  facts: [
    { ref: 'F4', section: 'late', name: 'Client review of the design' },
    { ref: 'F5', section: 'late', name: DESIGN },
  ],
  fixed: 'ask_before_review_ends',
  handWritten: true,
};

/** April's review: a risk raised in time, word asked for, a slip decided late, and the habit chosen in March. */
const april: ReviewFacts = {
  milestone: { taskId: 'integration', name: 'Integration complete', occasion: 'done', on: '2027-04-27', due: '2027-04-30' },
  from: '2027-03-07',
  to: '2027-04-27',
  early: [
    { id: 'F1', kind: 'risk_before', record: { kind: 'issue', id: 'i1', name: 'The sandbox of the payment gateway is not ready' }, signOn: '2027-03-11', eventOn: '2027-04-04' },
    task('F2', 'National identity sign-in connected', '2027-04-18', { kind: 'asked_before', signOn: '2027-04-01', party: true }),
  ],
  late: [task('F3', 'Client review of the test plan', '2027-04-11', { party: true }), { id: 'F4', kind: 'late_slip', record: { kind: 'decision', id: 'd2', name: 'Move the load test by a week?' }, signOn: '2027-04-15', eventOn: '2027-04-20' }],
  decisions: [
    { id: 'd1', question: 'How do we run the client’s design review?', decidedOn: '2027-03-09', lookBackOn: '2027-03-23', outcome: 'One meeting with everybody took a day. The written rounds before it had taken three weeks.', outcomeOn: '2027-03-24' },
    { id: 'd2', question: 'Move the load test by a week?', decidedOn: '2027-04-15', lookBackOn: '2027-05-10', outcome: null, outcomeOn: null },
  ],
  lastHabit: { key: 'ask_before_review_ends', own: null, bearing: ['F3'] },
};

const many: ReviewFacts = {
  ...facts,
  late: [
    ...Array.from({ length: 11 }, (_, i) => task(`G${i}`, ['Booking screens', 'Queue rules for the health centres', 'SMS notifications', 'Data migration rehearsal', 'Security scan', 'Kiosk screens', 'Reports for the ministry', 'Arabic content', 'Training plan', 'Pilot site survey', 'Load test'][i]!, `2027-02-${String(i + 2).padStart(2, '0')}`)),
    ...facts.late,
  ],
};

const at = (answers: Answers, id = 'design') => served({ at: `/today/review/${id}`, params: { id }, answers }, Review);
const none = (over: Answers) => served({ at: '/today/review', answers: { ...manager, 'privateReview.list': [], ...over } }, Reviews);

export default {
  passed: at(living(review())),
  saved: at(living(review({ ownWords: 'I waited for the whole document before I booked the client’s review. Next time I book it with the first draft.', habitKey: 'ask_before_review_ends' }))),
  last: at(living(review({ id: 'april', today: '2027-04-28', milestoneOpen: false }, april)), 'april'),
  late: at(living(kickoff), 'kickoff'),
  many: at(living(review({}, many))),
  waiting: at(living(review({ suggestion: { ...suggested!, state: 'waiting', habit: null, reasoning: null, facts: [] } }))),
  suggested: at(living(review({ suggestion: suggested }))),
  dropped: at(living(review({ suggestion: { ...suggested!, state: 'dropped', habit: null, reasoning: null, facts: [] } }))),
  own: at(living(review({ habitOwn: 'Ask the client for its review dates in writing.' }))),
  notsaved: at(living(review(), { 'privateReview.save': new Refused('INTERNAL_SERVER_ERROR', 500) })),
  archived: at(living(review({ archived: true, onProject: false, suggestOffered: false }))),
  none: none({ 'privateReview.next': { name: 'Project kick-off', on: '2027-03-17', from: '2027-03-01', today: '2027-03-10' } }),
  nobody: served({ at: '/today/review', answers: { ...developer, 'privateReview.list': [] } }, Reviews),
  loading: at({ ...manager }),
  failed: at(living(review(), { 'privateReview.get': new Refused('INTERNAL_SERVER_ERROR', 500) })),
};
