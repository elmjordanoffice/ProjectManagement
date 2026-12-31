/** What the demo's server said of a payment request on 10 March 2027, on each step of its way, in both languages. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { formatDate, interpolate, messages, wordRequest as sayWordRequest } from '@almodeer/i18n';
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

/** A request for word to the client about two things, as `layoutWordRequest` lays it out: signed once it was approved. */
export const wordRequest = (status: 'draft' | 'sent'): InBoth => {
  const one = (language: 'en' | 'ar'): Page => {
    const { outgoingDoc, exports } = messages(language);
    const { head } = all.pages.salma[language];
    const asked = {
      project: language === 'ar' ? 'بوابة مرضى قمر' : 'Qamar patient portal',
      party: { name: head.to },
      records: [
        { name: 'Test accounts for the clinic staff', on: '2027-03-01', lastWordOn: '2027-02-15' },
        { name: 'Hosting account', on: '2027-02-23', lastWordOn: null },
      ],
    };
    const { subject: title, before, lines, after } = sayWordRequest(language, asked, status === 'sent' ? 'Layla Haddad' : null);
    const said = status === 'sent' ? interpolate(outgoingDoc.sent, { date: formatDate(language, '2027-03-05', 'long') }) : outgoingDoc.draft;
    const paragraph = (text: string) => ({ type: 'paragraph' as const, text, sources: null });
    return {
      ...readOn, view: 'shared', id: 'r1', kind: 'word_request', sequence: 1, status, title, language: 'en', sources: [], actions: null, version: null, approvedOn: null,
      sentOn: status === 'sent' ? '2027-03-05' : null,
      head: { ...head, status: said },
      doc: {
        language, title, meta: [said], footer: exports.preparedWith, landscape: false,
        sections: [{ heading: '', blocks: [...before.map(paragraph), { type: 'list', items: lines.map((text) => ({ text, sources: null })) }, ...after.flatMap((text) => text.split('\n')).map(paragraph)] }],
      },
    };
  };
  return { en: one('en'), ar: one('ar') };
};
