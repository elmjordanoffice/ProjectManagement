/** The organisation's lessons and Library (lessons.forProject, library.search), as they were written on the finished project. */
import { L } from '../../../kit/lib/env.mjs';

export const LESSONS = [
  { id: 'hosting', kind: 'cost', amount: 64000, title: 'Hosting approval took seven weeks, not ten working days.', why: 'Qamar’s review starts only once the hosting form reaches its IT security office.', next: 'Send the hosting form to Qamar’s IT security office in the first week, and log the approval as a dependency with its date.', how: 'Four weeks of the test environment and the team on standby.', fits: () => L('Fits an open risk, and an approval with no owner needed by 15 March', 'يناسب خطرًا مفتوحًا وموافقة بلا مسؤول مطلوبة بحلول 15 مارس') },
  { id: 'groups', kind: 'saved', amount: 18000, title: 'Training clinic staff in groups of eight worked.', why: 'Small groups needed fewer repeat sessions.', next: 'Plan training in groups of eight.', how: 'Six trainer days not needed.', fits: () => L('Fits the training materials you owe', 'يناسب مواد التدريب المطلوبة منك') },
  { id: 'scripts', kind: null, title: 'Arabic test scripts came late.', why: 'Writing the Arabic test scripts after the English ones left two weeks of testing for Arabic.', next: 'Write both together.', fits: () => L('Fits the risk that integration slips', 'يناسب خطر تأخر التكامل') },
];
/** The guide as it was written: its page as a cover, and the same words in the panel. */
const G = { title: 'Getting a hosting environment approved at Qamar Health Cluster', first: 'Send the hosting form to Qamar’s IT security office in the first week of the project, not to the project sponsor.', needs: ['The hosting form, signed by our project manager', 'The network diagram of the environment', 'The name of the person who will hold the administrator account'], after: ['Log the approval as a dependency with the date clause 4.1 gives', 'Ask the IT lead for the review date in writing'] };
export const GUIDE = { title: G.title, body: `<h3>${G.title}</h3><p>${G.first}</p><h4>What the office needs</h4>${G.needs.map((n) => `<p>${n}</p>`).join('')}<h4>After sending</h4>${G.after.map((n) => `<p>${n}</p>`).join('')}`, text: `<h3 class="t-name">${G.title}</h3><p class="t-body">${G.first}</p><h4 class="t-body b">What the office needs</h4><ul class="bul">${G.needs.map((n) => `<li>${n}</li>`).join('')}</ul><h4 class="t-body b">After sending</h4><ul class="bul">${G.after.map((n) => `<li>${n}</li>`).join('')}</ul>` };
/** The seven tags the organisation uses, in the order they were first given. */
export const TAGS = ['hosting', 'approvals', 'testing', 'arabic', 'training', 'results', 'handover'];
export const TERMS = [['Acceptance certificate', 'شهادة القبول', 'The form the client signs to accept a delivery, which starts the final payment.'], ['Go-live', 'التشغيل', 'The day the app is released to patients, after the client accepts the delivery.']];
export const QUESTION = ['Can patients see results before the doctor reviews them?', 'No. Results are released after the doctor reviews them.'];
/** Two hundred entries, to try the page with: stand-ins that carry a number and nothing else. */
export const HUNDREDS = { guides: 12, terms: 96, people: 34, answers: 28, files: 30, lessons: 42 };
