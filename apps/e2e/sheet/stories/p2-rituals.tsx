import type { FC } from 'react';
import { interpolate, sprintPageWords, type SprintPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import FlowRetroScreen from '@/flow/FlowRetro';
import { RetroScreen } from '@/rituals/Retro';
import { ReviewScreen } from '@/rituals/Review';
import flowing from '../answers/flow.json';
import captured from '../answers/sprint.json';
import { bare, Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Review = Out['sprintReview']['get'];
type Retro = Out['retrospective']['get'];

const base = captured as unknown as Answers & { 'projects.list': Out['projects']['list']; 'sprintReview.get': Review; 'retrospective.get': Retro };
const flow = flowing as unknown as Answers;
const wadi = { 'projects.list': base['projects.list'].filter((p) => p.code === 'WGR') };

const shown = (Screen: FC, at: string, answers: Answers, params: Record<string, string>) => (over: Answers = {}, press?: readonly Name[]): Story =>
  served({ at, params, answers: { ...answers, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <Screen />
      </Pressed>
    ) : (
      <Screen />
    ),
  );
const review = shown(ReviewScreen, '/run/sprint/[number]/review', { ...base, ...wadi }, { number: '3' });
const retro = shown(RetroScreen, '/run/sprint/[number]/retrospective', { ...base, ...wadi }, { number: '3' });
const flowRetro = shown(FlowRetroScreen, '/run/flow/retrospective/[number]', flow, { number: '1' });

const [en, ar] = [sprintPageWords('en', ''), sprintPageWords('ar', '')];
const its = (words: (w: SprintPageWords) => string): Name => [bare(words(en)), bare(words(ar))];
const more = (of: string) => its((w) => w.named(w.backlog.row.more, of));

const whole = base['sprintReview.get'];
const reviewed = (over: Partial<Review>) => ({ 'sprintReview.get': { ...whole, ...over } });
const [one, two, three, four] = whole.done;
const LONG = 'The pharmacists would like every query to say who asked it and when, because the second shift often answers what the first one asked and has nothing to go on';
const said: Review = {
  ...whole,
  figures: { ...whole.figures, accepted: 2, returned: 1, unanswered: 2 },
  can: { ...whole.can, record: true, answer: false, recordAnswer: true, toBacklog: true, toRequest: true },
  done: [
    { ...one!, answer: { ...one!.answer!, evidence: 'email', recordedBy: 'Layla Haddad' } },
    { ...two!, answer: { ...two!.answer!, outcome: 'returned', reason: 'The price of two boxes is wrong.' } },
    { ...three!, answer: null },
    { ...four!, answer: null, name: LONG },
    ...whole.done.slice(4),
  ],
  feedback: [
    ...whole.feedback,
    { id: 'b', line: LONG, from: whole.people.at(-1)!.id, became: 'item', taskId: 'x', changeId: null },
    { id: 'c', line: 'Send the pharmacist a message when a patient changes the branch.', from: whole.people.at(-1)!.id, became: 'request', taskId: null, changeId: 'x' },
  ],
};
const reads = { record: false, answer: false, recordAnswer: false, toBacklog: false, toRequest: false };

const kept = base['retrospective.get'];
const looked = (over: Partial<Retro>) => ({ 'retrospective.get': { ...kept, ...over } });
const [helped, held, tried] = [kept.lists.helped[0]!, kept.lists.held_back[0]!, kept.lists.try[0]!];
const full: Retro = {
  ...kept,
  counts: { helped: 3, held_back: 3, try: 3 },
  lists: {
    helped: [helped, { ...helped, id: 'h2', text: 'Trying each story on a pharmacist’s own phone.', yours: true }, { ...helped, id: 'h3', text: 'Two people on the payment step.' }],
    held_back: [{ ...held, yours: true }, { ...held, id: 'b2', text: LONG }, { ...held, id: 'b3', text: 'Three days without the test service.', became: { kind: 'lesson', id: 'x', sprint: null } }],
    try: [tried, { ...tried, id: 't2', text: 'Ask for the opening hours of every branch in one go.', yours: true }, { ...tried, id: 't3', text: 'Book the test service a week ahead.', became: { kind: 'task', id: 'x', sprint: 4 } }],
  },
  lastTries: [...kept.lastTries, { noteId: 'l2', text: 'Hold the review in the branch at Al Olaya.', state: 'done' }, { noteId: 'l3', text: 'Write the conditions together before planning.', state: 'not_done' }],
};

/** A note is removed and put back; the server fails the first time it is asked to put one back. */
const removing = (): Answers => {
  let [now, fails] = [full, true];
  return {
    'retrospective.get': () => now,
    'retrospective.removeNote': ({ noteId }: { noteId: string }) => {
      const { helped: h, held_back: b, try: t } = full.lists;
      const left = (notes: typeof h) => notes.filter(({ id }) => id !== noteId);
      now = { ...full, lists: { helped: left(h), held_back: left(b), try: left(t) } };
      return { ok: true };
    },
    'retrospective.putBackNote': () => {
      if (fails) {
        fails = false;
        return new Refused('INTERNAL_SERVER_ERROR');
      }
      now = full;
      return { ok: true };
    },
  };
};
const team = { record: false, add: true, convert: false };
const none = { helped: [], held_back: [], try: [] };
const { next: _next, people: _people, sprint: _sprint, ...ours } = kept;
const lessons = (notes: Retro['lists']['try']) => notes.map((n) => ({ ...n, becomes: n.becomes.filter((b) => b !== 'task') }));

const TASK: Name = [interpolate('Make it a task in {sprint}', { sprint: bare(en.sprint({ number: 4, name: null })) }), bare(ar.of('تحويلها إلى مهمة في {sprint}', { number: 4, name: null }))];

const stories: Stories = {
  review: review(),
  reviewSaid: review({ 'sprintReview.get': said }),
  reviewNew: review(reviewed({ review: null, feedback: [], figures: { ...whole.figures, accepted: 0, case: 'none_answered' }, done: whole.done.map((i) => ({ ...i, answer: null })) })),
  reviewOwner: review(reviewed({ can: { ...reads, answer: true }, done: whole.done.map((i, at) => (at < 2 ? i : { ...i, answer: null })) })),
  reviewReads: review(reviewed({ can: reads })),
  reviewWaits: review(reviewed({ can: reads, review: null, feedback: [], done: [], sprint: { ...whole.sprint, endsOn: '2027-03-11', offered: false }, figures: { ...whole.figures, done: 0, accepted: 0, case: 'none_answered' } })),
  reviewRecord: review({ 'sprintReview.get': said }, [its((w) => w.count(w.ritual.record, 2, { name: w.first('{name}', whole.productOwner!.name) }))]),
  reviewDetails: review({}, [its((w) => w.ritual.details)]),
  reviewRead: review(reviewed({ can: reads }), [its((w) => w.ritual.details)]),
  reviewMenu: review({ 'sprintReview.get': said }, [more(whole.feedback[0]!.line)]),
  reviewLoading: review({ 'sprintReview.get': undefined }),
  reviewFailed: review({ 'sprintReview.get': new Refused('INTERNAL_SERVER_ERROR') }),

  retro: retro(),
  retroFull: retro({ 'retrospective.get': full }),
  retroNew: retro(looked({ retrospective: null, lists: none, counts: { helped: 0, held_back: 0, try: 0 }, can: { ...kept.can, add: false } })),
  retroStarted: retro(looked({ lists: none, counts: { helped: 0, held_back: 0, try: 0 }, lastTries: [] })),
  retroTeam: retro({ 'retrospective.get': { ...full, can: team } }),
  retroDay: retro({}, [its((w) => w.records.day)]),
  retroAdd: retro({}, [['Add a note to “What helped”', 'إضافة ملاحظة إلى «ما ساعدنا»']]),
  retroRemoving: retro(removing()),
  retroMenu: retro({ 'retrospective.get': full }, [more(full.lists.try[1]!.text)]),
  retroTask: retro({}, [more(tried.text), TASK]),
  retroLoading: retro({ 'retrospective.get': undefined }),
  retroFailed: retro({ 'retrospective.get': new Refused('INTERNAL_SERVER_ERROR') }),
  flowRetro: flowRetro({ 'retrospective.flowGet': { ...ours, number: 1, retrospective: { ...kept.retrospective!, heldOn: '2027-03-10' }, lists: { helped: lessons(full.lists.helped), held_back: lessons(full.lists.held_back), try: lessons([tried]) }, can: { record: true, add: true, convert: true } } }),
};

export default stories;
