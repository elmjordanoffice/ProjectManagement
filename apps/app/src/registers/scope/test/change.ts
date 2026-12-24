import type { Locale } from '@almodeer/i18n';
import type { ChangeItem, ChangePage } from '../../../money/data';
import type { RequestDocument } from '../change/contract';
import { ITEMS, request, TODAY } from './qamar';

/** One request for a change as the server gives it, in each of its states: for the tests, and to look at its page. */

type Status = ChangeItem['status'];
type Reading = NonNullable<ChangePage['reading']>;
type Quoted = ChangePage['scope'][number]['quotes'][number];

const quotesOf = (id: string) => (ITEMS.find((one) => one.id === id)!.citations ?? []) as unknown as Quoted[];
const SCOPE: ChangePage['scope'] = ITEMS.filter(({ kind }) => kind === 'scope').map(({ id, fields }) => ({ id, ...(fields as { statement: string; boundary: 'included' | 'excluded' }), quotes: quotesOf(id) }));

const OPTIONS: ChangePage['decisions'][number]['options'] = (['in_scope', 'change', 'ask_client'] as const).map((id) => ({ id, label: id, origin: 'code', consequence: null, coded: true }));
export const WHY = 'The contract names appointment booking, and says nothing of booking for somebody else.';
const CHANGE = 'Patients can book, move and cancel appointments for the children who are in their care.';
const EFFECTS: RequestDocument['effects'] = {
  scope: 'Booking for a child is added to clause 2.1. Every other part of the portal stays as it is.',
  dates: 'The release for user acceptance testing moves from 15 June to 29 June 2027. Go-live stays on 31 August 2027.',
  fee: '18,000 SAR, paid with the payment on Go-live.',
};

const SAYS = {
  en: { title: 'Change request 1', meta: ['Project: Qamar patient portal (QPP)', 'From: Sarab Systems', 'To: Qamar Health Cluster'], draft: 'Draft, not approved', request: 'The request', from: 'From', on: 'Received on', day: '10 March 2027', why: 'Why it is a change', change: 'The change', effects: 'Effect on scope, dates and fee', scope: 'Scope', dates: 'Dates', fee: 'Fee', missing: 'Not written yet', sign: 'Signature', parties: ['For Sarab Systems', 'For Qamar Health Cluster'], lines: ['Name', 'Position', 'Signature', 'Date'], quoted: '“⁨{words}⁩”', footer: 'Prepared with Almodeer' },
  ar: { title: 'طلب التغيير رقم 1', meta: ['المشروع: Qamar patient portal (QPP)', 'من: Sarab Systems', 'إلى: Qamar Health Cluster'], draft: 'مسودة غير معتمدة', request: 'الطلب', from: 'من', on: 'تاريخ الاستلام', day: '10 مارس 2027', why: 'لماذا يُعدّ تغييرًا', change: 'التغيير', effects: 'الأثر في النطاق والمواعيد والأتعاب', scope: 'النطاق', dates: 'المواعيد', fee: 'الأتعاب', missing: 'لم يُكتب بعد', sign: 'التوقيع', parties: ['عن Sarab Systems', 'عن Qamar Health Cluster'], lines: ['الاسم', 'المنصب', 'التوقيع', 'التاريخ'], quoted: '«⁨{words}⁩»', footer: 'أُعدّت باستخدام المدير' },
} as const;

/** The change request as the server lays it out. */
function laid(language: Locale, words: string, draft: boolean, effects: RequestDocument['effects']): RequestDocument['doc'] {
  const s = SAYS[language];
  const paragraph = (text: string) => ({ type: 'paragraph' as const, text, sources: null });
  return {
    language,
    title: s.title,
    meta: [...s.meta, ...(draft ? [s.draft] : [])],
    sections: [
      { heading: s.request, blocks: [{ type: 'fields', rows: [{ label: s.from, value: 'Qamar Health Cluster' }, { label: s.on, value: s.day }] }, paragraph(s.quoted.replace('{words}', words))] },
      { heading: s.why, blocks: [paragraph(WHY)] },
      { heading: s.change, blocks: [paragraph(CHANGE)] },
      { heading: s.effects, blocks: [{ type: 'fields', rows: (['scope', 'dates', 'fee'] as const).map((key) => ({ label: s[key], value: effects[key] || s.missing })) }] },
      { heading: s.sign, blocks: [{ type: 'signatures', parties: s.parties.map((heading) => ({ heading, lines: [...s.lines] })) }] },
    ],
    footer: s.footer,
    landscape: false,
  } as RequestDocument['doc'];
}

export const document = ({ language = 'en', words = 'Can patients also book for their children?', ...more }: Partial<RequestDocument> & { language?: Locale; words?: string } = {}): RequestDocument => {
  const status = more.status ?? 'draft';
  const effects = more.effects ?? EFFECTS;
  const gaps = (['scope', 'dates', 'fee'] as const).filter((key) => !effects[key]);
  return {
    id: 'cr-1',
    status,
    version: 1,
    language,
    doc: laid(language, words, status === 'draft', effects),
    change: CHANGE,
    effects,
    gaps,
    actions: { edit: status === 'draft', approve: status === 'draft' && !gaps.length, reopen: status === 'approved', cancel: status === 'draft' || status === 'approved', markSent: status === 'approved', outcome: status === 'sent' && !more.outcome, export: status === 'approved' || status === 'sent' },
    approvedOn: status === 'draft' ? null : TODAY,
    sentOn: status === 'sent' ? TODAY : null,
    outcome: null,
    outcomeOn: null,
    ...more,
  };
};

export const decided = (chosen: 'in_scope' | 'change' | 'ask_client', reason = WHY, more: Partial<ChangePage['decisions'][number]> = {}): ChangePage['decisions'][number] => ({ ...open(), status: 'decided', chosen, reason, decidedOn: TODAY, decidedBy: 'Layla Haddad', version: 2, ...more });
const open = (): ChangePage['decisions'][number] => ({ id: 'd-1', status: 'open', raisedOn: TODAY, decideBy: '2027-03-24', chosen: null, reason: null, decidedOn: null, decidedBy: null, lookBackOn: null, replacesId: null, options: OPTIONS, version: 1 });

export const reading = (more: Partial<Reading> = {}): Reading =>
  ({ reading: 'change', reason: 'Clause 2.1 lists appointment booking by the patient. Booking for a child is not in it, and clause 2.4 leaves out what is not described.', summary: CHANGE, relied: [...quotesOf('in-1'), ...quotesOf('out-1')], procedure: [], kept: 3, dropped: 1, handWritten: false, ...more }) as Reading;

export function change({ status = 'assessing', ...more }: Partial<Omit<ChangePage, 'request'>> & { status?: Status; request?: Partial<ChangeItem>; words?: string } = {}): ChangePage {
  const { words = 'Can patients also book for their children?', request: own, ...page } = more;
  const decisions = page.decisions ?? [open()];
  const asked = request(1, words, { status, ...own });
  return {
    today: TODAY,
    canDecide: decisions.at(-1)!.status === 'open',
    isPm: true,
    request: asked,
    decisions,
    currentDecisionId: decisions.at(-1)!.id,
    scope: SCOPE,
    reading: null,
    deputy: { available: true, read: true, running: false, failed: null },
    scopePlanChanges: null,
    document: null,
    daysLeft: status === 'assessing' && asked.assessBy && asked.assessBy > TODAY ? { n: 10, unit: 'working_days' } : null,
    ...page,
  } as ChangePage;
}
