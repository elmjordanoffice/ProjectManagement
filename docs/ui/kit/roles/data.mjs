/**
 * The records these pages show beside `lib/project.mjs`: the people the shared file doesn't name, the three projects, the 28 commitments, the money, the benefits.
 * Every figure is the running app's own on Wednesday 10 March 2027. Where a page works a figure out, the sum stands beside it here.
 */
import { PEOPLE, MILESTONES, BESIDE } from '../lib/project.mjs';
import { L, date, shortDate, money } from '../lib/env.mjs';

/** [initials, name, side]. `us` is Sarab Systems, whoever is looking. */
export const WHO = {
  ...PEOPLE, layla: ['LH', 'Layla Haddad', 'us'], hana: ['HA', 'Hana Aziz', 'us'], lina: ['LF', 'Lina Farouk', 'us'], noura: ['NA', 'Noura Al-Faisal', 'us'], khalid: ['KM', 'Khalid Mansour', 'client'],
};
export const PARTY = { sarab: 'Sarab Systems', qamar: 'Qamar Health Cluster', bayan: 'Bayan Hosting' };

/** portfolio.list: contract date, likely finish at the pace so far, or the day it went live. */
export const PROJECTS = {
  qpp: { code: 'QPP', name: 'Qamar patient portal', client: 'Qamar Health Cluster', start: '2027-01-10', contract: '2027-08-31', likely: '2027-12-08', state: 'risk', since: '2027-03-08' },
  qlr: { code: 'QLR', name: 'Qamar lab results app', client: 'Qamar Health Cluster', start: '2026-03-01', contract: '2026-09-30', done: '2026-11-03', state: 'done', since: '2026-11-10' },
  wgr: { code: 'WGR', name: 'Wadi Ghaim refill app', client: 'Wadi Ghaim Pharmacies', start: '2027-01-03', contract: '2027-07-29', likely: '2027-07-15', state: 'done', since: '2026-12-31' },
};

/**
 * commitments.list: [name, due, owner, done %, state, owed to the client]. `kept` is finished, `late` is past its date, `lands` will land after its date by the plan,
 * `held` waits for something late, `open` is on its date.
 */
export const COMMITMENTS = [
  ['Confirm the sponsor and single point of contact', '2027-01-14', 'layla', 100, 'kept'],
  ['Mobilise the team and tools', '2027-01-14', 'hana', 100, 'kept'],
  ['Project kick-off', '2027-01-17', 'layla', 100, 'kept', 1],
  ['Requirements workshops', '2027-01-31', 'dana,yousef', 100, 'kept'],
  ['UX design and clickable prototype', '2027-02-10', 'dana', 50, 'late'],
  ['Write the solution design document', '2027-02-14', 'yousef', 60, 'late'],
  ['Set up development and test environments', '2027-02-21', 'tariq', 0, 'late'],
  ['Client review of the design', '2027-02-28', 'salma', 0, 'late'],
  ['Solution design accepted', '2027-03-07', 'layla', 0, 'late', 1],
  ['Build secure messaging', '2027-03-21', 'sami', 0, 'held'],
  ['Build appointment booking', '2027-04-11', 'tariq', 0, 'held'],
  ['Integrate with the hospital information system', '2027-04-18', 'sami,yousef', 0, 'lands'],
  ['Build test results and prescription renewals', '2027-04-25', 'tariq', 0, 'open'],
  ['Integration complete', '2027-04-30', 'yousef', 0, 'open', 1],
  ['Production environment ready', '2027-05-13', 'rami', 0, 'open'],
  ['Anonymised test data from the client', '2027-05-23', 'salma', 0, 'open'],
  ['System testing', '2027-06-06', 'lina', 0, 'open'],
  ['Release for user acceptance testing', '2027-06-15', 'yousef', 0, 'open', 1],
  ['Prepare the training materials', '2027-07-04', 'dana', 0, 'open'],
  ['Train forty client staff as trainers', '2027-07-18', 'hana', 0, 'open', 1],
  ['User acceptance testing', '2027-07-25', 'lina', 0, 'open'],
  ['Write the operations handbook', '2027-07-25', 'yousef', 0, 'open'],
  ['User acceptance testing complete', '2027-08-03', 'lina', 0, 'open', 1],
  ['Migrate data and rehearse go-live', '2027-08-22', 'tariq,yousef', 0, 'open'],
  ['Keep the phone booking line running', '2027-08-22', 'hana', 0, 'open'],
  ['Go-live', '2027-08-31', 'layla', 0, 'open', 1],
  ['Hypercare support', '2027-09-19', 'yousef,sami', 0, 'open'],
  ['Hand over and close the project', '2027-09-26', 'layla', 0, 'open', 1],
];

/** money.board: the budget's seven lines: [name, budget, spent, worth of the work done]. Worth is the share done of the line's budget: 53% of 480,000 is 254,400. */
export const LINES = [
  ['Start-up', 120000, 118500, 120000],
  ['Design', 480000, 288000, 254400],
  ['Build and integrate', 1350000, 0, 0],
  ['Hosting (Bayan Hosting)', 420000, 0, 0],
  ['Testing', 540000, 0, 0],
  ['Training and go-live', 330000, 0, 0],
  ['Warranty and handover', 360000, 0, 0],
];
export const MONEY = { budget: 3600000, spent: 406500, worth: 374400, forecast: 3908654, asPlanned: 3632100, to: '2027-02-28' };
export const COSTS = [['Design costs for February', 'Design', '2027-02-28', 192000], ['Design costs for January', 'Design', '2027-01-31', 96000], ['Start-up costs for January', 'Start-up', '2027-01-31', 118500]];

/** tasks.workload: days of work the Schedule gives each person a week, from 7 March, against the five a week holds. */
export const WEEKS = ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04', '2027-04-11', '2027-04-18', '2027-04-25'];
export const LOAD = { sami: [10, 10, 6, 5, 5, 5, 5, 1], tariq: [5, 9, 10, 10, 10, 6, 5, 1], yousef: [5, 5, 5, 5, 5, 5, 5, 1], rami: [0, 4, 5, 5, 5, 5, 5, 1], lina: [0, 0, 0, 0, 0, 0, 0, 4], dana: [0, 0, 0, 0, 0, 0, 0, 0], hana: [0, 0, 0, 0, 0, 0, 0, 0], layla: [0, 0, 0, 0, 0, 0, 0, 0] };

/** The five that are past their dates, in the order they hold each other up: the two designs first, then what waits for them. Never the order of the days. */
export const LATE = { holds: ['Write the solution design document', 'UX design and clickable prototype'], behind: ['Set up development and test environments', 'Client review of the design', 'Solution design accepted'] };
export const find = (name) => COMMITMENTS.find((c) => c[0] === name);
/** What waits on the two: three are late already, sixteen are still ahead of their dates. */
export const WAITING = { late: 3, ahead: 16 };
/** The contract's own dates a month, for the end of a phone's line of stones. June has two until one is agreed. */
export const CONTRACT_DAYS = () => ({ '2027-01': shortDate('2027-01-17'), '2027-03': shortDate('2027-03-07'), '2027-04': shortDate('2027-04-30'), '2027-05': shortDate('2027-05-15'), '2027-06': L('15 or 22 Jun', '15 أو 22 يونيو'), '2027-08': L('3 and 31 Aug', '3 و31 أغسطس') });
/** The contract's dates that land after their day: six, as Report and Health count them. The production environment is the hosting company's, in Annex B. */
export const SLIPS = () => [...MILESTONES.filter((m) => !m.done), BESIDE].sort((a, b) => a.due.localeCompare(b.due)).map((m) => ({ name: m.name, due: m.due, open: m.open, lands: m.plan, ...(m.name === BESIDE.name ? { note: L('The contract says 15 May, a Saturday', 'في العقد 15 مايو، ويوافق يوم سبت') } : {}) }));

/** What each person does here, as a function and never as a gendered title: the app holds a name and a role, and no more. */
export const ROLES = () => ({
  layla: L('Project manager', 'إدارة المشروع'), hana: L('Co-manager, PMO analyst', 'إدارة مشاركة، وتحليل مكتب المشاريع'), yousef: L('Technical lead', 'القيادة التقنية'), dana: L('UX designer', 'تصميم تجربة المستخدم'), sami: L('Integration engineer', 'هندسة التكامل'), tariq: L('Software engineer', 'هندسة البرمجيات'), lina: L('Test lead', 'قيادة الاختبار'), omar: L('Sponsor, delivery director', 'الراعي، وإدارة التسليم'),
  salma: L('Director of digital health', 'إدارة الصحة الرقمية'), khalid: L('Procurement manager', 'إدارة المشتريات'), rami: L('Account manager', 'إدارة الحساب'),
});

/**
 * Project health: the seven areas in the app's order, each with the state of its checks, worst first, and its reason in one line. Report draws the same stones from the same
 * records, so `check.mjs` compares the two tables: the page with the detail never says something else than the page that leads to it.
 */
export const HEALTH = () => [
  { id: 'schedule', name: L('Schedule', 'الجدول الزمني'), why: L('<b class="b latew nb">99 days late</b> at the pace so far', '<b class="b latew nb">متأخر 99 يومًا</b> بالوتيرة الحالية'), checks: [
    ['late', L('One contract date is missed', 'فات موعد واحد في العقد')], ['late', L(`At the pace so far, go-live lands on ${date('2027-12-08')}, <b class="b latew nb">99 days late</b>`, `بالوتيرة الحالية يقع التشغيل في ${date('2027-12-08')}، <b class="b latew nb">متأخرًا 99 يومًا</b>`)], ['risk', L('Five more land late if the rest goes to plan', 'خمسة أخرى تتأخر إذا سار باقي العمل وفق الخطة')], ['risk', L('The prototype was said to be at risk on 4 March', 'قيل في 4 مارس إن النموذج التفاعلي معرّض للخطر')], ['done', L('No dependency is past its date', 'لا اعتمادية تجاوزت موعدها')], ['none', L('Our other duties have no dates yet', 'بقية التزاماتنا بلا مواعيد بعد')]] },
  { id: 'stakeholders', name: L('Stakeholders', 'أصحاب المصلحة'), why: L('No word from the client since 17 February', 'لا خبر من العميل منذ 17 فبراير'), checks: [
    ['risk', L('Two parties have no message planned', 'طرفان بلا رسالة مخططة')], ['risk', L('Nothing recorded from Qamar since 17 February', 'لا شيء مسجّل من العميل منذ 17 فبراير')], ['risk', L('One date owed to the client is late', 'موعد واحد مستحق للعميل متأخر')], ['none', L('No report is on a schedule yet', 'لا تقرير مجدول بعد')], ['none', L('Nobody’s engagement is set yet', 'لم يُحدَّد مستوى مشاركة أحد بعد')]] },
  { id: 'risk', name: L('Risk', 'المخاطر'), why: L('2 assumptions past the date to check them', 'افتراضان تجاوزا موعد التحقق'), checks: [
    ['late', L('Two assumptions are past the date to check them', 'افتراضان تجاوزا موعد التحقق')], ['risk', L('Two risks have no review date', 'خطران بلا موعد مراجعة')], ['done', L('No risk is past its review date', 'لا خطر تجاوز موعد مراجعته')], ['none', L('No issue is recorded yet', 'لا مشكلات مسجّلة بعد')]] },
  { id: 'finance', name: L('Finance', 'المالية'), why: L(`<b class="b latew nb">${money(308654)} over</b> at the cost so far`, `<b class="b latew nb">زيادة ${money(308654)}</b> بمعدل الإنفاق الحالي`), checks: [
    ['late', L(`<b class="b latew nb">${money(308654)} over</b> at the cost so far`, `<b class="b latew nb">زيادة ${money(308654)}</b> بمعدل الإنفاق الحالي`)], ['done', L('No line is over its own budget yet', 'لا بند تجاوز ميزانيته بعد')], ['done', L('Nothing accepted waits for its payment request', 'لا قبول بانتظار طلب دفعته')], ['done', L('No payment is overdue', 'لا دفعة متأخرة')]] },
  { id: 'resources', name: L('Resources', 'الموارد'), why: L('Two people hold more than their week', 'لدى شخصين أكثر من سعة أسبوعهما'), checks: [
    ['risk', L('Two people are over five days, this week or next', 'شخصان فوق خمسة أيام، هذا الأسبوع أو التالي')], ['done', L('Every unfinished task has someone', 'لكل مهمة مفتوحة شخص يعمل عليها')], ['none', L('Responsibilities are not set yet', 'لم تُحدَّد المسؤوليات بعد')]] },
  { id: 'scope', name: L('Scope', 'النطاق'), why: L('5 deliverables without acceptance criteria', '5 مُخرَجات بلا معايير قبول'), checks: [
    ['risk', L('Five deliverables have no acceptance criteria', 'خمسة مُخرَجات بلا معايير قبول')], ['done', L('No client request waits for an answer', 'لا طلب من العميل بانتظار رد')], ['none', L('No quality check is recorded yet', 'لا فحص جودة مسجّل بعد')]] },
  { id: 'governance', name: L('Governance', 'الحوكمة'), why: L('Fine', 'سليمة'), checks: [['done', L('No decision is past its date', 'لا قرار تجاوز موعده')], ['done', L('Every agreed change was sent', 'أُرسل كل تغيير متفق عليه')]] },
];
/** The open risks and the assumptions behind the second and the first of those checks. The running app's word on the first risk is its approval date, not a review. */
export const RISKS = () => [['The production environment is late because hosting is not approved.', L('No review date. The approval is needed by 15 March.', 'بلا موعد مراجعة. الموافقة مطلوبة بحلول 15 مارس.')], ['Integration slips while test environments are unavailable.', L('No review date', 'بلا موعد مراجعة')]];
export const ASSUMED = () => [['The client names its sponsor and single point of contact on time.', '2027-01-10'], ['Test environments of the hospital information system are available when integration starts.', '2027-03-01']];
/** What clause 4.1 lists, in its order: [name, the clause with its date, the milestone that would deliver it, its day, the share of the fee its acceptance releases, who does the work]. */
export const DELIVERABLES = [['Solution design document', '4.2', 'Solution design accepted', '2027-03-07', 20, 'yousef'], ['Release for user acceptance testing', '4.3', 'Release for user acceptance testing', '2027-06-15', 30, 'yousef'], ['Production release', '4.1', 'Go-live', '2027-08-31', 30, 'tariq'], ['Training materials', '4.1', 'Train forty client staff as trainers', '2027-07-18', 0, 'dana'], ['Operations handbook', '4.1', 'Hand over and close the project', '2027-09-26', 0, 'yousef']];
