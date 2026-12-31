import type { ReactNode } from 'react';
import type { ApproachChoice } from '@almodeer/domain';
import { approachName, settingsPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import YoursRoute from '../../../app/app/(app)/settings/index';
import ProjectRoute from '../../../app/app/(app)/settings/project';
import { Brief } from '@/kit';
import { Vibration } from '@/settings/Vibration';
import recorded from '../answers/p5-settings.json';
import { bare, Pressed } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

/** Settings, a person's own and a project's, as the demo's project manager and its technical lead read them on 10 March 2027, and in the states they can be in. */

type Me = NonNullable<AppRouterOutputs['me']['get']>;
type Project = AppRouterOutputs['projects']['get'];
type Plan = AppRouterOutputs['plan']['get'];
type Approach = AppRouterOutputs['approach']['get'];
type Preview = AppRouterOutputs['approach']['conversion'];

const { qamar, wadi, reader } = recorded as unknown as Record<'qamar' | 'wadi' | 'reader', Answers>;
const project = qamar['projects.get'] as Project;
const plan = qamar['plan.get'] as Plan;
const approach = qamar['approach.get'] as Approach;
const conversion = qamar['approach.conversion'] as Preview;

/** Moving to Mixed asks which phases run in sprints first. */
const previewed = (input: unknown): Preview => ((input as { to: string; phases?: string[] }).to === 'mixed' && !(input as { phases?: string[] }).phases?.length ? { ...conversion, to: 'mixed', groups: [], sprintsAdded: [], rowsChanged: 0, candidates: plan.tasks.slice(0, 3).map(({ id, name, start, finish }) => ({ id, name, start, finish })) } : conversion);

const page = (more: Answers = {}, who: Answers = { ...qamar, 'approach.conversion': previewed }) => served({ at: '/settings/project', answers: { ...who, ...more } }, ProjectRoute);
const quote = 'The Supplier shall deliver the portal in fortnightly increments, each shown to the Client’s representative.';
const cited = {
  passageId: 'p1',
  documentId: 'd1',
  documentTitle: 'Main contract',
  documentKind: 'contract' as const,
  language: 'en' as const,
  clauseRef: '3.4',
  heading: 'Delivery',
  page: 6,
  passageText: `3.4 ${quote} The dates in Annex B stand.`,
  quote,
  start: 4,
  end: 4 + quote.length,
};
/** As Deputy writes them: each names its clauses itself. */
const SENTENCES = [
  {
    text: 'The contract asks for the portal in fortnightly increments, each shown to the client (Clause 3.4).',
    texts: { en: 'The contract asks for the portal in fortnightly increments, each shown to the client (Clause 3.4).', ar: 'يطلب العقد تسليم البوابة على دفعات كل أسبوعين، تُعرض كل منها على العميل (البند 3.4).' },
    quotes: [cited],
  },
  {
    text: 'It also fixes a date for each of five milestones and for go-live (Clauses 4.2 and 4.4).',
    texts: { en: 'It also fixes a date for each of five milestones and for go-live (Clauses 4.2 and 4.4).', ar: 'ويحدد أيضًا موعدًا لكل من خمسة معالم وموعدًا للتشغيل (البندان 4.2 و4.4).' },
    quotes: [
      { ...cited, clauseRef: '4.2' },
      { ...cited, clauseRef: '4.4' },
    ],
  },
];
const asks: Approach = { ...approach, asks: true, conversions: [], can: { ...approach.can, convert: false } };
/** The panel that changes the way of working, open on another way with everything it would move. */
const changing = (to: ApproachChoice, who: Answers = { ...qamar, 'approach.conversion': previewed }) => {
  const { way } = settingsPageWords('en');
  const { way: ar } = settingsPageWords('ar');
  const each = [[`${way.change}: ${way.title}`, `${ar.change}: ${ar.title}`] as const, new RegExp(`^(${approachName('en', to)}|${approachName('ar', to)})`)];
  return served({ at: '/settings/project', answers: who }, () => (
    <Pressed each={each}>
      <ProjectRoute />
    </Pressed>
  ));
};
const holidays = ['2027-02-22', '2027-03-28', '2027-03-29', '2027-03-30', '2027-03-31', '2027-04-01', '2027-09-23'];

/** A person's own settings, and what one of them opens over the page. */
const me = qamar['me.get'] as Me;
const quiet: Answers = { ...qamar, 'me.get': { ...me, user: { ...me.user, oneKeyShortcuts: false } } };
/** The way to every shortcut. */
const every = (w: ReturnType<typeof settingsPageWords>) => w.keyboard.every;
const own = (press?: (w: ReturnType<typeof settingsPageWords>) => string, answers: Answers = qamar) => {
  const each = press && [[bare(press(settingsPageWords('en'))), bare(press(settingsPageWords('ar')))] as const];
  // On a touch screen the page has no keys to list, so there is nothing to press there.
  const opened = (it: ReactNode) => (each && (press !== every || !matchMedia('(pointer: coarse)').matches) ? <Pressed each={each}>{it}</Pressed> : it);
  return served({ at: '/settings', answers }, () => opened(<YoursRoute />));
};

const stories: Stories = {
  yours: own(),
  // No key pressed by itself does anything: the switch is off, and every list of the shortcuts says so.
  'yours-quiet': own(undefined, quiet),
  shortcuts: own(every),
  'shortcuts-quiet': own(every, quiet),
  about: own((w) => w.about.deputy),
  // What only the apps show, by itself.
  'yours-phone': served({ at: '/settings', answers: qamar }, () => <Brief top={<Vibration />} />),
  project: page(),
  holidays: page({ 'plan.get': { ...plan, calendar: { ...plan.calendar, holidays } } }),
  agreed: page({ 'projects.get': { ...project, finishesOn: '2027-09-14', agreedFinish: { decisionId: 'd1', agreedOn: '2027-03-08', contract: { on: '2027-08-31', source: 'Clause 4.4' } } }, 'plan.get': { ...plan, tasks: plan.tasks.map((t) => (t.deadline === project.finishesOn ? { ...t, deadline: '2027-09-14' } : t)) } }),
  undated: page({ 'projects.get': { ...project, clientName: null, startsOn: null, finishesOn: null } }),
  over: page({ 'projects.get': { ...project, keyDate: { done: true, doneOn: '2027-03-04' } } }),
  sprints: page({}, wadi),
  // What changing the way of working would move, before it does: every task into the sprints laid out, and back out of them.
  toSprints: changing('sprints'),
  toSteps: changing('step_by_step', wadi),
  reader: page({}, reader),
  asks: page({
    'approach.get': {
      ...asks,
      deputy: true,
      suggestion: { pending: false, latest: { state: 'suggested', choice: 'mixed', kept: 2, dropped: 1, handWritten: false, outcome: null, sentences: SENTENCES } },
    },
  }),
  passages: page({ 'approach.get': { ...asks, suggestion: { pending: false, latest: null }, passages: [{ ...cited, words: [] }] } }),
  taken: page({ 'projects.updateDetails': new Refused('BAD_REQUEST'), 'plan.setCalendar': new Refused('BAD_REQUEST') }),
  planFailed: page({ 'plan.get': new Refused('INTERNAL_SERVER_ERROR') }),
  loading: page({ 'projects.get': undefined }),
  failed: page({ 'projects.get': new Refused('INTERNAL_SERVER_ERROR') }),
};
export default stories;
