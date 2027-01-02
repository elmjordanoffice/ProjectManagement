import { describe, expect, it } from 'vitest';
import type { CalendarRowView } from '../living/data';
import { byDay, nameIn, namedIn, openWords, provenBy, type OpenDate, type WrittenDay, type WrittenPlace } from './written';

const at = (sentence: string, day: string) => ({ sentence, day: [sentence.indexOf(day), sentence.indexOf(day) + day.length] as [number, number] });
const day = (on: string): WrittenDay => ({ on, places: [], said: null });

describe('the dates a contract writes', () => {
  it('that come next stand first, and what has passed after them, the latest first', () => {
    const { coming, passed } = byDay(['2026-12-01', '2027-01-10', '2027-03-10', '2027-04-30'].map(day), '2027-03-10');
    expect(coming.map((d) => d.on)).toEqual(['2027-03-10', '2027-04-30']);
    expect(passed.map((d) => d.on)).toEqual(['2027-01-10', '2026-12-01']);
  });

  it('are counted with those it leaves open, which are said before the next, and that one answer settles all in figures', () => {
    const figures = (written: string, on: string | null = null) => ({ written, because: 'two_ways', either: ['2027-06-05', '2027-05-06'], on, places: [] }) as OpenDate;
    const month = { written: 'end of June 2027', because: 'no_day', either: null, on: null, places: [] } as OpenDate;
    const [two, three] = [[figures('05/06/2027'), figures('04/03/2028')], [figures('a'), figures('b'), figures('c')]];
    expect(namedIn({ days: [day('2027-12-01')], open: [...two, month, figures('07/08/2027', '2027-12-01')] })).toBe(4);
    expect(openWords('en', [figures('05/06/2027')])).toEqual(['1 can be read two ways.']);
    expect(openWords('en', [...two, month])).toEqual(['2 can be read two ways, and one answer settles both.', '1 has no clear day.']);
    expect(openWords('en', three)).toEqual(['3 can be read two ways, and one answer settles them all.']);
    expect(openWords('ar', [...two, month, month])).toEqual(['موعدان منها يحتملان قراءتين، وإجابة واحدة تحسمهما.', 'موعدان منها بلا يوم واضح.']);
    expect(openWords('ar', three)).toEqual(['3 منها تحتمل قراءتين، وإجابة واحدة تحسمها كلها.']);
    expect(openWords('en', [])).toEqual([]);
  });

  it('are named by what the sentence says is due, without the words that only lead to the day', () => {
    expect(nameIn(at('M6 Go-live: 31 August 2027.', '31 August 2027'))).toBe('M6 Go-live');
    expect(nameIn(at('The release for user acceptance testing is due on 15 June 2027.', '15 June 2027'))).toBe('The release for user acceptance testing');
    expect(nameIn(at('Go-live shall take place no later than 31 August 2027.', '31 August 2027'))).toBe('Go-live');
    expect(nameIn(at('يقدّم الطرف الثاني الخطة التدريبية التفصيلية في موعد أقصاه ٣١ يناير ٢٠٢٧، متضمنةً محاور البرنامج.', '٣١ يناير ٢٠٢٧'))).toBe('تقديم الخطة التدريبية التفصيلية');
    expect(nameIn(at('31 May 2027: end of the pilot.', '31 May 2027'))).toBe('end of the pilot');
    expect(nameIn(at('The Supplier shall deliver two (2) design concepts by 31 May 2027.', '31 May 2027'))).toBe('Delivery of two design concepts');
    expect(nameIn(at('يقدّم المورّد نموذجين (٢) للتصميم قبل 31 مايو 2027.', '31 مايو 2027'))).toBe('تقديم نموذجين للتصميم');
  });

  it('are named by what is to be done, not by the clause’s whole sentence', () => {
    expect(nameIn(at('The Supplier shall deliver the lab results app to the Client’s patients by 30 September 2027.', '30 September 2027'))).toBe('Delivery of the lab results app to the Client’s patients');
    expect(nameIn(at('The Supplier shall complete the whole of the works, including the training, no later than 30 September 2027.', '30 September 2027'))).toBe('Completion of the whole of the works');
    expect(nameIn(at('Subject to clause 9, the Client must provide the test environment in accordance with Annex C by 3 May 2027.', '3 May 2027'))).toBe('Provision of the test environment');
    expect(nameIn(at('The training plan shall be delivered by 3 May 2027.', '3 May 2027'))).toBe('The training plan');
    expect(nameIn(at('The application shall be launched on the application stores no later than 31 August 2027.', '31 August 2027'))).toBe('The application launched on the application stores');
    expect(nameIn(at('The beta version shall be accepted by 3 May 2027.', '3 May 2027'))).toBe('The beta version accepted');
    expect(nameIn(at('The report shall be ready by 3 May 2027.', '3 May 2027'))).toBe('The report');
    expect(nameIn(at('يلتزم المورّد بتسليم التطبيق بحلول 30 سبتمبر 2027.', '30 سبتمبر 2027'))).toBe('تسليم التطبيق');
    expect(nameIn(at('يجب على الطرف الثاني تسليم التقرير النهائي وفق الملحق ب قبل 30 سبتمبر 2027.', '30 سبتمبر 2027'))).toBe('تسليم التقرير النهائي');
  });

  it('are named as a thing, since a name is read inside sentences, and stay as the contract writes them where that can’t be done well', () => {
    const on = '30 September 2027';
    const named = (sentence: string) => nameIn(at(`${sentence} ${on}.`, on));
    expect(named('The Supplier shall hand over the site by')).toBe('Handover of the site');
    expect(named('The Supplier shall deliver to the Client the app by')).toBe('Deliver to the Client the app');
    expect(named('The Supplier shall deliver and install the servers by')).toBe('Deliver and install the servers');
    expect(named('The Supplier shall migrate the records by')).toBe('Migrate the records');
    expect(named('يسلّم مقدّم الخدمة النسخة التجريبية من التطبيق قبل')).toBe('تسليم النسخة التجريبية من التطبيق');
    expect(named('يُطلق التطبيق على متاجر التطبيقات في')).toBe('إطلاق التطبيق على متاجر التطبيقات');
    expect(named('على العميل أن يوفّر بيئة الاختبار قبل')).toBe('توفير بيئة الاختبار');
    expect(named('يجب أن يُسلَّم التقرير النهائي قبل')).toBe('تسليم التقرير النهائي');
    expect(named('تبدأ الأعمال في')).toBe('بدء الأعمال');
    expect(named('يقدّم المتعهد إلى الجهة تأكيدًا كتابيًا قبل')).toBe('تقديم المتعهد إلى الجهة تأكيدًا كتابيًا');
    expect(named('تقدّم العمل في الموقع حتى')).toBe('تقدّم العمل في الموقع');
  });

  it('keep who it is about where nothing else would be left to say, and what must not be done', () => {
    expect(nameIn(at('This Agreement will start on 3 May 2027.', '3 May 2027'))).toBe('This Agreement will start');
    expect(nameIn(at('The Client shall not withhold a payment after 3 May 2027.', '3 May 2027'))).toBe('The Client shall not withhold a payment after');
    expect(nameIn(at('على العميل أن يتأكد من بيئة الاختبار قبل 30 سبتمبر 2027.', '30 سبتمبر 2027'))).toBe('على العميل أن يتأكد من بيئة الاختبار');
  });

  it('are left for a person to name where the sentence is too long to be a name', () => {
    expect(nameIn(at(`${'and everything that the Client reasonably asks for '.repeat(3)}by 3 May 2027`, '3 May 2027'))).toBe('');
  });
});

describe('the contract’s own words for a date of the plan', () => {
  const place = (clauseRef: string, sentence: string) => ({ passageId: clauseRef, documentId: 'd', documentTitle: 'Services agreement', language: 'en', clauseRef, sentence }) as unknown as WrittenPlace;
  const days: WrittenDay[] = [
    { on: '2027-06-15', places: [place('4.3', 'The release is due on 15 June 2027.')], said: null },
    { on: '2027-06-22', places: [place('B.2', 'M4 Release: 22 June 2027.')], said: null },
    { on: '2027-08-31', places: [place('B.2', 'M6 Go-live: 31 August 2027.'), place('4.4', 'Go-live shall take place no later than 31 August 2027.')], said: null },
  ];
  const row = (on: string | null, source: string, candidates: { date: string; clause: string }[] | null = null) => ({ occurrence: on ? { on, candidates } : null, sourceLabel: { kind: 'written', source } }) as unknown as CalendarRowView;

  it('stand in the clause that the plan names, where the day is written more than once', () => {
    expect(provenBy(days, row('2027-08-31', 'Clause 4.4')).map((p) => p.at.clause)).toEqual(['4.4']);
    expect(provenBy(days, row('2027-08-31', 'Annex B, B.2')).map((p) => p.at.clause)).toEqual(['B.2']);
    // Clause 14.4 is not clause 4.4: the first place that writes the day is shown.
    expect(provenBy(days, row('2027-08-31', 'Clause 14.4')).map((p) => p.at.clause)).toEqual(['B.2']);
  });

  it('are both given where the contract gives two days', () => {
    const both = [{ date: '2027-06-15', clause: '4.3' }, { date: '2027-06-22', clause: 'B.2' }];
    expect(provenBy(days, row('2027-06-15', 'Clause 4.3', both)).map((p) => [p.on, p.at.clause])).toEqual([['2027-06-15', '4.3'], ['2027-06-22', 'B.2']]);
  });

  it('are those of the day off, where the plan has the working day before it', () => {
    const saturday: WrittenDay = { on: '2027-05-15', places: [place('B.5', 'The production environment is ready by 15 May 2027.')], said: null };
    const hosting = row('2027-05-13', 'Annex B, B.5');
    const told = { ...hosting, occurrence: { ...hosting.occurrence!, off: { on: '2027-05-15', by: '2027-05-13', holiday: false } } };
    expect(provenBy([...days, saturday], told).map((p) => [p.on, p.at.clause])).toEqual([['2027-05-15', 'B.5']]);
  });

  it('are none for a day that the contract never writes', () => {
    expect(provenBy(days, row('2027-05-13', 'Annex B, B.5'))).toEqual([]);
    expect(provenBy(days, row(null, 'Clause 4.3'))).toEqual([]);
  });
});
