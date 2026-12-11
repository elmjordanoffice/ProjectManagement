/**
 * HAND-WRITTEN APPROVED REPORTS for delivering reports (docs/reports-and-sponsor.md sections 12.5 to
 * 12.8), written by the test harness, not by Deputy and not composed from the project: the demo's
 * client progress report and monthly report, in English and Arabic side by side, and a steering
 * committee pack for the client, in English. A person wrote their words from the demo figures in the
 * design note; they are fictional test data. Each report's content is in the shape its files and its
 * live link page read (packages/domain/src/reportDelivery.ts): its blocks' words in each language, its
 * figures as shown, its charts' data and the logo it was approved with.
 *
 * Until report preparation is merged, the server tests and the browser journeys write these straight
 * to the database, as the table owner acting as each person, through the functions the app uses.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { DEMO } from '../seed/demo';

const U = DEMO.users;

function fixtureId(key: string): string {
  const h = createHash('sha256').update(`almodeer-report-files-fixture:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a230a0-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** A live link's token: 32 bytes as base64url, as the server draws them. */
const tokenOf = (key: string) => createHash('sha256').update(`almodeer-report-files-fixture:token:${key}`).digest('base64url');

export const REPORT_FILES = {
  client: fixtureId('client-progress'),
  monthly: fixtureId('monthly'),
  steering: fixtureId('steering'),
  /** A draft, which nothing may export, link or mark sent. */
  draft: fixtureId('draft'),
  tokens: { live: tokenOf('live'), expired: tokenOf('expired') },
} as const;

export const TODAY = '2027-03-10';

type Words = { en?: string; ar?: string };
const w = (en: string, ar: string): Words => ({ en, ar });
const en = (text: string): Words => ({ en: text });

export interface LogoRef {
  key: string;
  sha256: string;
  type: 'image/png' | 'image/jpeg';
}

type Figure = {
  key: string;
  label: Words;
  unit: string;
  measure: string;
  computed: unknown;
  shown: Words;
  edited?: { value: unknown; shown: Words; by: string; byId: string };
  source?: Words;
};

const HEADINGS = {
  summary: w('Summary', 'الملخص'),
  status: w('Status and finish forecast', 'الحالة وموعد الانتهاء المتوقَّع'),
  milestones: w('Milestones', 'المعالم'),
  budget: w('Budget against work done', 'المصروف من الميزانية مقابل العمل المنجز'),
  risks: w('Top risks', 'أهم المخاطر'),
  weOwe: w('What we owe you', 'ما علينا لكم'),
  youOwe: w('What we need from you', 'ما نحتاجه منكم'),
  decisions: w('Decisions', 'القرارات'),
};

const SUMMARY = w(
  'Project kick-off was completed on 17 January 2027. Solution design accepted was due on 7 March 2027 and is not yet accepted.',
  'اكتمل انطلاق المشروع في 17 يناير 2027. وكان موعد قبول تصميم الحل في 7 مارس 2027، ولم يُقبَل بعد.',
);

const NEXT = [
  w('Solution design accepted, due 7 March 2027 (Annex B, M2)', 'قبول تصميم الحل، المستحق في 7 مارس 2027 (الملحق ب، M2)'),
  w('Integration complete, due 30 April 2027 (Annex B, M3)', 'اكتمال التكامل، المستحق في 30 أبريل 2027 (الملحق ب، M3)'),
];

const RISK_HEADER = [w('Risk', 'الخطر'), w('Likelihood and impact', 'الاحتمال والأثر'), w('Owner', 'المسؤول')];
const RISK_ROWS = {
  testing: [w('The testing release is planned for the wrong one of its two dates.', 'خُطّط لإصدار الاختبار على الموعد الخطأ من موعديه.'), w('Likely and major', 'مرجّح وكبير'), w('Layla Haddad', 'Layla Haddad')],
  annex: [w('Scope disputes because Annex A is missing.', 'خلافات على النطاق لأن الملحق أ مفقود.'), w('Possible and major', 'ممكن وكبير'), w('Layla Haddad', 'Layla Haddad')],
  hosting: [
    w('The production environment is late because hosting is not approved.', 'تأخّرت بيئة الإنتاج لأن الاستضافة لم تُعتمد.'),
    w('Likely and moderate', 'مرجّح ومتوسط'),
    w('Yousef Karim', 'Yousef Karim'),
  ],
};

function milestoneChart(language: 'en' | 'ar') {
  const ar = language === 'ar';
  const names = ar ? ['انطلاق المشروع', 'قبول تصميم الحل', 'اكتمال التكامل', 'التشغيل'] : ['Project kick-off', 'Solution design accepted', 'Integration complete', 'Go-live'];
  const dates = ['2027-01-17', '2027-03-07', '2027-04-30', '2027-08-31'];
  const short = ar ? ['17 يناير 2027', '7 مارس 2027 · متأخر', '30 أبريل 2027', '31 أغسطس 2027'] : ['17 Jan 2027', '7 Mar 2027 · Late', '30 Apr 2027', '31 Aug 2027'];
  return {
    kind: 'milestones' as const,
    title: ar ? 'قبول تصميم الحل متأخر عن موعده.' : 'Solution design accepted is late.',
    alt: ar
      ? 'انطلاق المشروع أُنجز في 17 يناير 2027؛ قبول تصميم الحل متأخر، وكان مستحقًا في 7 مارس 2027؛ اكتمال التكامل مستحق في 30 أبريل 2027؛ التشغيل مستحق في 31 أغسطس 2027.'
      : 'Project kick-off done on 17 January 2027; Solution design accepted late, due 7 March 2027; Integration complete due 30 April 2027; Go-live due 31 August 2027.',
    today: TODAY,
    contractDate: '2027-08-31',
    words: { today: ar ? 'اليوم' : 'Today', contract: ar ? 'موعد العقد · 31 أغسطس 2027 · البند 4.4' : 'Contract date · 31 Aug 2027 · clause 4.4' },
    milestones: dates.map((date, i) => ({ id: `m${i + 1}`, name: names[i]!, date, done: i === 0, late: i === 1, key: i === 3, dateText: short[i]! })),
  };
}

function forecastChart(language: 'en' | 'ar') {
  const ar = language === 'ar';
  return {
    kind: 'forecast' as const,
    title: ar ? 'يُتوقَّع الانتهاء في 8 ديسمبر 2027، بعد موعد العقد.' : 'Likely to finish on 8 December 2027, after the contract date.',
    alt: ar
      ? 'موعد الانتهاء المتوقَّع 8 ديسمبر 2027، أو 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة. وموعد العقد 31 أغسطس 2027 (البند 4.4).'
      : 'Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (clause 4.4).',
    today: TODAY,
    earliest: '2027-09-26',
    likely: '2027-12-08',
    contract: '2027-08-31',
    words: {
      today: ar ? 'اليوم' : 'Today',
      contract: ar ? '31 أغسطس 2027، البند 4.4' : '31 August 2027, clause 4.4',
      likely: ar ? 'المتوقَّع 8 ديسمبر 2027' : 'Likely 8 December 2027',
      earliest: ar ? '26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة' : '26 September 2027 if the rest goes to plan',
      miss: ar ? 'يُرجَّح أن يفوت موعد العقد' : 'Likely to miss the contract date',
    },
  };
}

function budgetChart(language: 'en' | 'ar') {
  const ar = language === 'ar';
  return {
    kind: 'budget' as const,
    title: ar ? 'أُنفق 406,500.00 ريال مقابل عمل قيمته 374,400.00 ريال.' : 'SAR 406,500.00 spent for work worth SAR 374,400.00.',
    alt: ar
      ? 'أُنفق 406,500.00 ريال مقابل عمل قيمته 374,400.00 ريال. وبمعدل الإنفاق الحالي ستبلغ التكلفة 3,908,653.85 ريال، والميزانية 3,600,000.00 ريال.'
      : 'SAR 406,500.00 spent for work worth SAR 374,400.00. At the rate so far the work will cost SAR 3,908,653.85, against a budget of SAR 3,600,000.00.',
    plannedMinor: '360000000',
    spentMinor: '40650000',
    earnedMinor: '37440000',
    forecastMinor: '390865385',
    words: {
      spent: ar ? 'أُنفق 406,500.00 ريال' : 'SAR 406,500.00 spent',
      earned: ar ? 'عمل قيمته 374,400.00 ريال' : 'SAR 374,400.00 of work done',
      budget: ar ? 'الميزانية 3,600,000.00 ريال' : 'Budget SAR 3,600,000.00',
      forecast: ar ? 'بمعدل الإنفاق الحالي: 3,908,653.85 ريال' : 'At the rate so far: SAR 3,908,653.85',
      over: ar ? 'تتجاوز الميزانية بمبلغ 308,653.85 ريال' : 'Over budget by SAR 308,653.85',
    },
  };
}

/** A chart in the languages a report is in. */
function chart(make: (language: 'en' | 'ar') => object, languages: 'en' | 'both') {
  return { type: 'chart', chart: languages === 'both' ? { en: make('en'), ar: make('ar') } : { en: make('en') } };
}

/** Keeps only the English of each words object, for a report in English alone. */
function englishOnly<T>(value: T): T {
  if (Array.isArray(value)) return value.map(englishOnly) as T;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if ('en' in o && 'ar' in o && Object.keys(o).length === 2 && typeof o.en === 'string') return { en: o.en } as T;
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, englishOnly(v)])) as T;
  }
  return value;
}

const MILESTONES_LATE: Figure = {
  key: 'milestones.late',
  label: w('Milestones late', 'المعالم المتأخرة'),
  unit: 'count',
  measure: 'milestones_missed',
  computed: 1,
  shown: w('1 of 4', '1 من 4'),
  source: w('The Schedule and its contract dates', 'الجدول الزمني ومواعيد العقد'),
};

const STATUS_FIGURES: Figure[] = [
  { key: 'status.word', label: w('Status', 'الحالة'), unit: 'text', measure: 'status_snapshot', computed: 'at_risk', shown: w('At risk since 8 March 2027', 'معرّض للخطر منذ 8 مارس 2027'), source: w('The status snapshot of 10 March 2027', 'لقطة الحالة في 10 مارس 2027') },
  {
    key: 'status.sentence',
    label: w('Finish forecast', 'موعد الانتهاء المتوقَّع'),
    unit: 'text',
    measure: 'status_snapshot',
    computed: 'likely_after_contract',
    shown: w(
      'Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (clause 4.4).',
      'موعد الانتهاء المتوقَّع 8 ديسمبر 2027، أو 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة. وموعد العقد 31 أغسطس 2027 (البند 4.4).',
    ),
    source: w('The finish forecast of 10 March 2027', 'توقّع موعد الانتهاء في 10 مارس 2027'),
  },
];

const BUDGET_FIGURES: Figure[] = [
  { key: 'budget.total', label: w('Budget', 'الميزانية'), unit: 'minor', measure: 'budget_summary', computed: '360000000', shown: w('SAR 3,600,000.00', '3,600,000.00 ريال'), source: w('Budget lines', 'بنود الميزانية') },
  { key: 'budget.spent', label: w('Spent', 'المصروف'), unit: 'minor', measure: 'budget_summary', computed: '40650000', shown: w('SAR 406,500.00', '406,500.00 ريال'), source: w('Costs entered up to 28 February 2027', 'التكاليف المسجّلة حتى 28 فبراير 2027') },
  {
    key: 'budget.work_done',
    label: w('Work done', 'قيمة العمل المنجز'),
    unit: 'minor',
    measure: 'budget_summary',
    computed: '37440000',
    shown: w('SAR 374,400.00', '374,400.00 ريال'),
    // Edited by hand by Hana Aziz, with the value Almodeer computed kept beside it.
    edited: { value: '38000000', shown: w('SAR 380,000.00', '380,000.00 ريال'), by: 'Hana Aziz', byId: U.hana.id },
    source: w('Budget lines and the Schedule’s progress', 'بنود الميزانية وتقدّم الجدول الزمني'),
  },
  { key: 'budget.forecast', label: w('At the rate so far', 'بمعدل الإنفاق الحالي'), unit: 'minor', measure: 'budget_summary', computed: '390865385', shown: w('SAR 3,908,653.85', '3,908,653.85 ريال'), source: w('Spent and work done', 'المصروف وقيمة العمل المنجز') },
];

type Spec = {
  id: string;
  kind: string;
  audience: string;
  title: string;
  /** The title in each of the report's languages. */
  titles: Words;
  language: 'en' | 'both';
  toParty: string | null;
  blocks: object[];
  figures: Figure[];
  entries: string[];
  included: string[];
};

/** The content as the database fingerprints it: the blocks, each figure as shown, the entries and what was included on purpose. */
export function contentOf(spec: Spec, logo: LogoRef | null): Record<string, unknown> {
  const content = {
    kind: 'report',
    title: spec.titles,
    blocks: spec.blocks,
    figures: Object.fromEntries(
      spec.figures.map((f) => [
        f.key,
        {
          value: f.edited ? f.edited.value : f.computed,
          edited: Boolean(f.edited),
          label: f.label,
          shown: f.edited ? f.edited.shown : f.shown,
          ...(f.edited ? { computed: f.shown, editedBy: f.edited.by } : {}),
          ...(f.source ? { source: f.source } : {}),
        },
      ]),
    ),
    entries: spec.entries,
    includedOnPurpose: spec.included,
    logo,
  };
  return spec.language === 'both' ? content : englishOnly(content);
}

/** The client progress report, to Qamar Health Cluster, in both languages: what the client may read. */
export function clientProgress(entries: string[]): Spec {
  return {
    id: REPORT_FILES.client,
    kind: 'client_progress',
    audience: 'client',
    title: 'Progress report 1',
    titles: w('Progress report 1', 'تقرير التقدّم 1'),
    language: 'both',
    toParty: DEMO.partyClient,
    blocks: [
      { key: 'heading' },
      { key: 'summary', heading: HEADINGS.summary, parts: [{ type: 'paragraph', text: SUMMARY, field: 'summary' }] },
      {
        key: 'milestones',
        heading: HEADINGS.milestones,
        parts: [{ type: 'figures', keys: ['milestones.late'] }, chart(milestoneChart, 'both'), { type: 'list', items: NEXT, field: 'milestones.next' }],
      },
      {
        key: 'we_owe',
        heading: HEADINGS.weOwe,
        parts: [{ type: 'list', field: 'we_owe', items: [w('The solution design document, revised after your review, by 17 March 2027', 'وثيقة تصميم الحل بعد مراجعتها وفق ملاحظاتكم، بحلول 17 مارس 2027')] }],
      },
      {
        key: 'you_owe',
        heading: HEADINGS.youOwe,
        parts: [{ type: 'list', field: 'you_owe', items: [w('Your acceptance of the solution design, due 7 March 2027', 'قبولكم لتصميم الحل، وكان مستحقًا في 7 مارس 2027')] }],
      },
      { key: 'risks', heading: HEADINGS.risks, parts: [{ type: 'table', header: RISK_HEADER, rows: [RISK_ROWS.annex], field: 'risks.top' }] },
    ],
    figures: [MILESTONES_LATE],
    entries,
    included: [],
  };
}

/** The monthly report for Omar Saleh, the sponsor, in both languages, holding the budget and the internal risks. */
export function monthly(entries: string[]): Spec {
  return {
    id: REPORT_FILES.monthly,
    kind: 'monthly',
    audience: 'sponsor',
    title: 'Monthly report, March 2027',
    titles: w('Monthly report, March 2027', 'التقرير الشهري، مارس 2027'),
    language: 'both',
    toParty: null,
    blocks: [
      { key: 'heading' },
      { key: 'summary', heading: HEADINGS.summary, parts: [{ type: 'paragraph', text: SUMMARY, field: 'summary' }] },
      {
        key: 'status',
        heading: HEADINGS.status,
        parts: [{ type: 'figures', keys: ['status.word'] }, { type: 'paragraph', text: STATUS_FIGURES[1]!.shown }, chart(forecastChart, 'both')],
      },
      {
        key: 'milestones',
        heading: HEADINGS.milestones,
        parts: [{ type: 'figures', keys: ['milestones.late'] }, chart(milestoneChart, 'both'), { type: 'list', items: NEXT, field: 'milestones.next' }],
      },
      { key: 'budget', heading: HEADINGS.budget, parts: [{ type: 'figures', keys: BUDGET_FIGURES.map((f) => f.key) }, chart(budgetChart, 'both')] },
      { key: 'risks', heading: HEADINGS.risks, parts: [{ type: 'table', header: RISK_HEADER, rows: [RISK_ROWS.testing, RISK_ROWS.annex, RISK_ROWS.hosting], field: 'risks.top' }] },
    ],
    figures: [...STATUS_FIGURES, MILESTONES_LATE, ...BUDGET_FIGURES],
    entries,
    included: [],
  };
}

/** The steering committee pack, written for the client, in English, with the decisions for the committee included on purpose and no budget. */
export function steering(entries: string[]): Spec {
  return {
    id: REPORT_FILES.steering,
    kind: 'steering_pack',
    audience: 'client',
    title: 'Steering committee pack, March 2027',
    titles: en('Steering committee pack, March 2027'),
    language: 'en',
    toParty: DEMO.partyClient,
    blocks: [
      { key: 'heading' },
      { key: 'summary', heading: HEADINGS.summary, parts: [{ type: 'paragraph', text: SUMMARY, field: 'summary' }] },
      { key: 'milestones', heading: HEADINGS.milestones, parts: [chart(milestoneChart, 'en'), { type: 'list', items: NEXT, field: 'milestones.next' }] },
      { key: 'risks', heading: HEADINGS.risks, parts: [{ type: 'table', header: RISK_HEADER, rows: [RISK_ROWS.annex], field: 'risks.top' }] },
      {
        key: 'decisions',
        heading: en('Decisions for the committee'),
        parts: [{ type: 'list', field: 'decisions', items: [en('Hold one review workshop with the client for the solution design.')] }],
      },
    ],
    figures: [],
    entries,
    included: ['decisions'],
  };
}

/** Runs one statement, as a test's query or a client's does. */
type Run = (text: string, params?: readonly unknown[]) => Promise<pg.QueryResult>;

const actAs = (run: Run, user: string) => run("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, DEMO.org]);

/** Writes a report as a draft, as Layla Haddad, with its row and figures. */
export async function draftReport(run: Run, spec: Spec, logo: LogoRef | null): Promise<void> {
  await actAs(run, U.layla.id);
  await run(
    `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, period_from, period_to, content, created_by)
     values ($1, $2, $3, 'report', $4, $5, $6, '2027-03-01', $7, $8, $9)`,
    [spec.id, DEMO.org, DEMO.project, spec.title, spec.language, spec.toParty, TODAY, contentOf(spec, logo), U.layla.id],
  );
  await run('insert into report (outgoing_id, org_id, project_id, kind, audience) values ($1, $2, $3, $4, $5)', [spec.id, DEMO.org, DEMO.project, spec.kind, spec.audience]);
  for (const f of spec.figures) {
    await run(
      `insert into report_figure (id, org_id, project_id, report_id, key, label, unit, source, computed, edited, edited_by, edited_at)
       values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        DEMO.org,
        DEMO.project,
        spec.id,
        f.key,
        f.label.en,
        f.unit,
        { measure: f.measure },
        JSON.stringify(f.computed),
        f.edited ? JSON.stringify(f.edited.value) : null,
        f.edited ? f.edited.byId : null,
        f.edited ? new Date() : null,
      ],
    );
  }
}

/** Approves a draft as Layla Haddad, the project manager. */
export async function approveReport(run: Run, id: string): Promise<void> {
  await actAs(run, U.layla.id);
  await run('select app.approve_outgoing($1, (select version from outgoing where id = $1))', [id]);
}

/**
 * A 7-day link made eight days ago, as the project manager would have made it then: the clock has
 * since moved past its expiry. Written as the table owner, since app.make_report_link dates a link now.
 */
export async function insertExpiredLink(run: Run, report: string, token: string): Promise<void> {
  await run(
    `insert into report_link (id, org_id, project_id, report_id, token_hash, approval_hash, expires_at, created_by, created_at)
     select app.uuidv7(), o.org_id, o.project_id, o.id, encode(sha256(convert_to($2, 'UTF8')), 'hex'), o.content_hash, now() - interval '1 day', $3, now() - interval '8 days'
     from outgoing o where o.id = $1`,
    [report, token, U.layla.id],
  );
}

/**
 * The fixture for the browser journeys: the client progress report and the monthly report approved,
 * the client progress report marked sent to Salma Rahman and Khalid Mansour, a 30-day live link to it
 * and a 7-day one made eight days ago, so expired. Carries the organisation's logo when it has one.
 * Written once: a second run finds it written and changes nothing.
 */
export async function insertReportFilesJourneyFixture(c: pg.Client): Promise<void> {
  const run: Run = (text, params) => c.query(text, params as unknown[]);
  await c.query('begin');
  try {
    if ((await c.query('select 1 from outgoing where id = $1', [REPORT_FILES.client])).rows.length > 0) {
      await c.query('commit');
      return;
    }
    const org = (await c.query('select logo_key, logo_sha256, logo_type from organisation where id = $1', [DEMO.org])).rows[0];
    const logo: LogoRef | null = org?.logo_key ? { key: org.logo_key, sha256: org.logo_sha256, type: org.logo_type } : null;
    for (const spec of [clientProgress([]), monthly([])]) {
      await draftReport(run, spec, logo);
      await approveReport(run, spec.id);
    }
    await run("select app.mark_outgoing_sent($1, (select version from outgoing where id = $1), $2, '{}'::project_role[], null, null, $3)", [
      REPORT_FILES.client,
      TODAY,
      JSON.stringify([
        { name: 'Salma Rahman', party: 'Qamar Health Cluster', personId: DEMO.people.salma, partyId: DEMO.partyClient },
        { name: 'Khalid Mansour', party: 'Qamar Health Cluster', personId: DEMO.people.khalid, partyId: DEMO.partyClient },
      ]),
    ]);
    await run('select app.make_report_link($1, $2, 30)', [REPORT_FILES.client, REPORT_FILES.tokens.live]);
    await insertExpiredLink(run, REPORT_FILES.client, REPORT_FILES.tokens.expired);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
}
