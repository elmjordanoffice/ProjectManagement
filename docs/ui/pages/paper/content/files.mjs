/** The documents of Qamar patient portal (archive.list, sources.list), with what each one is and its first page. */
import { L, typed } from '../../../kit/lib/env.mjs';
import { annexPage, contractPage, letter } from '../../../kit/paper/covers.mjs';

const plan = (t, l) => ({ body: letter.plan(t, l) });
export const CONTRACT = { name: 'Services agreement', cover: { body: contractPage() }, note: () => L('4 pages, <span class="nb">1 December 2026</span>', '4 صفحات، <span class="nb">1 ديسمبر 2026</span>') };
export const ANNEX = { name: 'Annex B: delivery schedule', cover: { body: annexPage() }, note: () => L('1 page', 'صفحة واحدة') };
export const PLANS = [
  ['charter', 'Project charter', 'ميثاق المشروع', L, plan('Project charter', ['#Purpose', 'Give Qamar Health Cluster’s patients one secure portal to book appointments, see test results, renew prescriptions and message their care team.', '#Objectives', 'The solution design document is accepted without a second review round.', 'The portal exchanges data with the hospital information system through every interface the contract lists.', '#Scope in brief', 'Design, build, test and deploy the patient portal, integrate it with the hospital information system, and train the client’s trainers.'])],
  ['scope', 'Scope statement', 'بيان النطاق', L, plan('Scope statement', ['#In scope', 'Design, build, test and deploy the patient portal, with appointment booking, test results, prescription renewal and secure messaging.', 'Integration with the hospital information system.', 'Training for up to 40 trainers.', '#Out of scope', 'Anything not described in clause 2 or in Annex A.'])],
  ['baseline', 'Schedule baseline', 'خط أساس الجدول', L, plan('Schedule baseline', ['#Milestones', 'Project kick-off, 17 January 2027', 'Solution design accepted, 7 March 2027', 'Integration complete, 30 April 2027', 'User acceptance testing complete, 3 August 2027', 'Go-live, 31 August 2027'])],
  ['stakeholders', 'Stakeholder register', 'سجل أصحاب المصلحة', L, plan('Stakeholder register', ['#Qamar Health Cluster', 'Salma Rahman, director of digital health', '#Sarab Systems', 'Omar Saleh, delivery director', '#Bayan Hosting', 'Rami Aoun, account manager'])],
  ['raci', 'Responsibility matrix', 'مصفوفة المسؤوليات', L, plan('Responsibility matrix', ['#Solution design', 'Yousef Karim does it. Layla Haddad answers for it.', '#Integration', 'Yousef Karim does it. Layla Haddad answers for it.', '#Hosting', 'Rami Aoun does it. Layla Haddad answers for it.'])],
  ['risks', 'Risk register', 'سجل المخاطر', L, plan('Risk register', ['The production environment is late because hosting is not approved.', 'Integration slips while test environments are unavailable.'])],
  ['comms', 'Communications plan', 'خطة التواصل', L, plan('Communications plan', ['#Every two weeks', 'A written progress report to Qamar Health Cluster.', '#Monthly', 'The steering committee meets.'])],
];
export { typed };
