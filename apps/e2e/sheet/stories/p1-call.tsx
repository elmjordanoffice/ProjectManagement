import type { CallBrief, CallOwed, CallTopics } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import BriefPage from '../../../app/app/(app)/today/brief/[id]';
import captured from '../answers/p1-call.json';
import manager from '../answers/p1-today.json';
import { Refused, served, type Answers } from '../served';

type Meeting = AppRouterOutputs['briefs']['get'];

/** What the demo project's server said to its manager on 10 March 2027: the brief for a call with the client, and a meeting's. */
const today = manager as unknown as Answers & { 'briefs.forCall': CallBrief };
const said = captured as unknown as { 'briefs.forCallAlone': CallTopics; 'briefs.get': Meeting; 'briefs.list': AppRouterOutputs['briefs']['list']; 'ask.offered': unknown };
const call = today['briefs.forCall'];
/** The contract gives the client ten working days to review, and a kept change brings its date back. */
const alone: CallTopics = {
  ...said['briefs.forCallAlone'],
  reviews: said['briefs.forCallAlone'].reviews.map((r) => ({ ...r, clause: '7.1' })),
  bringsBack: [{ scenarioId: 'early', name: 'Start the build during the design review', dates: { earliest: '2027-08-29', likely: '2027-11-10' } }],
};

/** The brief as it follows the call: a question that is answered leaves those still open, and what it settles moves with it. */
function onCall(start: CallBrief, over: Answers = {}): Answers {
  let now = start;
  let meetings: unknown[] = [];
  return {
    ...today,
    'ask.offered': said['ask.offered'],
    'briefs.forCall': () => now,
    'briefs.forCallAlone': alone,
    'briefs.list': () => meetings,
    'briefs.get': said['briefs.get'],
    'briefs.create': () => {
      meetings = said['briefs.list'].map((b) => ({ ...b, meetsOn: start.today }));
      return { id: said['briefs.get'].id, deputy: true };
    },
    'matters.answer': ({ key, answer, date, dependencies }: { key: string; answer: string; date: { taskId: string; on: string } | null; dependencies: { id: string }[] }) => {
      const q = now.questions.find((one) => one.key === key)!;
      now = {
        ...now,
        lastHeardOn: start.today,
        questions: now.questions.filter((one) => one !== q),
        answered: q.question ? [...now.answered, { questionId: q.question.id, text: q.text, answer, clauses: q.quotes }] : now.answered,
        weOwe: now.weOwe.map((o) => (o.id === date?.taskId ? { ...o, on: date.on, other: null } : o)),
        theyOwe: now.theyOwe.filter((o) => !dependencies.some((d) => d.id === o.id)),
      };
      return { sourceId: 's', documentId: 'd', findingsSettled: 1, dependenciesMet: 0, dated: null };
    },
    'matters.notYet': () => ({ ok: true }),
    ...over,
  };
}

const page = (answers: Answers, id = 'call', half?: 'table') => served({ at: `/today/brief/${id}`, params: { id, ...(half ? { half } : {}) }, answers }, BriefPage);
const [approval, dates] = call.questions;

const LONG = 'Integrate the appointment, prescription and test-result services with the hospital information system of every one of the seven branches and their laboratories';
/** The design was handed over today and the client was asked to answer it; a piece added since has no agreed day. */
const asked = { on: '2027-03-10', answerBy: '2027-03-24' };
const askedFor = <T extends CallOwed>(owed: readonly T[]): T[] => [
  ...owed.map((o) => (o.name === 'Solution design accepted' ? { ...o, asked } : o)),
  { ...owed[0]!, id: 'extra', name: 'Send the weekly figures', on: null, other: null, from: { kind: 'undated' } },
];
const handedOver: CallBrief = { ...call, weOwe: askedFor(call.weOwe) };
/** For the manager alone: that delivery, and one they were not asked about. */
const waiting: CallTopics['delivered'] = [
  { taskId: 'interfaces', name: 'Interface design', on: '2027-03-04', asked: null },
  { taskId: call.weOwe[0]!.id, name: call.weOwe[0]!.name, on: asked.on, asked },
];

/** The meeting's brief as the server gives it: with the questions the call asks as the answers to bring back. */
const meeting: Meeting = { ...said['briefs.get'], bringBack: { questions: call.questions, decisions: [] }, earliest: null };
const issues: Meeting['sections']['decisions'] = [
  { ref: 'D1', source: 'finding', findingId: 'f1', kind: 'contradiction', severity: 'high', title: 'Two dates for the testing release' },
  { ref: 'D2', source: 'finding', findingId: 'f2', kind: 'gap', severity: 'medium', title: 'Annex A is mentioned but is not here' },
];
/** What the contract asks of each side with no day of its own. */
const asks: Meeting['sheet']['asks'] = {
  ours: [{ id: 'o2', description: 'The Supplier reports on progress in writing.', dueRule: 'every month', clause: '6.2' }],
  theirs: [{ id: 'o1', description: 'The Client reviews each deliverable and answers in writing.', dueRule: 'within ten working days of delivery', clause: '7.1' }],
};
const full: Meeting = { ...meeting, sheet: { ...meeting.sheet, asks }, more: { ...meeting.more, waiting: 2 } };
/** The earliest day the plan has for the prototype, which is late. */
const prototypeOn = alone.reviews.flatMap((r) => r.after).find((late) => late.name.startsWith('UX design'))?.finish ?? null;
const byRule = (ref: string, rule: 'owed_late' | 'owed_at_risk' | 'they_block' | 'open_issue'): Meeting['topic'] => ({ by: 'rule', ref, rule, deputyFailed: false });
/** What the contract dates and is late, so the day may be said to them. */
const dated: Meeting = {
  ...full,
  sections: { ...full.sections, owe: full.sections.owe.map((i) => (i.source === 'commitment' && i.name === 'Solution design accepted' ? { ...i, delivered: null, overdue: true, reasons: ['overdue' as const] } : i)) },
  topic: byRule('O1', 'owed_late'),
  canChoose: false,
  deputyAvailable: false,
  earliest: '2027-04-04',
};
const NOTHING = { waiting: [], owe: [], theyOwe: [], decisions: [] };
const nobody: Meeting['sheet'] = { weOwe: [], theyOwe: [], asks: { ours: [], theirs: [] }, until: null };

const day = page(onCall(call));
/** Two were answered earlier today, on another device. */
const some = page(
  onCall({
    ...call,
    lastHeardOn: call.today,
    questions: call.questions.slice(2),
    answered: [
      { questionId: 'a1', text: approval!.text, answer: 'Yes, we have it', clauses: approval!.quotes },
      { questionId: 'a2', text: dates!.text, answer: '22 June (Annex B, B.2)', clauses: dates!.quotes },
    ],
    weOwe: call.weOwe.map((o) => (o.other ? { ...o, on: o.other.on, other: null, from: { kind: 'contract', source: 'Annex B, M4' } } : o)),
    theyOwe: call.theyOwe.slice(1),
  }),
);
const none = page(onCall({ ...call, questions: [] }));
const nothing = page(onCall({ ...call, questions: [], weOwe: [], theyOwe: [] }, { 'briefs.forCallAlone': { reviews: [], decisions: [], delivered: [], keyDate: null, bringsBack: [] } satisfies CallTopics }));
const handed = page(
  onCall(handedOver, { 'briefs.forCallAlone': { ...alone, reviews: [], bringsBack: [], delivered: waiting, keyDate: { ...alone.keyDate!, delivered: { on: '2027-03-09', daysAfter: 0, to: 'client' } } } satisfies CallTopics }),
);
/** Long names, a need that has passed, and a contract that says less. */
const long = page(
  onCall(
    {
      ...call,
      for: { ...call.for!, person: null },
      lastHeardOn: null,
      questions: call.questions.map((q) => (q.neededBy ? { ...q, neededBy: '2027-03-05', dependencies: q.dependencies.map((d) => ({ ...d, neededBy: '2027-03-05' })) } : { ...q, options: null, dated: null, text: q.dated ? `${LONG}: on which day?` : q.text })),
      weOwe: call.weOwe.map((o, i) => (i % 2 ? { ...o, name: LONG } : o)),
      theyOwe: call.theyOwe.map((o) => (o.kind === 'entry' ? { ...o, on: '2027-03-05' } : { ...o, on: '2028-01-20' })),
    },
    { 'briefs.forCallAlone': { ...alone, bringsBack: [], decisions: [], reviews: alone.reviews.map((r) => ({ ...r, clause: null, after: r.after.slice(0, 1).map((a) => ({ ...a, name: LONG })) })) } satisfies CallTopics },
  ),
);
const loading = page({ ...today, 'briefs.forCall': undefined });
const failed = page({ ...today, 'briefs.forCall': new Refused('INTERNAL_SERVER_ERROR') });

const met = (brief: Meeting | Refused | undefined, half?: 'table') => page({ ...today, 'briefs.get': brief, 'briefs.delete': { ok: true } }, meeting.id, half);
const other = met(full);
const table = met(full, 'table');
const owed = met({ ...full, sheet: { ...full.sheet, weOwe: askedFor(full.sheet.weOwe) } }, 'table');
const rule = met({ ...full, title: 'Steering committee', topic: byRule('W2', 'owed_late'), earliest: prototypeOn });
const late = met(dated);
const theirs = met({ ...full, topic: byRule('T2', 'they_block'), earliest: null });
const longTopic = met({ ...dated, sections: { ...dated.sections, owe: dated.sections.owe.map((i) => (i.source === 'commitment' && i.ref === 'O1' ? { ...i, name: LONG } : i)) } });
/** What Deputy chose was finished since. */
const settled = met({ ...full, topic: { by: 'deputy', state: 'chosen', ref: null, why: 'It is late.', opening: 'Shall we start here?', outOfDate: true, handWritten: false } });
const choosing = met({ ...full, topic: { by: 'deputy', state: 'working' }, canChoose: false });
/** With the team, whose own work comes first, each piece with its owner. */
const ofTeam: Meeting = {
  ...full,
  with: 'team',
  partyId: null,
  who: [],
  topic: byRule('W2', 'owed_late'),
  earliest: prototypeOn,
  bringBack: { questions: [], decisions: [] },
  sections: { ...full.sections, decisions: issues },
  sheet: {
    weOwe: meeting.sheet.theyOwe.slice(-1).map((o) => ({ ...o, owners: ['Salma Rahman'] })),
    theyOwe: meeting.sections.waiting.flatMap((i) => (i.source === 'commitment' && i.overdue ? [{ kind: 'task' as const, id: i.taskId, name: i.name, label: null, on: i.due, other: null, from: { kind: 'schedule' as const }, owners: i.owners }] : [])).sort((a, b) => a.on.localeCompare(b.on)),
    asks: { ours: [], theirs: [] },
    until: '2027-03-24',
  },
};
const team = met(ofTeam);
const teamTable = met(ofTeam, 'table');
/** With the sponsor, whose decisions are what to come back with. */
const sponsor = met({
  ...full,
  with: 'sponsor',
  partyId: null,
  who: ['Omar Saleh'],
  topic: byRule('D1', 'open_issue'),
  earliest: null,
  sections: { ...full.sections, theyOwe: [], decisions: issues },
  bringBack: { questions: [], decisions: [{ id: 'd1', question: 'Who pays for the second data centre?', decideBy: '2027-03-18' }, { id: 'd2', question: 'Do we train forty staff at once or in two groups?', decideBy: null }] },
});
const empty: Meeting = { ...full, topic: null, bringBack: { questions: [], decisions: [] }, sheet: nobody, sections: NOTHING, more: { waiting: 0, owe: 0, theyOwe: 0, decisions: 0 } };
const quiet = met(empty);
const quietTable = met(empty, 'table');
const gone = met(new Refused('NOT_FOUND', 404));
const coming = met(undefined);

export default { day, some, none, nothing, handed, long, loading, failed, other, table, owed, rule, late, theirs, longTopic, settled, choosing, team, teamTable, sponsor, quiet, quietTable, gone, coming };
