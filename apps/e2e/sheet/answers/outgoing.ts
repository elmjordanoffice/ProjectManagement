/** What the demo's server said of a payment request on 10 March 2027, on each step of its way, in both languages. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { formatDate, interpolate, messages } from '@almodeer/i18n';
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

/** A request for word to the client about two things, as `layoutWordRequest` lays it out. */
export const wordRequest = (status: 'draft' | 'sent'): InBoth => {
  const one = (language: 'en' | 'ar'): Page => {
    const { notHeard: w, outgoingDoc, exports } = messages(language);
    const date = (iso: string) => formatDate(language, iso, 'long');
    const said = status === 'sent' ? interpolate(outgoingDoc.sent, { date: date('2027-03-05') }) : outgoingDoc.draft;
    const line = (name: string, on: string, last: string | null) => ({ text: interpolate(last ? w.messageLineSince : w.messageLine, { name, date: date(on), last: last ? date(last) : '' }), sources: null });
    const { head } = all.pages.salma[language];
    const title = interpolate(w.messageTitle, { party: head.to });
    return {
      ...readOn, view: 'shared', id: 'r1', kind: 'word_request', sequence: 1, status, title, language: 'en', sources: [], actions: null, version: null, approvedOn: null,
      sentOn: status === 'sent' ? '2027-03-05' : null,
      head: { ...head, status: said },
      doc: {
        language, title, meta: [said], footer: exports.preparedWith, landscape: false,
        sections: [{ heading: '', blocks: [{ type: 'paragraph', text: w.messageIntro, sources: null }, { type: 'list', items: [line('Test accounts for the clinic staff', '2027-03-01', '2027-02-15'), line('Hosting account', '2027-02-23', null)] }] }],
      },
    };
  };
  return { en: one('en'), ar: one('ar') };
};
