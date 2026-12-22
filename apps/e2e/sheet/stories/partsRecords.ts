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
  salma: person('Salma Rahman', 'SR', 'client'),
  rami: person('Rami Aoun', 'RA', 'vendor'),
};

/** What the contract says, where a fact on a page rests on it. */
export const clauses: Record<string, { label: [string, string]; place: string; quote: readonly [string, string, string]; note?: [string, string] }> = {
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
};

/** The work that waits on the late designs, with its due dates and who has it. */
export const held: readonly { name: string; due: string; who: readonly (keyof typeof people)[] }[] = [
  { name: 'Client review of the design', due: '2027-02-28', who: ['salma'] },
  { name: 'Build secure messaging', due: '2027-03-21', who: ['sami'] },
  { name: 'Integrate the hospital information system: patients and appointments', due: '2027-04-11', who: ['tariq', 'yousef'] },
  { name: 'Set up the production environment at Bayan Hosting', due: '2027-05-13', who: ['rami'] },
  { name: 'Train forty client staff as trainers', due: '2027-07-18', who: ['layla'] },
];

/** A long name in each language, as people type them. */
export const long = {
  en: 'Data migration from the old portal: patients, appointments, messages and invoices, with a trial run on anonymised data',
  ar: 'نقل البيانات من البوابة القديمة: المرضى والمواعيد والرسائل والفواتير، مع تشغيل تجريبي على بيانات مجهولة الهوية',
};
