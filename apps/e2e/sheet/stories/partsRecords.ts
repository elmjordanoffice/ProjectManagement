import type { Person } from '@/kit';

/** The demo project's own records, as the parts' stories need them. Names stand as they were typed. */

export const TODAY = '2027-03-10';

const person = (name: string, initials: string, side: Person['side']): Person => ({ name, initials, side });
export const people = {
  layla: person('Layla Haddad', 'LH', 'you'),
  yousef: person('Yousef Karim', 'YK', 'us'),
  dana: person('Dana Yassin', 'DY', 'us'),
  sami: person('Sami Odeh', 'SO', 'us'),
  tariq: person('Tariq Habib', 'TH', 'us'),
  omar: person('Omar Saleh', 'OS', 'us'),
  salma: person('Salma Rahman', 'SR', 'client'),
  rami: person('Rami Aoun', 'RA', 'vendor'),
};

/** What the contract says, where a fact on a page rests on it. */
export const clauses: Record<string, { label: [string, string]; place: string; quote: readonly [string, string, string]; note?: [string, string] }> = {
  '1.1': { label: ['Clause 1.1', 'البند 1.1'], place: 'Services agreement, page 1', quote: ['“Portal” means the web and mobile patient portal ', 'described in Annex A', '.'] },
  '4.3': { label: ['Clause 4.3', 'البند 4.3'], place: 'Services agreement, page 2', quote: ['The release for user acceptance testing is due on ', '15 June 2027', '.'] },
  '6.2': { label: ['Clause 6.2', 'البند 6.2'], place: 'Services agreement, page 3', quote: ['The Supplier shall send the Client a written progress report ', 'every two weeks', '.'] },
  'B.2': { label: ['Annex B, B.2', 'الملحق B، B.2'], place: 'Annex B, page 1', quote: ['', 'M4 Release for user acceptance testing: 22 June 2027.', ' M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.'] },
  'B.3': { label: ['Annex B, B.3', 'الملحق B، B.3'], place: 'Annex B, page 1', quote: ['The Supplier reports progress to the steering committee ', 'monthly', '.'] },
  'B.4': { label: ['Annex B, B.4', 'الملحق B، B.4'], place: 'Annex B, page 1', quote: ['The production environment will be hosted by Bayan Hosting in its Riyadh data centre, ', 'subject to the Client’s written approval', ' under clause 11.2.'] },
  'B.5': {
    label: ['Annex B, B.5', 'الملحق B، B.5'],
    place: 'Annex B, page 1',
    quote: ['The hosting subcontractor shall have the production environment ready ', 'by 15 May 2027', '.'],
    note: ['15 May is a Saturday, so the Schedule holds 13 May, the last working day before it.', '15 مايو يوم سبت، ولذلك يحمل الجدول الزمني 13 مايو، آخر يوم عمل قبله.'],
  },
  D1: { label: ['Dependency D1', 'الاعتمادية D1'], place: 'Risks and issues', quote: ['The client’s written approval of the hosting company, ', 'needed by 15 March 2027', '.'] },
};

/** A long name in each language, as people type them. */
export const long = {
  en: 'Data migration from the old portal: patients, appointments, messages and invoices, with a trial run on anonymised data',
  ar: 'نقل البيانات من البوابة القديمة: المرضى والمواعيد والرسائل والفواتير، مع تشغيل تجريبي على بيانات مجهولة الهوية',
};

/** The register of risks and issues, in the groups that say when each entry bites. `state` is how it stands today. */
export const register: readonly { title: [string, string]; entries: readonly { id: string; name: string; note: [string, string]; state: 'late' | 'risk' | 'open' }[] }[] = [
  {
    title: ['Past the date to check', 'تجاوزت موعد المراجعة'],
    entries: [
      { id: 'R4', name: 'The client names its sponsor and single point of contact on time.', note: ['No owner · to check by 10 January', 'بلا مسؤول · للمراجعة بحلول 10 يناير'], state: 'late' },
      { id: 'R5', name: 'Test environments of the hospital information system are available from the first week of the integration, with anonymised patients.', note: ['No owner · to check by 1 March', 'بلا مسؤول · للمراجعة بحلول 1 مارس'], state: 'late' },
    ],
  },
  {
    title: ['In the next month', 'خلال الشهر القادم'],
    entries: [
      { id: 'R1', name: 'The production environment is late because hosting is not approved.', note: ['Approval needed by 15 March', 'الاعتماد مطلوب بحلول 15 مارس'], state: 'risk' },
      { id: 'D1', name: 'The client’s written approval of the hosting company.', note: ['No owner · needed by 15 March', 'بلا مسؤول · مطلوبة بحلول 15 مارس'], state: 'risk' },
    ],
  },
  { title: ['Later', 'لاحقًا'], entries: [{ id: 'R6', name: 'The client supplies anonymised test data before testing starts.', note: ['No owner · to check by 7 June', 'بلا مسؤول · للمراجعة بحلول 7 يونيو'], state: 'risk' }] },
  { title: ['No date', 'بلا موعد'], entries: [{ id: 'R2', name: 'Integration slips while test environments are unavailable.', note: ['No review date', 'بلا موعد للمراجعة'], state: 'open' }] },
];

/** The project's work, as the Schedule and the full table hold it. */
export const work: readonly { id: string; name: string; who: string; due: string; plan: string; done: number; waits: string | null }[] = [
  { id: '1', name: 'Write the solution design document', who: 'Yousef Karim', due: '2027-02-14', plan: '2027-03-17', done: 60, waits: null },
  { id: '2', name: 'UX design and clickable prototype', who: 'Dana Yassin', due: '2027-02-10', plan: '2027-03-21', done: 50, waits: null },
  { id: '3', name: 'Client review of the design', who: 'Salma Rahman', due: '2027-02-28', plan: '2027-04-04', done: 0, waits: 'Both designs' },
  { id: '4', name: 'Solution design accepted', who: 'Layla Haddad', due: '2027-02-28', plan: '2027-04-04', done: 0, waits: 'Client review' },
  { id: '5', name: 'Build secure messaging', who: 'Sami Odeh', due: '2027-03-21', plan: '2027-04-25', done: 0, waits: 'Solution design' },
  { id: '6', name: 'Integrate the hospital information system: patients and appointments', who: 'Tariq Habib', due: '2027-04-11', plan: '2027-05-16', done: 0, waits: 'Solution design' },
  { id: '7', name: 'Set up the production environment at Bayan Hosting', who: 'Rami Aoun', due: '2027-05-13', plan: '2027-05-30', done: 0, waits: 'Written approval' },
  { id: '8', name: 'نقل البيانات من البوابة القديمة: المرضى والمواعيد والرسائل والفواتير', who: 'Tariq Habib', due: '2027-06-06', plan: '2027-07-11', done: 0, waits: null },
  { id: '9', name: 'Train forty client staff as trainers', who: 'Layla Haddad', due: '2027-07-18', plan: '2027-08-22', done: 0, waits: 'Testing release' },
];
