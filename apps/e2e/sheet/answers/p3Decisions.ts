/** What the demo project's server said of its decisions on 10 March 2027 to those who may read them, for the stories of the decision pages. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Answers } from '../served';
import captured from './p3-decisions.json';
import { as, project, said } from './p3Risks';

type Get = AppRouterOutputs['decisions']['get'];
type List = AppRouterOutputs['decisions']['list'];
export type Reader = 'layla' | 'hana' | 'yousef' | 'omar';

const got = captured.get as unknown as Record<keyof typeof captured.get, Partial<Record<Reader, Get>>>;
const lists = captured.list as unknown as Record<'demo' | 'more' | 'last', Partial<Record<Reader, List>>>;

const me = said['me.get'] as NonNullable<AppRouterOutputs['me']['get']>;
const HANA: Answers = { ...said, 'me.get': { ...me, user: { ...me.user, email: 'hana@sarab.example', name: 'Hana Aziz' } }, 'projects.list': [{ ...project, myRole: 'co_manager' }] };
/** The project as each of them reads it. */
export const readBy = (who: Reader): Answers => (who === 'layla' ? said : who === 'hana' ? HANA : as(who));

export const decisionOf = (state: keyof typeof got, who: Reader = 'layla'): Get => got[state][who]!;
export const listOf = (state: keyof typeof lists, who: Reader = 'layla'): List => lists[state][who]!;
export const SPONSORS = [{ personId: '01a2309e-6668-7215-9cdb-07ca3604286e', name: 'Omar Saleh' }];
/** What each change answers with: the row's next version, and a new question's address. */
const kept = { version: 2 };
export const changes: Answers = {
  'decisions.sponsors': SPONSORS,
  ...Object.fromEntries(['decide', 'addressSponsor', 'withdrawAsk', 'update', 'addOption', 'removeOption', 'recordOutcome', 'setLookBack'].map((name) => [`decisions.${name}`, kept])),
  'decisions.create': { id: '01a2a6bf-0000-7000-8000-000000000001', version: 1 },
};
