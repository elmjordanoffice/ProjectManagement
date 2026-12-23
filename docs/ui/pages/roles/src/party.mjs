/** One party: what each side owes the other, on one line of time; the people there; what they can read. It is the page to have open on a call with them, so it opens with the sidebar folded: our forecast isn't on their screen. A brief. */
import { L, typed, phone, shortDate } from '../../../kit/lib/env.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { WHO, COMMITMENTS, PARTY, ROLES } from '../../../kit/roles/data.mjs';
import { say } from '../../../kit/roles/forms.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, two, person, about } from '../../../kit/roles/parts.mjs';
import { go, act, head } from '../../../kit/parts/controls.mjs';
import { asList, message, drafting, draftsMade } from '../../../kit/parts/panel.mjs';
import { LETTERS, WRITE, CALL, MADE } from '../../../kit/roles/letter.mjs';
import { sides } from '../../../kit/roles/draw/sides.mjs';

const THEIRS = COMMITMENTS.filter((c) => c[2] === 'salma'); const OURS = COMMITMENTS.filter((c) => c[5]); const twice = (c) => c[0].startsWith('Release for user'); const held = (c) => c[0].startsWith('Client review');
/** Their review can't start before our two designs reach them, so it is said to wait for us and never to be late. */
const row = (c) => ({ name: c[0], due: c[1], open: twice(c) ? '2027-06-22' : undefined, done: c[4] === 'kept', waits: held(c) ? L('Waits for our two late designs', 'بانتظار تصميمينا المتأخرين') : undefined });
const reads = () => [['Services agreement: Qamar patient portal', L('The contract', 'العقد')], ['Annex B: delivery schedule', L('Its dates', 'مواعيد التسليم')]];

export default rolePage({
  title: ['Qamar Health Cluster', 'Qamar Health Cluster'], state: (o) => ({ drafted: o.state === 'drafted' ? { questions: true } : {} }), folds: () => true,
  frame: () => ({ who: 'layla', space: 'plan', sub: 'team', count: 4, beside: true, back: ['team', L('Team and roles', 'الفريق والأدوار')] }),
  render: (s) => {
    const made = s.drafted?.questions && !s.sent?.questions; const ways = `${made ? `<p class="t-note" style="margin-top:${phone() ? 18 : 26}px"><b class="b">${L('Four questions to Salma, drafted', 'أربعة أسئلة إلى العميل، والمسودة جاهزة')}</b></p>` : ''}<div class="acts" style="margin-top:${made ? 8 : phone() ? 20 : 28}px">${message(s, 'questions', WRITE(), go, { wide: phone() })}${act(CALL(), href('today'))}${phone() ? '' : asList('owed')}</div>`;
    return `${opening({ name: typed(PARTY.qamar), warm: L('The client', 'العميل'), end: L('Nothing recorded since 17 February', 'لا شيء مسجّل منذ 17 فبراير'), lines: say('party', 'both', { theirs: 2, ours: 7 }), body: phone() ? `${ways}${draw('sides', 28)}` : `${draw('sides', 36)}${ways}` })}
    ${band(two(`<section>${head(L('Their people', 'المعنيّون لديهم'))}<ul class="rows" style="margin-top:4px"><li><div class="row">${person(WHO.salma, `${ROLES().salma}<br>${L('speaks for the client', 'تمثيل العميل')}`, act(L('Message', 'رسالة') + about(L('to Salma Rahman', 'إلى Salma Rahman')), '#', { sm: true }), 'medium')}</div></li><li><div class="row">${person(WHO.khalid, `${ROLES().khalid}<br>${L('can’t sign in yet', 'الدخول غير متاح بعد')}`, act(L('Invite', 'دعوة') + about('Khalid Mansour'), '#', { sm: true }), 'medium')}</div></li></ul></section>`, `<section>${head(L('What they can read', 'ما يمكنهم قراءته'))}<ul class="rows" style="margin-top:4px">${reads().map(([a, b]) => `<li><a class="row" href="#"><span class="grow"><span class="nm two">${typed(a)}</span><span class="t-note mute">${b}</span></span></a></li>`).join('')}</ul></section>`, 7))}`;
  },
  draw: { sides: (w) => sides(w, { above: { name: L('They owe us', 'لنا عليهم'), items: THEIRS.map(row) }, below: { name: L('We owe them', 'علينا لهم'), items: OURS.map(row) } }) },
  mine: (s) => draftsMade(s, MADE),
  lists: { owed: () => ({ title: typed(PARTY.qamar), groups: [[L('They owe us', 'لنا عليهم'), THEIRS.map((c) => ({ name: typed(c[0]), note: `${typed(WHO.salma[1])}${held(c) ? `<br>${row(c).waits}` : ''}`, end: shortDate(c[1]), state: held(c) ? 'risk' : 'open' }))], [L('We owe them', 'علينا لهم'), OURS.map((c) => ({ name: typed(c[0]), note: typed(WHO[c[2].split(',')[0]][1]), end: twice(c) ? L('15 or 22 Jun', '15 أو 22 يونيو') : shortDate(c[1]), state: c[4] === 'kept' ? 'done' : c[1] < TODAY ? 'late' : 'open' }))]] }) },
  on: { ...drafting(LETTERS) },
});
