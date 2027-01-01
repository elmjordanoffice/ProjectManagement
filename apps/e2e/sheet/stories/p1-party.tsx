import type { Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import captured from '../answers/p1-party.json';
import { Refused, served, type Answers } from '../served';

type Matters = AppRouterOutputs['matters']['list'];
type Between = AppRouterOutputs['commitments']['between'];
type Said = Answers & { 'matters.list': Matters; 'commitments.between': Between; 'status.finishes': AppRouterOutputs['status']['finishes'] };

/** What the demo project's server said to the client's and the vendor's representatives on 10 March 2027. */
const { salma, rami } = captured as unknown as { salma: Said; rami: Said };

const day = (said: Said, over: Answers = {}) => served({ at: '/today', answers: { ...said, ...over } }, Today);

/** The project as it is read again after each answer. */
function living(said: Said, matters: Matter[], between: Partial<Between> = {}): Answers {
  let open = matters;
  let sides: Between = { ...said['commitments.between'], ...between };
  const word = ({ taskId, ...given }: { taskId: string; confidence?: string; expectedOn?: string; percent?: number | null }) => {
    open = open.filter((m) => m.key !== `own:${taskId}`);
    sides = {
      ...sides,
      youOwe: sides.youOwe.map((p) =>
        p.taskId === taskId
          ? { ...p, percentComplete: given.percent ?? p.percentComplete, kept: given.percent === 100, owners: p.owners.map((o) => ({ ...o, checkedOn: sides.today, confidence: (given.confidence ?? 'will_miss') as typeof o.confidence, expectedOn: given.expectedOn ?? null })) }
          : p,
      ),
    };
    return { checkinId: 'c1', taskVersion: 2 };
  };
  return {
    'matters.list': () => ({ ...said['matters.list'], matters: open }),
    'commitments.between': () => sides,
    'commitments.checkIn': word,
    'commitments.expectLanding': word,
    'acceptance.answer': ({ id }: { id: string }) => {
      open = open.filter((m) => m.key !== `answer:${id}`);
      return { version: 2 };
    },
    'matters.putOff': ({ parts, until }: { parts: string[]; until: string | null }) => {
      open = until ? open.filter((m) => !m.parts.every((p) => parts.includes(p))) : matters;
      return { ok: true };
    },
  };
}

const { 'commitments.between': both } = salma;
const [review, data] = both.youOwe as [Between['youOwe'][number], Between['youOwe'][number]];
/** Once the design has reached the client, nothing on their side waits for it. */
const DELIVERED: Partial<Between> = { today: '2027-03-21', youOwe: [{ ...review, due: '2027-04-01', agreed: false, waitsToStart: false, needs: 0 }, data] };
const answer = (id: string, taskName: string, over: Partial<Extract<Matter, { kind: 'answer' }>['delivery']> = {}): Matter => {
  const delivery = { id, taskId: `t-${id}`, taskName, round: 1, deliveredOn: '2027-03-18', reviewDue: '2027-04-01', version: 1, things: ['Solution design document'], reviewDays: 10, silenceAccepts: true, ...over };
  return { kind: 'answer', key: `answer:${id}`, parts: [`answer:${id}:${delivery.round}`], state: delivery.reviewDue !== null && delivery.reviewDue < '2027-03-21' ? 'late' : 'open', on: delivery.reviewDue, delivery };
};
const later = (said: Said): Said => ({ ...said, 'matters.list': { ...said['matters.list'], today: '2027-03-21' } });
const LATE = { ...review, due: '2027-03-04', waitsToStart: false, needs: 0, overdue: true, percentComplete: 30, agreed: false };
const OWN = { kind: 'own', key: `own:${review.taskId}`, parts: [`own:${review.taskId}`], state: 'late', on: LATE.due, askedBy: null, askedOn: null, commitment: { taskId: review.taskId, name: review.name, due: LATE.due } } as unknown as Matter;

/** Today for the client's and the vendor's representatives, on what the demo project's server says. */
export default {
  client: day(salma, living(salma, [])),
  /** The contract's facts aren't confirmed yet, so nobody knows its days: what she last said stands there. */
  said: day(salma, living(salma, [], { terms: [] })),
  unsaid: day(salma, living(salma, [], { terms: [], youOwe: [{ ...review, owners: review.owners.map((o) => ({ ...o, checkedOn: null, confidence: null })) }, data] })),
  delivery: day(later(salma), living(later(salma), [answer('d1', 'Solution design accepted')], DELIVERED)),
  deliveries: day(later(salma), living(later(salma), [answer('d1', 'Solution design accepted', { silenceAccepts: false, round: 2, reviewDue: '2027-03-18', deliveredOn: '2027-03-04' }), answer('d2', 'UX design and clickable prototype for the patient and the clinic’s own staff', { reviewDue: null, things: [], reviewDays: null })], DELIVERED)),
  /** A morning with all three: a delivery whose review has ended, one to answer, and late work of her own, which comes last wherever the server has it. */
  morning: day(
    later(salma),
    living(later(salma), [OWN, answer('d1', 'Solution design accepted', { silenceAccepts: false, round: 2, reviewDue: '2027-03-18', deliveredOn: '2027-03-04' }), answer('d2', 'UX design and clickable prototype', { reviewDue: '2027-04-01', things: ['Clickable prototype'] })], { ...DELIVERED, youOwe: [LATE, data] }),
  ),
  /** Asked for an answer that is due in two weeks: the line of what each owes says the day it was delivered, and her review waits for nothing any more. */
  delivered: day(salma, living(salma, [answer('d1', 'Solution design accepted', { deliveredOn: '2027-03-10', reviewDue: '2027-03-24' })], { youOwe: [{ ...review, waitsToStart: false, needs: 0, freed: 'delivered' }, data], youAreOwed: both.youAreOwed.map((p) => (p.name === 'Solution design accepted' ? { ...p, needsYou: false, delivered: { on: '2027-03-10', daysAfter: 3, answerBy: '2027-03-24' } } : p)) })),
  /** No manager tied the milestone to a deliverable: the page says so in its own words, and never that it is accepted. */
  untied: day(salma, living(salma, [answer('d1', 'Solution design accepted', { deliveredOn: '2027-03-10', reviewDue: '2027-03-24', things: [] })])),
  late: day(salma, living(salma, [OWN], { youOwe: [LATE, data] })),
  vendor: day(rami, living(rami, [])),
  /** The annex that gives their day isn't shared with their side: the working day it is due is all they read, and nothing says that the contract gives it. */
  vendorAlone: day(rami, { ...living(rami, [], { youOwe: rami['commitments.between'].youOwe.map(({ off: _off, ...piece }) => piece) }), 'projects.documents': [] }),
  next: day(salma, living(salma, [], { youOwe: [{ ...review, kept: true, doneOn: '2027-03-02', waitsToStart: false, needs: 0 }, data] })),
  done: day(salma, living(salma, [], { youOwe: both.youOwe.map((p) => ({ ...p, kept: true, doneOn: '2027-03-02', waitsToStart: false, needs: 0 })) })),
  // Finished: what came when, where go-live came after its date.
  live: day(salma, {
    ...living(salma, [], { youOwe: [], youAreOwed: [both.youAreOwed[0]!, { ...both.youAreOwed[1]!, name: 'Go-live', due: '2027-02-20', kept: true, doneOn: '2027-03-04', needsYou: false }] }),
    'status.finishes': salma['status.finishes'].map((finish, i) => (i ? finish : { ...finish, contract: '2027-02-20', live: { on: '2027-03-04', done: true } })),
  }),
  nothing: day(rami, { ...living(rami, [], { youOwe: [] }), 'projects.documents': [] }),
  undated: day(salma, living(salma, [], { youOwe: [{ ...review, due: null, needs: 0 }, data], youAreOwed: both.youAreOwed.map((p, i) => (i === 3 ? { ...p, due: null } : p)) })),
  /** One of them is due on a Saturday in the contract. */
  many: day(salma, living(salma, [], { youAreOwed: [...both.youAreOwed, ...both.youAreOwed.slice(1).map((p, i) => ({ ...p, taskId: `x${i}`, name: `${p.name}, for the second hospital and its three clinics`, otherDue: null, ...(i === 1 ? { due: '2027-06-10', off: { on: '2027-06-12', by: '2027-06-10', holiday: false } } : { due: `2027-${String(5 + i).padStart(2, '0')}-12` }) }))] })),
  failed: day(salma, { 'commitments.between': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  parts: day(salma, { ...living(salma, []), 'projects.documents': new Refused('INTERNAL_SERVER_ERROR', 500), 'projects.people': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  loading: day(salma, { 'commitments.between': undefined }),
};
