/** One project, as the organisation's leaders see it: its status and since when, every commitment by its month, and what is open in the registers. Read only. A brief. */
import { env, L, typed, phone, date } from '../../../kit/lib/env.mjs';
import { PROJECTS, COMMITMENTS, WHO, ROLES, CONTRACT_DAYS } from '../../../kit/roles/data.mjs';
import { say } from '../../../kit/roles/forms.mjs';
import { rolePage } from '../../../kit/roles/shell.mjs';
import { opening, seenLine, draw, band, sec, two, facts, about } from '../../../kit/roles/parts.mjs';
import { act, head } from '../../../kit/parts/controls.mjs';
import { key } from '../../../kit/parts/entries.mjs';
import { panel, asList } from '../../../kit/parts/panel.mjs';
import { face } from '../../../kit/draw/marks.mjs';
import { months, STONE } from '../../../kit/roles/draw/months.mjs';
import { finish } from '../../../kit/roles/draw/finish.mjs';

const mute = (w) => `<span class="mute">${w}</span>`;
const why = () => panel({ title: L('How we know', 'كيف عرفنا ذلك'), body: `<div class="pile" style="gap:22px">${[
  [L('Why At risk', 'لماذا معرّض للخطر'), L('The contract’s date for accepting the solution design, 7 March, was missed.', 'فات موعد العقد لقبول تصميم الحل، وهو 7 مارس.')],
  [L('8 December', '8 ديسمبر'), L('The work done so far took 50 working days for 36.5 days of plan. The 142 that remain would take 195 at that pace.', 'استغرق العمل المنجز 50 يوم عمل لما خُطط له 36.5 يومًا. وتستغرق الأيام الـ142 المتبقية 195 يومًا بهذه الوتيرة.')],
].map(([h, p]) => `<div><h3 class="t-body b">${h}</h3><p class="t-body mute" style="margin-top:4px">${p}</p></div>`).join('')}<p class="t-note mute">${L('Counted from dates and records, never from anyone’s check-in.', 'محسوبة من المواعيد والسجلات، لا من تحديثات أي شخص.')}</p></div>` });

export default rolePage({
  title: ['Qamar patient portal', 'Qamar patient portal'], state: () => ({}),
  frame: () => ({ who: 'noura', space: 'projects', sub: 'qpp', scope: 'org', count: 0, back: ['portfolio', L('Projects', 'المشاريع')] }),
  render: () => { const [one, two0] = say('project', 'status', { status: 'risk', on: PROJECTS.qpp.since }); return `${opening({ name: typed(PROJECTS.qpp.name), warm: typed(PROJECTS.qpp.client), end: L('Updated today, 09:00', 'آخر تحديث اليوم 09:00'), lines: [seenLine('risk', one), two0].filter(Boolean), body: `${draw('finish', phone() ? 16 : 28)}<div class="acts" style="margin-top:${phone() ? 14 : 18}px">${act(L('How we know', 'كيف عرفنا ذلك'), 'why')}${act(L('Latest report', 'آخر تقرير'), '#')}</div>` })}
    ${band(`<section>${head(L('5 of 24 open commitments are past their dates', '5 من 24 التزامًا مفتوحًا تجاوزت مواعيدها'), asList('all'))}${draw('months', 20)}<div style="margin-top:16px">${key([['done', L('4 done', '4 منجزة')], ['late', L('5 past their dates', '5 تجاوزت مواعيدها')], ['risk', L('3 at risk, can’t start on their dates', '3 معرّضة للخطر، لا يمكن بدؤها في مواعيدها')], ['open', L('16 to come', '16 قادمة')]])}</div></section>`)}
    ${sec(two(`<section>${head(L('In the registers', 'في السجلات'))}<div style="margin-top:4px">${facts([
    [L('Risks', 'المخاطر'), '', L('2 open, <b class="b riskw">1 needs attention</b>', 'خطران، <b class="b riskw">أحدهما بحاجة إلى انتباه</b>')],
    [L('Assumptions', 'الافتراضات'), '', L('3 open, <b class="b latew">2 past the day to check them</b>', '3 مفتوحة، <b class="b latew">فات موعد التحقق من اثنين</b>')],
    [L('Dependencies', 'الاعتماديات'), '', L('1 open', 'واحدة مفتوحة')],
    [L('Decisions', 'القرارات'), '', L('2 open, the first due 15 March', 'قراران مفتوحان، أولهما في 15 مارس')],
    [L('Issues, lessons, benefits', 'المشكلات والدروس والمنافع'), '', mute(L('None yet', 'لا شيء بعد')), null],
  ])}</div></section>`, `<section>${head(L('Go further', 'للمزيد'))}<div style="margin-top:4px">${facts([[L('Stages', 'المراحل'), L('Starting up, first of 4', 'الانطلاق، الأولى من 4')], [L('Team', 'الفريق'), L('11 people in three parties', '11 شخصًا في ثلاثة أطراف')], [L('Documents', 'المستندات'), '']])}</div><div class="who" style="margin-top:18px">${face('LH', 'us', 'medium')}<span class="grow"><span class="nm" style="display:block">${typed(WHO.layla[1])}</span><span class="t-note mute">${ROLES().layla}</span></span>${act(L('Message', 'رسالة') + about(L('to Layla Haddad', 'إلى Layla Haddad')), '#', { sm: true })}</div></section>`, 7))}`; },
  draw: { finish: (w) => finish(w, PROJECTS.qpp), months: (w) => months(w, COMMITMENTS, { dates: CONTRACT_DAYS() }) },
  lists: { all: () => ({ title: L('28 commitments', '28 التزامًا'), groups: [[L('Past their dates', 'تجاوزت مواعيدها'), ['late']], [L('At risk, can’t start on their dates', 'معرّضة للخطر، لا يمكن بدؤها في مواعيدها'), ['held', 'lands']], [L('To come', 'قادمة'), ['open']], [L('Done', 'منجزة'), ['kept']]].map(([h, st]) => [h, COMMITMENTS.filter((c) => st.includes(c[4])).map((c) => ({ name: typed(c[0]), end: date(c[1], true), state: STONE[c[4]] }))]) }) },
  on: { why: (_, a, el) => a.open(why, el) },
});
