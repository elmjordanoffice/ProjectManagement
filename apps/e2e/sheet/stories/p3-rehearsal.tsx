import { useEffect } from 'react';
import { RehearsalPage } from '@/rehearsal/page/RehearsalPage';
import { answered, as, base, finished, heldInArabic, nothing, opening, project, rehearsal, room, roomWith, signsOnly } from '../answers/p3Rehearsal';
import { Refused, served, type Answers } from '../served';

const page = (over: Answers = {}, Page = () => <RehearsalPage rehearsalId={null} />) => served({ at: '/plan/rehearsal', answers: { ...base, ...over } }, Page);
/** The page after a press or two on what it offers, by its words in either language. */
const pressed = (words: readonly RegExp[], over: Answers = {}) =>
  page(over, function Pressed() {
    useEffect(() => {
      let at = 0;
      const tick = setInterval(() => {
        const found = Array.from(document.querySelectorAll<HTMLElement>('main button, main a, main [role="button"], button')).find((x) => words[at]?.test(x.textContent ?? ''));
        if (found) {
          found.click();
          at += 1;
        }
        if (at === words.length) clearInterval(tick);
      }, 120);
      return () => clearInterval(tick);
    }, []);
    return <RehearsalPage rehearsalId={null} />;
  });

const long = 'The client’s review of the design, its security annex and the plan for moving forty thousand patient records waits for three committees that each meet once a month.';
const first = { ...room, rehearsal: null, earlier: [] };

export default {
  /** The first way without an answer is open. */
  design: page(),
  hosting: page(opening(1)),
  dates: page(opening(2)),
  holidays: page(opening(3)),
  arabic: page(heldInArabic()),
  arabicHosting: page(heldInArabic(1)),
  tried: pressed([/^Start the build work|^البدء بأعمال/]),
  list: pressed([/^Start the build work|^البدء بأعمال/, /^Show as a list|^عرض/]),
  why: pressed([/^Why this could|^لماذا/]),
  reason: pressed([/^We have this covered|^لدينا ما/], opening(2)),
  letter: pressed([/^Message to|^رسالة/]),
  note: pressed([/^Note to|^مذكرة/]),
  chosen: pressed([/^How they are|^كيف/]),
  earlierOnes: pressed([/^Earlier|^التمارين/]),
  allSigns: pressed([/^Show the 21|^عرض ال/]),
  answered: page(roomWith({ ways: answered(4) })),
  answeredOpen: pressed([/^Testing starts/], roomWith({ ways: answered(4) })),
  notKept: pressed([/^Make it a risk|^تحويله/], { 'rehearsal.answer': new Refused('INTERNAL_SERVER_ERROR') }),
  /** Deputy is off, still writing, or couldn't: the signs that code found are asked about by themselves. */
  signs: page(signsOnly({ deputy: false, waysState: 'off' })),
  waiting: page(signsOnly({ waysState: 'waiting' })),
  couldNot: page(signsOnly({ waysState: 'failed' })),
  clear: page(signsOnly({ deputy: false, waysState: 'off', signs: [] })),
  noLonger: page(roomWith({ ways: answered(4), noLonger: rehearsal.signs.slice(0, 3) })),
  long: page(roomWith({ ways: rehearsal.ways.map((way, i) => (i ? way : { ...way, title: long, changes: way.changes.map((c) => ({ ...c, text: long })) })) })),
  first: page({ 'rehearsal.get': { ...first, reads: { contract: 'ready', schedule: false } }, ...nothing }),
  /** The contract is here, and nobody has read it, or confirmed what it says. */
  unread: page({ 'rehearsal.get': { ...first, reads: { contract: 'unread', schedule: true } }, ...nothing }),
  unconfirmed: page({ 'rehearsal.get': { ...first, reads: { contract: 'unconfirmed', schedule: true } }, ...nothing }),
  noPlan: page({ 'rehearsal.get': { ...first, reads: { contract: 'none', schedule: false } }, ...nothing }),
  earlier: page(roomWith({ ways: answered(3, false), readOnly: true, heldOn: '2027-03-03', id: '01a2a2dc-0000-7000-8000-000000000001' }), () => <RehearsalPage rehearsalId="01a2a2dc-0000-7000-8000-000000000001" />),
  /** The project is archived: a rehearsal that was never finished, and none at all. */
  finished: page(finished),
  finishedFirst: page({ ...finished, 'rehearsal.get': { ...first, reads: { contract: 'ready', schedule: true } } }),
  loading: page({ 'rehearsal.get': undefined }),
  failed: page({ 'rehearsal.get': new Refused('INTERNAL_SERVER_ERROR') }),
  /** The room is the managers' alone. */
  member: page(as('yousef')),
  coManager: page({ 'projects.list': [{ ...project, myRole: 'co_manager' }] }),
};
