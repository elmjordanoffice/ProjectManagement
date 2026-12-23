/** The demo project's records, as the running app holds them on Wednesday 10 March 2027. Every figure the pages show comes from here. */
export const TODAY = '2027-03-10';
export const START = '2027-01-10';
export const NAME = 'Qamar patient portal';
export const PEOPLE = {
  layla: ['LH', 'Layla Haddad', 'you'], yousef: ['YK', 'Yousef Karim', 'us'], dana: ['DY', 'Dana Yassin', 'us'], sami: ['SO', 'Sami Odeh', 'us'], tariq: ['TH', 'Tariq Habib', 'us'], omar: ['OS', 'Omar Saleh', 'us'],
  salma: ['SR', 'Salma Rahman', 'client'], rami: ['RA', 'Rami Aoun', 'vendor'],
};
/** Contract date → if the rest goes to plan → at the pace so far (Report → Health; What if…). */
export const MILESTONES = [
  { key: 'kick', name: 'Project kick-off', due: '2027-01-17', done: true },
  { key: 'design', name: 'Solution design accepted', due: '2027-03-07', plan: '2027-04-04', pace: '2027-04-13', fee: 20, from: 'Annex B, M2' },
  { key: 'integration', name: 'Integration complete', due: '2027-04-30', plan: '2027-05-30', pace: '2027-06-29', from: 'Annex B, M3' },
  { key: 'release', name: 'Release for user acceptance testing', due: '2027-06-15', plan: '2027-07-11', pace: '2027-08-25', fee: 30, open: '2027-06-22', from: 'Clause 4.3' },
  { key: 'tested', name: 'User acceptance testing complete', due: '2027-08-03', plan: '2027-08-29', pace: '2027-11-01', from: 'Annex B, M5' },
  { key: 'live', name: 'Go-live', due: '2027-08-31', plan: '2027-09-26', pace: '2027-12-08', fee: 30, from: 'Clause 4.4' },
];
export const GOLIVE = MILESTONES[5];
/**
 * A contract date go-live waits for but which doesn't set its day: the Schedule links it to go-live, finish to start, and it lands weeks before it. So it is on no path
 * that decides the date, and is drawn beside the line with the room it has. The contract says 15 May, a Saturday; the Schedule holds
 * 13 May, the last working day before it, and the app counts from there. The app works out no date for it at the pace so far.
 */
export const BESIDE = { key: 'production', name: 'Production environment ready', due: '2027-05-13', plan: '2027-05-30', from: 'Annex B, B.5' };
/** The scenarios kept in What if…, each with every milestone's two dates, how many commitments land after their due dates (`late`) and, as `beside`, where the production environment lands if the rest goes to plan. */
export const SCENARIOS = [
  { id: 'asis', late: 24, beside: '2027-05-30', dates: MILESTONES.slice(1).map((m) => [m.plan, m.pace]) },
  { id: 'early', late: 21, name: 'Start the build while the design is reviewed', beside: '2027-05-30', dates: [['2027-04-04', '2027-04-13'], ['2027-05-30', '2027-06-29'], ['2027-06-15', '2027-07-21'], ['2027-08-03', '2027-09-27'], ['2027-08-31', '2027-11-03']] },
  { id: 'holidays', late: 24, name: 'Holidays from 16 to 20 May 2027', beside: '2027-06-06', dates: [['2027-04-04', '2027-04-13'], ['2027-06-06', '2027-07-06'], ['2027-07-18', '2027-09-01'], ['2027-09-05', '2027-11-08'], ['2027-10-03', '2027-12-15']] },
  { id: 'hosting', late: 24, name: 'Hosting approved seven weeks late', same: true, beside: '2027-06-13', dates: MILESTONES.slice(1).map((m) => [m.plan, m.pace]) },
  { id: 'after', late: 23, name: 'Move Build secure messaging to after go-live', same: true, change: true, beside: '2027-05-30', dates: MILESTONES.slice(1).map((m) => [m.plan, m.pace]) },
];
/**
 * Every task "Move 24 tasks" moves, in the Schedule's order: planned from and to, from and to once moved, and who has it.
 * The last column says what a task waits on: both late designs through the acceptance, or the document alone.
 */
export const WORK = [
  ['Write the solution design document', '2027-01-25', '2027-02-14', '2027-03-10', '2027-03-17', 'Yousef Karim'],
  ['UX design and clickable prototype', '2027-01-21', '2027-02-10', '2027-03-10', '2027-03-21', 'Dana Yassin'],
  ['Client review of the design', '2027-02-15', '2027-02-28', '2027-03-22', '2027-04-04', 'Salma Rahman'],
  ['Solution design accepted', '2027-02-28', '2027-02-28', '2027-04-04', '2027-04-04', 'Layla Haddad'],
  ['Set up development and test environments', '2027-02-08', '2027-02-21', '2027-03-11', '2027-03-24', 'Tariq Habib'],
  ['Build appointment booking', '2027-03-01', '2027-04-11', '2027-04-05', '2027-05-16', 'Tariq Habib'],
  ['Build test results and prescription renewals', '2027-03-15', '2027-04-25', '2027-04-19', '2027-05-30', 'Tariq Habib'],
  ['Build secure messaging', '2027-02-22', '2027-03-21', '2027-03-25', '2027-04-21', 'Sami Odeh'],
  ['Integrate with the hospital information system', '2027-03-01', '2027-04-25', '2027-04-05', '2027-05-30', 'Sami Odeh, Yousef Karim'],
  ['Integration complete', '2027-04-25', '2027-04-25', '2027-05-30', '2027-05-30', 'Yousef Karim'],
  ['Production environment ready', '2027-03-15', '2027-04-25', '2027-04-19', '2027-05-30', 'Rami Aoun'],
  ['System testing', '2027-04-26', '2027-06-06', '2027-05-31', '2027-07-11', 'Lina Farouk'],
  ['Anonymised test data from the client', '2027-05-17', '2027-05-23', '2027-05-26', '2027-06-01', 'Salma Rahman'],
  ['Release for user acceptance testing', '2027-06-06', '2027-06-06', '2027-07-11', '2027-07-11', 'Yousef Karim'],
  ['User acceptance testing', '2027-06-07', '2027-07-25', '2027-07-12', '2027-08-29', 'Lina Farouk'],
  ['User acceptance testing complete', '2027-07-25', '2027-07-25', '2027-08-29', '2027-08-29', 'Lina Farouk'],
  ['Prepare the training materials', '2027-06-07', '2027-07-04', '2027-07-12', '2027-08-08', 'Dana Yassin'],
  ['Train forty client staff as trainers', '2027-07-05', '2027-07-18', '2027-08-09', '2027-08-22', 'Hana Aziz'],
  ['Write the operations handbook', '2027-07-12', '2027-07-25', '2027-08-16', '2027-08-29', 'Yousef Karim'],
  ['Migrate data and rehearse go-live', '2027-07-26', '2027-08-22', '2027-08-30', '2027-09-26', 'Tariq Habib, Yousef Karim'],
  ['Keep the phone booking line running', '2027-08-09', '2027-08-22', '2027-09-13', '2027-09-26', 'Hana Aziz'],
  ['Go-live', '2027-08-22', '2027-08-22', '2027-09-26', '2027-09-26', 'Layla Haddad'],
  ['Hypercare support', '2027-08-23', '2027-09-19', '2027-09-27', '2027-10-24', 'Yousef Karim, Sami Odeh'],
  ['Hand over and close the project', '2027-09-20', '2027-09-26', '2027-10-25', '2027-10-31', 'Layla Haddad'],
];
/** Where each task lands if the build starts while the design is reviewed, from the same scenario in What if…. A task that isn't here stays where the plan as it is has it. */
export const EARLY = {
  'Build appointment booking': '2027-04-20', 'Build test results and prescription renewals': '2027-05-04', 'System testing': '2027-06-15', 'User acceptance testing': '2027-08-03', 'Prepare the training materials': '2027-07-13', 'Train forty client staff as trainers': '2027-07-27',
  'Write the operations handbook': '2027-08-03', 'Migrate data and rehearse go-live': '2027-08-31', 'Keep the phone booking line running': '2027-08-31', 'Hypercare support': '2027-09-28', 'Hand over and close the project': '2027-10-05',
};
const at = (name) => WORK.find((r) => r[0] === name);
/** The ones that were planned to start or end before today. */
export const PAST = ['UX design and clickable prototype', 'Write the solution design document', 'Set up development and test environments', 'Client review of the design', 'Build secure messaging', 'Solution design accepted', 'Build appointment booking', 'Integrate with the hospital information system'].map(at);
/** What the two late designs hold: the review and the acceptance, the fifteen commitments after it, and the two that wait on the document alone. The date is the commitment's own. */
export const HELD = {
  main: [['Client review of the design', '2027-02-28', 'Salma Rahman'], ['Solution design accepted', '2027-03-07', 'Layla Haddad']],
  after: [['Build appointment booking', '2027-04-11', 'Tariq Habib'], ['Integrate with the hospital information system', '2027-04-18', 'Sami Odeh, Yousef Karim'], ['Build test results and prescription renewals', '2027-04-25', 'Tariq Habib'], ['Integration complete', '2027-04-30', 'Yousef Karim'], ['Production environment ready', '2027-05-13', 'Rami Aoun'], ['System testing', '2027-06-06', 'Lina Farouk'], ['Release for user acceptance testing', '2027-06-15', 'Yousef Karim'], ['Prepare the training materials', '2027-07-04', 'Dana Yassin'], ['Train forty client staff as trainers', '2027-07-18', 'Hana Aziz'], ['User acceptance testing', '2027-07-25', 'Lina Farouk'], ['User acceptance testing complete', '2027-08-03', 'Lina Farouk'], ['Migrate data and rehearse go-live', '2027-08-22', 'Tariq Habib, Yousef Karim'], ['Go-live', '2027-08-31', 'Layla Haddad'], ['Hypercare support', '2027-09-19', 'Yousef Karim, Sami Odeh'], ['Hand over and close the project', '2027-09-26', 'Layla Haddad']],
  document: [['Set up development and test environments', '2027-02-21', 'Tariq Habib'], ['Build secure messaging', '2027-03-21', 'Sami Odeh']],
};
/** The sponsor's two decisions, from Decisions and lessons. */
export const DECISIONS = [
  { due: '2027-03-15', name: 'Add a second developer to the integration with the hospital information system for eight weeks.', short: 'second developer', asks: 'approve' },
  { due: '2027-03-24', name: 'Ask Qamar for the interface specification of the hospital information system.', short: 'interface specification', asks: 'decide' },
];
/** Everything the project holds with a date in the next two weeks, so that nothing dated is left off Today: the check reads this. `asked` stands on Today as a question already, with its date. */
export const DATED = [
  { on: '2027-03-15', name: 'The client’s written approval of the hosting company.', asked: 'Is Bayan Hosting approved in writing?' },
  ...DECISIONS.map((d) => ({ on: d.due, name: d.name })),
  ...[...HELD.main, ...HELD.after, ...HELD.document].filter(([, on]) => on > TODAY && on <= '2027-03-24').map(([name, on]) => ({ on, name })),
];
/** A project one day old, 11 January: the contract has been read and nothing else is there. */
export const FIRST = { today: '2027-01-11', facts: 33 };
/** What the project holds as milestones, not tasks. In Arabic a milestone is late in the masculine and a task in the feminine. */
export const isMilestone = (name) => MILESTONES.some((m) => m.name === name) || name === BESIDE.name;
