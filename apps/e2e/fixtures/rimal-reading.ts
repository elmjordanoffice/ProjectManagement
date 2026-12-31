/**
 * HAND-WRITTEN TEST ANSWERS about the Rimal clinic's fit-out agreement (contracts/rimal-clinic-fit-out.docx and its Arabic twin, written by
 * packages/documents/scripts/openDatesFixtures.ts), for the journey of a first project from its contract (tests/newcomer.spec.ts). They were
 * written by a person for these tests; they are not model output and must never be presented as Deputy's work. Every run they answer
 * records its model as "hand-written-e2e-fixture". Its 1.1 and 1.3 give days that can be read two ways, and its 1.6 names no day.
 */
import { passageWith } from './demo-reading';

const isArabic = (documents: string) => documents.includes('عيادات الرمال');
/** Whether the documents Deputy is asked about are this agreement, in either language. */
export const isRimal = (documents: string) => documents.includes('Rimal Clinics') || isArabic(documents);

const WORDS = {
  en: {
    supplier: ['Sarab Systems', 'Sarab Systems (“the Supplier”)'],
    client: ['Rimal Clinics', 'Rimal Clinics (“the Client”)'],
    takeover: ['Second floor taken over', 'take over the second floor on 05/04/2027'],
    drawings: ['Design drawings submitted', 'submit the design drawings on 21 April 2027'],
    handover: ['Floor handed over', 'no later than 30 August 2027'],
    training: ['Train the staff of the clinic', 'train the staff of the clinic before the end of September 2027', 'Before the end of September 2027'],
  },
  ar: {
    supplier: ['شركة سراب للأنظمة', 'شركة سراب للأنظمة («المورّد»)'],
    client: ['عيادات الرمال', 'عيادات الرمال («العميل»)'],
    takeover: ['استلام الطابق الثاني', 'يستلم المورّد الطابق الثاني في ٠٥/٠٤/٢٠٢٧'],
    drawings: ['تقديم المخططات التصميمية', 'يقدّم المورّد المخططات التصميمية في ٢١ أبريل ٢٠٢٧'],
    handover: ['تسليم الطابق', 'في موعد أقصاه ٣٠ أغسطس ٢٠٢٧'],
    training: ['تدريب موظفي العيادة', 'يدرّب المورّد موظفي العيادة قبل نهاية سبتمبر ٢٠٢٧', 'قبل نهاية سبتمبر ٢٠٢٧'],
  },
} as const;

export const RIMAL_READING: Record<'extract_contract' | 'find_issues' | 'ask_questions', (documents: string) => unknown> = {
  extract_contract: (d) => {
    const w = WORDS[isArabic(d) ? 'ar' : 'en'];
    const cite = (quote: string) => [{ passage: passageWith(d, quote), quote }];
    const milestone = ([title, quote]: readonly [string, string], date: string) => ({ fields: { title, date, dateRule: null }, citations: cite(quote) });
    return {
      scope: [],
      deliverables: [],
      acceptance_criteria: [],
      milestones: [milestone(w.takeover, '2027-04-05'), milestone(w.drawings, '2027-04-21'), milestone(w.handover, '2027-08-30')],
      payment_terms: [],
      penalties: [],
      obligations: [{ fields: { owedBy: 'supplier', kind: 'other', description: w.training[0], dueRule: w.training[2], recurrence: null, noticeDays: null }, citations: cite(w.training[1]) }],
      parties: [
        { fields: { name: w.supplier[0], side: 'supplier' }, citations: cite(w.supplier[1]) },
        { fields: { name: w.client[0], side: 'client' }, citations: cite(w.client[1]) },
      ],
      agreement: [],
    };
  },
  find_issues: () => ({ findings: [] }),
  ask_questions: () => ({ questions: [] }),
};

/** How the work will run: step by step, in one sentence that cites the day of the handover. */
export function rimalApproach(documents: string) {
  const quote = WORDS[isArabic(documents) ? 'ar' : 'en'].handover[1];
  return {
    approach: 'predictive',
    sentences: [
      {
        en: 'The contract asks for the whole floor in one handover by 30 August 2027 (Clause 1.5).',
        ar: 'يطلب العقد تسليم الطابق كله مرة واحدة بحلول 30 أغسطس 2027 (البند 1.5).',
        citations: [{ passage: passageWith(documents, quote), quote }],
      },
    ],
  };
}
