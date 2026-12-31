import { DocumentPage } from '@/contract/paper/DocumentPage';
import annex from '../answers/annex.json';
import { as, closed, confirmed, counts, noneRead, said, state, type Said } from '../answers/contract';
import { Refused, served, type Answers } from '../served';

type Over = { [K in keyof Said]?: Said[K] | Refused | undefined } & Answers;
const contract = said['projects.document'];
const page = (over: Over = {}, at: { passage?: string; quote?: string } = {}) => {
  const document = { ...said, ...over }['projects.document'] as Said['projects.document'] | Refused | undefined;
  const id = document && !(document instanceof Refused) ? document.id : contract.id;
  return served({ at: `/plan/documents/${id}`, answers: { ...said, ...over } }, () => <DocumentPage documentId={id} {...at} />);
};
const of = (over: Partial<Said['projects.document']>) => ({ 'projects.document': { ...contract, ...over } });
const items = said['reading.items'];
const proposed = {
  'reading.items': items.map((i) => ({ ...i, reviewStatus: 'proposed' as const, reviewedOn: null })),
  'reading.state': { ...state, counts: { ...counts, proposed: 33, confirmed: 0 } },
  'contractPage.view': { ...said['contractPage.view'], undated: [] },
};
const unread = { 'reading.items': [], 'reading.findings': [], 'reading.questions': [], 'matters.questions': { ...said['matters.questions'], questions: [] }, 'contract.propose': { ...said['contract.propose'], fees: [] } };
const people = { 'projects.people': { parties: [{ id: 'p', name: 'Sarab Systems', kind: 'internal', people: [{ id: 'l', name: 'Layla Haddad', roleTitle: null, email: null, hasAccount: true, onProject: true, projectRole: 'manager' }] }] } };
const clause = contract.passages.find((p) => p.clauseRef === '9.2')!;

/** A contract in Arabic, with a fact and a point that English pages say in English. */
const inArabic = (() => {
  const passages = [
    [null, 'اتفاقية خدمات', 'أُبرمت هذه الاتفاقية في 1 ديسمبر 2026 بين تجمّع قمر الصحي («العميل») وشركة سراب للأنظمة («المورّد») لتنفيذ بوابة مرضى قمر.'],
    ['1.1', 'المدة', 'تبدأ هذه الاتفاقية في 10 يناير 2027 («تاريخ البدء») وتنتهي بعد اثني عشر (12) شهرًا من التشغيل.'],
    ['2.1', 'المخرجات', 'يُسلَّم إصدار اختبار قبول المستخدم في موعد أقصاه 15 يونيو 2027.'],
    ['2.2', 'المخرجات', 'يكون التشغيل في موعد أقصاه 31 أغسطس 2027، ما لم يتفق الطرفان كتابةً على غير ذلك.'],
  ].map(([clauseRef, heading, text], i) => ({ ...contract.passages[0]!, id: `ar${i}`, ordinal: i + 1, page: i > 2 ? 2 : 1, clauseRef: clauseRef ?? null, heading: heading!, text: text! }));
  const milestone = items.find((i) => i.kind === 'milestone')!;
  const at = (i: number, quote: string) => ({ ...milestone.citations[0]!, passageId: passages[i]!.id, passageText: passages[i]!.text, clauseRef: passages[i]!.clauseRef, quote, start: passages[i]!.text.indexOf(quote), end: passages[i]!.text.indexOf(quote) + quote.length, language: 'ar' as const });
  return {
    ...unread,
    'projects.document': { ...contract, language: 'ar' as const, title: 'اتفاقية خدمات: بوابة مرضى قمر', pageCount: 2, passages },
    'reading.items': [
      { ...milestone, id: 'ar-start', fields: { ...milestone.fields, title: 'البدء', date: '2027-01-10' }, citations: [at(1, '10 يناير 2027')] },
      { ...milestone, id: 'ar-live', reviewStatus: 'proposed' as const, fields: { ...milestone.fields, title: 'التشغيل', date: '2027-08-31' }, citations: [at(3, '31 أغسطس 2027')] },
    ],
  } as unknown as Over;
})();

/** Headings that say something of their own, each a line of the contract too: one that a fact was read from, and one that is only a name. */
const headings = (() => {
  const passages = [
    [null, 'SERVICES AGREEMENT', 'This Agreement is made on 1 December 2026 between Qamar Health Cluster (the "Client") and Sarab Systems (the "Supplier").'],
    [null, null, 'Phase 1: Discovery'],
    ['1', 'Phase 1: Discovery', 'The Supplier interviews the staff of every clinic and writes down how results are given today.'],
    ['2', null, 'Completion by 31 August 2027'],
    ['2.1', 'Completion by 31 August 2027', 'The date may be moved once, in writing, by both parties.'],
  ].map(([clauseRef, heading, text], i) => ({ ...contract.passages[0]!, id: `h${i}`, ordinal: i + 1, page: 1, clauseRef: clauseRef ?? null, heading: heading ?? null, text: text! }));
  const milestone = items.find((i) => i.kind === 'milestone')!;
  const quote = '31 August 2027';
  const at = { ...milestone.citations[0]!, passageId: 'h3', passageText: passages[3]!.text, clauseRef: '2', quote, start: passages[3]!.text.indexOf(quote), end: passages[3]!.text.length };
  return {
    ...unread,
    'projects.document': { ...contract, title: 'Services agreement', pageCount: 1, passages },
    'reading.items': [{ ...milestone, reviewStatus: 'proposed' as const, fields: { ...milestone.fields, title: 'Completion', date: '2027-08-31' }, citations: [at] }],
  } as unknown as Over;
})();

export default {
  /** The facts are checked, and four points are open. */
  read: page(),
  /** Reached from the name of a clause on another page. */
  arrived: page({}, { passage: clause.id, quote: 'shall not exceed 10% of the total fee' }),
  /** The words quoted run into those of a fact. */
  across: page({}, { passage: clause.id, quote: 'under this clause shall not exceed 10%' }),
  /** Nobody has checked what was read. */
  check: page(proposed),
  settled: page({ ...closed, ...confirmed }),
  annex: page({ 'projects.document': annex as unknown as Said['projects.document'] }),
  arabic: page(inArabic),
  headings: page(headings),
  reading: page({ ...unread, 'reading.state': { ...noneRead, run: { ...state.run!, status: 'running', step: 'extract' } } }),
  unread: page({ ...unread, 'reading.state': noneRead }),
  /** The file itself is kept beside its words. */
  word: page(of({ hasFile: true, word: true })),
  preparing: page(of({ status: 'parsing', passages: [] })),
  scan: page(of({ status: 'refused', refusalReason: 'scanned', refusalPages: [1, 2, 3], passages: [], hasFile: true })),
  password: page(of({ status: 'refused', refusalReason: 'password', passages: [], hasFile: true })),
  broken: page(of({ status: 'failed', passages: [] })),
  /** Whoever may read the file and doesn't manage the project. */
  reader: page(as({ myRole: 'observer' })),
  notShared: page({ ...as({ myRole: 'team' }), ...of({ access: 'metadata', passages: [] }), ...people }),
  finished: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' }), ...closed, ...confirmed }),
  finishedOpen: page(as({ archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' })),
  loading: page({ 'projects.document': undefined }),
  waiting: page({ 'reading.items': undefined }),
  failed: page({ 'projects.document': new Refused('INTERNAL_SERVER_ERROR') }),
  notesFailed: page({ 'contractPage.view': new Refused('INTERNAL_SERVER_ERROR') }),
  gone: page({ 'projects.document': new Refused('notFound', 404) }),
};
