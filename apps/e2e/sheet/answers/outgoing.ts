/** What the demo's server said of a payment request on 10 March 2027, on each step of its way, in both languages. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/outgoing.json';
import type { Answers } from '../served';
import { portal } from './documents';

export type Page = AppRouterOutputs['outgoing']['get'];
export type Managed = Extract<Page, { view: 'manager' }>;
type InBoth<P = Page> = Record<'en' | 'ar', P>;
const all = captured as unknown as { pages: Record<'draft' | 'approved' | 'sent' | 'due' | 'paid' | 'golive' | 'signed', InBoth<Managed>> & Record<'salma' | 'change', InBoth>; people: AppRouterOutputs['projects']['people']; peopleOfSalma: AppRouterOutputs['projects']['people'] };

export const { pages, peopleOfSalma } = all;
/** To someone it was given to, the page says what came of it as the list does. */
export const readOn = { today: '2027-03-10', outcome: null, outcomeOn: null };
export const around: Answers = { ...portal, 'projects.people': all.people };
/** Answers in the language that is asked for, as the server lays the sheet out. The request itself is in `own`. */
export const inBoth = <P extends Page>(of: InBoth<P>, over: Partial<P> = {}, own: 'en' | 'ar' = 'en'): Answers => ({ 'outgoing.get': ({ language }: { language?: 'en' | 'ar' }) => ({ ...of[language ?? own], language: own, ...over }) });
