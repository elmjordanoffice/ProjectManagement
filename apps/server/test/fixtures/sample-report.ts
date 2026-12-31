/**
 * HAND-WRITTEN SAMPLE REPORT for the export tests: the demo's monthly report and client progress
 * report (docs/reports-and-sponsor.md sections 6.4, 7.5, 11.1 and 12.2), in English and Arabic, with
 * one figure edited by hand and the sources our own side's exports carry. A person wrote these lines
 * from the demo figures in the design note; they are fictional test data, not composed from a
 * project, and no figure here is worked out again by code.
 */
import { formatDate, formatMoneyMinor, interpolate, messages, type Locale } from '@almodeer/i18n';
import type { ReportAudience } from '../../src/exports/reportFields';
import type { ReportBlock, ReportDocument, ReportLogo, ReportVersion } from '../../src/exports/report';
import type { ReportChart } from '../../src/exports/reportCharts';

const sar = (language: Locale, minor: string) => formatMoneyMinor(language, minor, 2, 'SAR');
const date = (language: Locale, iso: string) => formatDate(language, iso, 'long');

interface Words {
  title: string;
  clientTitle: string;
  period: string;
  headings: { summary: string; status: string; milestones: string; budget: string; risks: string; decisions: string };
  summary: string;
  status: string;
  next: string[];
  risks: { header: string[]; rows: string[][] };
  decisions: string[];
  figures: { budget: string; spent: string; earned: string; forecast: string };
  sources: { budget: string; spent: string; earned: string; forecast: string };
  forecast: { title: string; alt: string; contract: string; likely: string; earliest: string; miss: string };
  budget: { title: string; alt: string; spent: string; earned: string; budget: string; forecast: string; over: string };
  milestones: { title: string; alt: string; contract: string; names: [string, string, string, string]; late: string };
  statusSentence: string;
  footer: string;
}

const WORDS: Record<Locale, Words> = {
  en: {
    title: 'Monthly report',
    clientTitle: 'Client progress report',
    period: '1 to 10 March 2027',
    headings: { summary: 'Summary', status: 'Status and finish forecast', milestones: 'Milestones', budget: 'Budget against work done', risks: 'Top risks', decisions: 'Decisions' },
    summary: 'Project kick-off was completed on 17 January 2027. Solution design accepted was due on 7 March 2027 and is not yet accepted.',
    status: 'At risk since 8 March 2027. Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.',
    next: ['Solution design accepted, due 7 March 2027 (Annex B, M2)', 'Integration complete, due 30 April 2027 (Annex B, M3)'],
    risks: {
      header: ['Risk', 'Likelihood and impact', 'Owner'],
      rows: [
        ['The testing release is planned for the wrong one of its two dates.', 'Likely and major', 'Layla Haddad'],
        ['Scope disputes because Annex A is missing.', 'Possible and major', 'Layla Haddad'],
        ['The production environment is late because hosting is not approved.', 'Likely and moderate', 'Yousef Karim'],
      ],
    },
    decisions: ['Add a second developer to the integration with the hospital information system for eight weeks. Waiting for Omar Saleh since 9 March 2027.'],
    figures: { budget: 'Budget', spent: 'Spent', earned: 'Work done', forecast: 'If costs carry on' },
    sources: { budget: 'Budget lines', spent: 'Costs entered up to 28 February 2027', earned: 'Budget lines and the Schedule’s progress', forecast: 'Spent and work done' },
    forecast: { title: 'Likely to finish on 8 December 2027, after the contract date.', alt: 'Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (clause 4.4).', contract: '31 August 2027, clause 4.4', likely: 'Likely 8 December 2027', earliest: '26 September 2027 if the rest goes to plan', miss: 'Likely to miss the contract date' },
    budget: { title: 'SAR\u00a0406,500 spent for work worth SAR\u00a0374,400.', alt: 'SAR\u00a0406,500 spent for work worth SAR\u00a0374,400. If costs carry on as they have so far, the work will cost SAR\u00a03,908,653.85, against a budget of SAR\u00a03,600,000.', spent: 'SAR\u00a0406,500 spent', earned: 'SAR\u00a0374,400 of work done', budget: 'Budget SAR\u00a03,600,000', forecast: 'If costs carry on: SAR\u00a03,908,653.85', over: 'Likely to go over by SAR\u00a0308,653.85 at the pace so far' },
    milestones: { title: 'Solution design accepted is late, now expected on 4 April 2027.', alt: 'Project kick-off done on 17 January 2027; Solution design accepted late, due 7 March 2027; Integration complete due 30 April 2027; Go-live due 31 August 2027.', contract: 'Contract date · 31 Aug 2027 · clause 4.4', names: ['Project kick-off', 'Solution design accepted', 'Integration complete', 'Go-live'], late: 'Late' },
    statusSentence: 'Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (clause 4.4).',
    footer: 'Prepared with Almodeer',
  },
  ar: {
    title: 'التقرير الشهري',
    clientTitle: 'تقرير التقدّم للعميل',
    period: 'من 1 إلى 10 مارس 2027',
    headings: { summary: 'الملخص', status: 'الحالة وموعد الانتهاء المتوقَّع', milestones: 'المعالم', budget: 'المصروف من الميزانية مقابل العمل المنجز', risks: 'أهم المخاطر', decisions: 'القرارات' },
    summary: 'اكتمل انطلاق المشروع في 17 يناير 2027. وكان موعد قبول تصميم الحل في 7 مارس 2027، ولم يُقبَل بعد.',
    status: 'معرّض للخطر منذ 8 مارس 2027. كان موعد قبول تصميم الحل في 7 مارس 2027 (الملحق ب، M2)، ولم يُنجَز ولم يُقبَل بعد.',
    next: ['قبول تصميم الحل، المستحق في 7 مارس 2027 (الملحق ب، M2)', 'اكتمال التكامل، المستحق في 30 أبريل 2027 (الملحق ب، M3)'],
    risks: {
      header: ['الخطر', 'الاحتمال والأثر', 'المسؤول'],
      rows: [
        ['خُطّط لإصدار الاختبار على الموعد الخطأ من موعديه.', 'مرجّح وكبير', 'Layla Haddad'],
        ['خلافات على النطاق لأن الملحق أ مفقود.', 'ممكن وكبير', 'Layla Haddad'],
        ['تأخّرت بيئة الإنتاج لأن الاستضافة لم تُعتمد.', 'مرجّح ومتوسط', 'Yousef Karim'],
      ],
    },
    decisions: ['إضافة مطوّر ثانٍ إلى التكامل مع نظام معلومات المستشفى مدة ثمانية أسابيع. بانتظار Omar Saleh منذ 9 مارس 2027.'],
    figures: { budget: 'الميزانية', spent: 'المصروف', earned: 'قيمة العمل المنجز', forecast: 'إذا استمرت التكاليف هكذا' },
    sources: { budget: 'بنود الميزانية', spent: 'التكاليف المسجّلة حتى 28 فبراير 2027', earned: 'بنود الميزانية وتقدّم الجدول الزمني', forecast: 'المصروف وقيمة العمل المنجز' },
    forecast: { title: 'يُتوقَّع الانتهاء في 8 ديسمبر 2027، بعد موعد العقد.', alt: 'موعد الانتهاء المتوقَّع 8 ديسمبر 2027، أو 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة. وموعد العقد 31 أغسطس 2027 (البند 4.4).', contract: '31 أغسطس 2027، البند 4.4', likely: 'المتوقَّع 8 ديسمبر 2027', earliest: '26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة', miss: 'يُرجَّح أن يفوت موعد العقد' },
    budget: { title: 'أُنفق 406,500\u00a0ريال مقابل عمل قيمته 374,400\u00a0ريال.', alt: 'أُنفق 406,500\u00a0ريال مقابل عمل قيمته 374,400\u00a0ريال. وإذا استمرت التكاليف على معدلها الحالي فستبلغ التكلفة 3,908,653.85\u00a0ريال، والميزانية 3,600,000\u00a0ريال.', spent: 'أُنفق 406,500\u00a0ريال', earned: 'عمل قيمته 374,400\u00a0ريال', budget: 'الميزانية 3,600,000\u00a0ريال', forecast: 'إذا استمرت التكاليف هكذا: 3,908,653.85\u00a0ريال', over: 'يُرجَّح تجاوز الميزانية بمبلغ 308,653.85\u00a0ريال بالوتيرة الحالية' },
    milestones: { title: 'قبول تصميم الحل متأخر، ويُتوقَّع إنجازه في 4 أبريل 2027.', alt: 'انطلاق المشروع أُنجز في 17 يناير 2027؛ قبول تصميم الحل متأخر، وكان مستحقًا في 7 مارس 2027؛ اكتمال التكامل مستحق في 30 أبريل 2027؛ التشغيل مستحق في 31 أغسطس 2027.', contract: 'موعد العقد · 31 أغسطس 2027 · البند 4.4', names: ['انطلاق المشروع', 'قبول تصميم الحل', 'اكتمال التكامل', 'التشغيل'], late: 'متأخر' },
    statusSentence: 'موعد الانتهاء المتوقَّع 8 ديسمبر 2027، أو 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة. وموعد العقد 31 أغسطس 2027 (البند 4.4).',
    footer: 'أُعدّ في المدير',
  },
};

function charts(language: Locale): { forecast: ReportChart; budget: ReportChart; milestones: ReportChart } {
  const w = WORDS[language];
  const short = (iso: string) => formatDate(language, iso, 'medium');
  const dates = ['2027-01-17', '2027-03-07', '2027-04-30', '2027-08-31'];
  return {
    forecast: { kind: 'forecast', title: w.forecast.title, alt: w.forecast.alt, today: '2027-03-10', earliest: '2027-09-26', likely: '2027-12-08', contract: '2027-08-31', words: { today: messages(language).visuals.today, contract: w.forecast.contract, likely: w.forecast.likely, earliest: w.forecast.earliest, miss: w.forecast.miss } },
    budget: { kind: 'budget', title: w.budget.title, alt: w.budget.alt, plannedMinor: '360000000', spentMinor: '40650000', earnedMinor: '37440000', forecastMinor: '390865385', words: { spent: w.budget.spent, earned: w.budget.earned, budget: w.budget.budget, forecast: w.budget.forecast, over: w.budget.over } },
    milestones: {
      kind: 'milestones',
      title: w.milestones.title,
      alt: w.milestones.alt,
      today: '2027-03-10',
      contractDate: '2027-08-31',
      words: { today: messages(language).visuals.today, contract: w.milestones.contract },
      milestones: dates.map((d, i) => ({ id: `m${i}`, name: w.milestones.names[i]!, date: d, done: i === 0, late: i === 1, key: i === 3, dateText: i === 1 ? `${short(d)} · ${w.milestones.late}` : short(d) })),
    },
  };
}

/** One language's version of the sample report for an audience. */
export function sampleVersion(language: Locale, audience: ReportAudience): ReportVersion {
  const w = WORDS[language];
  const f = messages(language).reportFiles;
  const c = charts(language);
  const ours = audience !== 'client';
  const title = audience === 'client' ? w.clientTitle : w.title;
  const blocks: ReportBlock[] = [
    { type: 'heading', text: w.headings.summary },
    { type: 'paragraph', text: w.summary, field: 'summary' },
    { type: 'heading', text: w.headings.milestones },
    { type: 'chart', chart: c.milestones },
    { type: 'list', items: w.next, field: 'milestones.next' },
    { type: 'heading', text: w.headings.risks },
    { type: 'table', header: w.risks.header, rows: w.risks.rows, field: 'risks.top' },
  ];
  if (ours) {
    blocks.splice(2, 0, { type: 'heading', text: w.headings.status }, { type: 'paragraph', text: w.status }, { type: 'chart', chart: c.forecast });
    blocks.push(
      { type: 'heading', text: w.headings.budget },
      {
        type: 'figures',
        figures: [
          { label: w.figures.budget, value: sar(language, '360000000'), edited: null, source: w.sources.budget },
          { label: w.figures.spent, value: sar(language, '40650000'), edited: null, source: w.sources.spent },
          // Edited by hand in this sample, with the value Almodeer computed kept beside it.
          { label: w.figures.earned, value: sar(language, '38000000'), edited: { computed: sar(language, '37440000'), by: 'Hana Aziz' }, source: w.sources.earned },
          { label: w.figures.forecast, value: sar(language, '390865385'), edited: null, source: w.sources.forecast },
        ],
      },
      { type: 'chart', chart: c.budget },
      { type: 'heading', text: w.headings.decisions },
      { type: 'list', items: w.decisions, field: 'decisions' },
    );
  } else {
    blocks.push({ type: 'heading', text: w.headings.decisions }, { type: 'list', items: w.decisions, field: 'decisions' });
  }
  return {
    language,
    title,
    period: w.period,
    meta: [interpolate(f.preparedOn, { date: date(language, '2027-03-10') }), interpolate(f.preparedBy, { name: 'Hana Aziz' }), interpolate(f.approvedBy, { name: 'Layla Haddad', date: date(language, '2027-03-10') })],
    corrected: null,
    blocks,
    footer: w.footer,
    fields: {
      'org.name': 'Sarab Systems',
      'project.name': language === 'ar' ? 'بوابة قمر للمرضى' : 'Qamar patient portal',
      'project.code': 'QPP',
      'project.client': 'Qamar Health Cluster',
      'report.title': title,
      'report.period': w.period,
      'report.date': date(language, '2027-03-10'),
      // A client's report leaves out the status and the budget unless included on purpose (section 12.3).
      ...(ours ? { 'status.sentence': w.statusSentence, 'budget.forecast': sar(language, '390865385'), 'budget.total': sar(language, '360000000') } : {}),
    },
  };
}

/** The sample report for an audience, in English, Arabic or both side by side. */
export function sampleReport(languages: 'en' | 'ar' | 'both', audience: ReportAudience = 'sponsor', logo: ReportLogo | null = null): ReportDocument {
  const versions: ReportDocument['versions'] = languages === 'both' ? [sampleVersion('en', audience), sampleVersion('ar', audience)] : [sampleVersion(languages, audience)];
  return { audience, versions, logo };
}
