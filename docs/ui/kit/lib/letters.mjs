/**
 * The messages Deputy would draft on these pages, written by hand for the reference pages from facts the project holds. They are in English because the contract is.
 * Each says what is asked, where the contract says so and by when. The questions are the ones still open: an answered one isn't asked again. None states an open matter as settled. A letter is read on a phone too,
 * so its dates and clauses are held together like every other line's.
 */
import { keep } from './env.mjs';
import { PEOPLE } from './project.mjs';

const whole = (x) => (Array.isArray(x) ? x.map(whole) : keep(x));
const LINES = {
  /* Four points, as far as each is still open. "Not yet" leaves the plan waiting, so the approval stays in the message, as the one thing that is still missing: its day. */
  questions: (s = {}) => {
    const open = [s.hosting !== 'yes' && (s.hosting ? 'You told us today the approval of Bayan Hosting isn’t given yet. Annex B, B.4 asks for it in writing, and we need it by 15 March. What day can we expect it?' : 'Has Qamar approved Bayan Hosting in writing? Annex B, B.4 asks for it, and we need it by 15 March.'), !s.testing && 'Is the release for testing due on 15 June, as Clause 4.3 says, or on 22 June, as Annex B, B.2 says?', !s.annex && 'Could you send us Annex A? Clause 1.1 describes the portal by it, and we don’t have it.', !s.reports && 'Is a progress report due every two weeks, as Clause 6.2 says, or every month, as Annex B, B.3 says?'].filter(Boolean);
    const n = ['No', 'One', 'Two', 'Three', 'Four'][open.length]; const one = open.length === 1; return { to: PEOPLE.salma, subject: `${n} question${one ? '' : 's'} about the patient portal`, lines: ['Salma,', `${n} point${one ? '' : 's'} in the contract need${one ? 's' : ''} an answer from Qamar.`, open, 'Layla Haddad'] };
  },
  /* What was said on the call, written back to the person who said it, with the clause each answer settles. */
  answers: (s = {}) => ({ to: PEOPLE.salma, subject: 'What we recorded on 10 March about the patient portal', lines: ['Salma,', 'These are the four answers we recorded today. Please tell me if any of them is not what you meant.', [
    'Qamar has approved Bayan Hosting in writing, as Annex B, B.4 asks.',
    s.testing === '15' ? 'The release for testing is due on 15 June, as Clause 4.3 says. The 22 June in Annex B, B.2 no longer holds.' : 'The release for testing is due on 22 June, as Annex B, B.2 says. The 15 June in Clause 4.3 no longer holds.',
    'We have received Annex A, by which Clause 1.1 describes the portal.',
    s.reports === 'weeks' ? 'A progress report goes to the client every two weeks, as Clause 6.2 says.' : s.reports === 'month' ? 'A progress report goes to the steering committee every month, as Annex B, B.3 says.' : 'A progress report goes to the client every two weeks, as Clause 6.2 says, and one to the steering committee every month, as Annex B, B.3 says.',
  ], 'Layla Haddad'] }),
  hosting: () => ({ to: PEOPLE.salma, subject: 'Written approval of Bayan Hosting, needed by 15 March', lines: ['Salma,', 'Annex B, B.4 makes hosting by Bayan Hosting subject to Qamar’s written approval. We need it by 15 March.', 'On the lab results app the same approval took seven weeks. If it takes that long again, the production environment would be ready on 13 June, not 30 May.', 'Is the request with the right person at Qamar, and what day can we expect the answer?', 'Layla Haddad'] }),
  review: () => ({ to: PEOPLE.salma, subject: 'The dates of the design review', lines: ['Salma,', 'Clause 7.1 gives Qamar ten working days to review each deliverable. The solution design document and the prototype are not finished yet, and I will tell you the day both are.', 'Can we agree two things in writing now: that the review starts the day you receive them and ends ten working days later, and who accepts the design for Qamar?', 'Layla Haddad'] }),
  sponsor: () => ({ to: PEOPLE.omar, subject: 'Solution design accepted is past its date', lines: ['Omar,', 'The solution design was due to be accepted on 7 March. It isn’t yet: the design document and the prototype are not finished, and the client’s review follows them.', 'If the rest goes to plan it is accepted on 4 April and go-live is on 26 September, 26 days after the contract. At the pace so far go-live is on 8 December.', 'Starting the build work that does not wait on the review brings go-live back to 31 August if the rest goes to plan. I would like to go through it with you this week.', 'Layla Haddad'] }),
};
export const LETTERS = Object.fromEntries(Object.entries(LINES).map(([id, make]) => [id, (state) => { const { to, subject, lines } = make(state); return { to, subject: keep(subject), lines: whole(lines) }; }]));
