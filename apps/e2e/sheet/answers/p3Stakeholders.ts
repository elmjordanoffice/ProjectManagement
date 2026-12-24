/** What the demo project's server said on 10 March 2027 of who has a stake in it and what each is told, for the stories of Stakeholders. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Answers } from '../served';
import captured from './p3-stakeholders.json';
import today from './p1-today.json';
import { readBy, type Reader } from './p3Decisions';

type Out = AppRouterOutputs;
interface Told {
  'stakeholders.list': Out['stakeholders']['list'];
  'communication.items': Out['communication']['items'];
  'registerPages.messageDates': Out['registerPages']['messageDates'];
  'registerPages.reach': Out['registerPages']['reach'];
  'gaps.list': Out['gaps']['list'];
}
/** Before the registers are drafted, once they are, and what a team member and the sponsor read of them. */
export type State = 'demo' | 'started' | 'yousef' | 'omar';
const told = captured as unknown as Record<State, Told> & { people: Out['projects']['people'] };

export const QAMAR = '01a2309e-2fb8-726a-9fa9-80a6771b47b7';
export const BAYAN = '01a2309e-33a0-79e5-a2ca-a14df9f98f9f';
export const people = told.people;
export const of = (state: State) => told[state];

const lastWords: Out['notHeard']['lastWords'] = { today: '2027-03-10', parties: [{ id: QAMAR, on: '2027-02-17' }, { id: BAYAN, on: '2027-03-03' }] };
const rules: Out['reports']['rules'] = { today: '2027-03-10', rules: [], templates: [] };
const quiet: Out['matters']['questions'] = { ...(readBy('layla')['matters.questions'] as Out['matters']['questions']), questions: [] };
/** What each change answers with. */
const kept = { id: '01a2a6bf-0000-7000-8000-000000000002', version: 2 };

export const reads = (who: Reader, state: State): Answers => ({
  ...readBy(who),
  ...told[state],
  'projects.people': people,
  'projects.get': today['projects.get'],
  'notHeard.lastWords': lastWords,
  'reports.rules': rules,
  'matters.questions': quiet,
  ...Object.fromEntries(['stakeholders.add', 'stakeholders.update', 'stakeholders.assess', 'communication.add', 'communication.update', 'registers.confirm', 'registers.confirmAll', 'registers.setAside', 'gaps.dismiss', 'gaps.reopen'].map((name) => [name, kept])),
});

const report = told.started['communication.items'].items.find((i) => i.kind === 'report')!;
const steering = told.started['communication.items'].items.find((i) => i.kind === 'meeting' && i.frequency === 'Monthly')!;
export const REPORT = report.id;
const ruled = (itemId: string, next: string, n: number, unit: 'weeks' | 'months'): Out['reports']['rules']['rules'][number] => ({ id: `${itemId}r`, itemId, kind: 'client_progress', partyId: QAMAR, language: 'en', every: { n, unit }, firstOn: next, remindDays: 3, templateId: null, next, version: 1 });
/** The progress report has its days, and the committee its own. */
export const DATED: Answers = { 'reports.rules': { ...rules, rules: [ruled(REPORT, '2027-03-11', 2, 'weeks'), ruled(steering.id, '2027-04-05', 1, 'months')] } };
