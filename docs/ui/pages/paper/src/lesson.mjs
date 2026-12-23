/** Knowledge → one lesson. A brief: what it cost last time, what to do this time, and where it bites on the project the reader is on. */
import { env, keep, L, money, phone, typed } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { act, caret, head, lead } from '../../../kit/parts/controls.mjs';
import { by, frame } from '../../../kit/paper/frame.mjs';
import { twice } from '../../../kit/paper/draw.mjs';
import { more, moreMenu } from '../../../kit/paper/sheet.mjs';
import { LESSONS } from '../content/knowledge.mjs';
import { lessonActs, ownerFace, ownerPanel } from '../content/owner.mjs';

const eng = (w) => (env.rtl ? `<bdi lang="en" class="line">${keep(w)}</bdi>` : keep(w)); const le = LESSONS[0];
/** The large thing is what it came to: an amount when there is one, else what to do. */
const large = () => [L('Last time this cost', 'كلّف هذا آخر مرة'), money(64000)];
const link = (what, name, note) => `<li><a class="row" href="#"><span class="grow"><span class="t-note mute" style="display:block">${what}</span><span class="nm">${eng(name)}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span>${caret()}</a></li>`;
const Q = 'Qamar Health Cluster';

export default {
  title: ['A lesson', 'درس'], bare: true, state: (o) => ({ owned: o.state === 'done' ? 'yousef' : null, said: null, who: null, at: o.state ?? '' }), opens: (s) => (s.at === 'owner' ? ownerPanel(s) : null), after: () => { document.title = L('A lesson · Knowledge', 'درس · المعرفة'); },
  /* The room there is now is an outline, as everything planned is. After it, dashed, is how long it would be if it went as it did before: a forecast, with its basis under it. */
  draw: { twice: (w, s) => twice(w, { was: { name: L('Last time', 'آخر مرة'), project: 'Qamar lab results app', days: 49, promise: 14, words: L('Seven weeks', '7 أسابيع'), said: L('Ten working days, in the contract', '10 أيام عمل في العقد') }, now: { name: L('This time', 'هذه المرة'), project: 'Qamar patient portal', days: 5, words: s.owned ? '' : L('No owner, needed by 15 March', 'بلا مسؤول، مطلوبة بحلول 15 مارس'), who: s.owned ? ownerFace(s.owned, L('Needed by 15 March', 'مطلوبة بحلول 15 مارس')) : '', again: L('If it takes seven weeks again, it comes on 28 April and hosting is ready about 13 June. Annex B asks for 15 May.', 'إذا استغرقت 7 أسابيع مرة أخرى صدرت في 28 أبريل وجهزت الاستضافة نحو 13 يونيو، والملحق B يطلبها في 15 مايو.') } }) },
  render(s) {
    const small = phone(); const full = env.wide ? '' : ' style="grid-column:1/-1"'; const side = env.wide ? ' style="padding-inline-start:40px"' : ' style="grid-column:1/-1;margin-top:40px"';
    /* With very large words on a phone the action would be a screen and a half down, so there it stands under the large thing. */
    const early = small && env.scale >= 1.5; const acts = `<div class="acts" style="margin-top:${small ? 16 : 20}px">${lessonActs(s, le.id, { first: true, owned: s.owned, said: s.said })}</div>`;
    return frame({ place: 'knowledge', space: '', count: 4, back: ['knowledge', L('Knowledge', 'المعرفة')] }, `<section class="wrap"><div class="in">${small ? '' : `<header class="mast"><a class="sq" href="knowledge.html${location.hash}" style="margin-inline-start:-12px;margin-inline-end:-14px" aria-label="${L('Back to Knowledge', 'العودة إلى المعرفة')}">${icon('CaretLeftBold', { size: 18, flip: true })}</a><span class="t-body b">${L('Lesson', 'درس')}</span><span class="t-note mute">${L(`From ${typed('Qamar lab results app')}, 23 November 2026`, 'من مشروع سابق، 23 نوفمبر 2026')}</span><span class="end">${more('doc')}</span></header>`}
      <div${small ? ' style="margin-top:6px"' : ''}>${lead(large())}${early ? acts : ''}<p class="t-body mute" style="margin-top:8px">${eng(le.how)}</p></div>
      <h2 class="t-title" style="margin-top:${small ? 24 : 32}px;max-width:900px">${eng(le.title)}</h2>
      <div data-draw="twice" style="margin-top:${small ? 16 : 20}px"></div>
      <div class="nexttime"><h2 class="t-title">${L('Send the hosting form this week', 'إرسال نموذج الاستضافة هذا الأسبوع')}</h2><p class="t-body mute" style="margin-top:4px">${L('To Qamar’s IT security office, not to the project sponsor.', 'إلى مكتب أمن المعلومات لدى العميل، لا إلى راعي المشروع.')}</p></div>
      ${early ? '' : acts}</div></section>
    <section class="wrap band" style="margin-top:${small ? 40 : 56}px"><div class="in cols"><div class="c6"${full}>${head(L('What happened', 'ما حدث'))}<p class="t-body" style="margin-top:8px;max-width:520px">${eng(`Go-live moved to 28 October 2026, though clause 4.1 gives ${Q} ten working days to approve the hosting.`)}</p><h3 class="t-name" style="margin:28px 0 6px">${L('What we learned', 'ما تعلّمناه')}</h3><p class="t-body" style="max-width:520px">${eng(`${le.why} ${le.next}`)}</p><p class="t-note mute" style="margin-top:24px;display:flex;gap:8px;max-width:520px">${icon('LockSimple', { size: 16, cls: 'lk' })}<span>${L('You aren’t on that project, so who wrote this, the people in it and its records aren’t shown.', 'لا يظهر من كتب الدرس ولا من ذُكر فيه ولا سجلاته لمن ليس في ذلك المشروع.')}</span></p></div>
      <div class="c6"${side}>${head(L('Why it fits this project', 'لماذا يناسب هذا المشروع'))}<p class="t-note mute">${L('The same client, and two things open now.', 'العميل نفسه، وأمران مفتوحان الآن.')}</p><ul class="rows" style="margin-top:4px">${link(L('Risk', 'خطر'), 'The production environment is late because hosting is not approved.', L('Needs attention', 'بحاجة إلى انتباه'))}${link(L('Dependency', 'اعتمادية'), 'The client’s written approval of the hosting company.', L('Open', 'مفتوحة'))}</ul></div></div></section>
    <section class="wrap sec"><div class="in">${head(L('More on hosting approvals', 'المزيد عن الموافقة على الاستضافة'))}<ul class="rows" style="margin-top:4px">${link(L('Guide', 'دليل'), `Getting a hosting environment approved at ${Q}`, L('What the office needs, and what to do after sending', 'ما يلزم المكتب، وما يجب بعد الإرسال'))}<li><div class="row"><span class="grow">${by('KM', 'Khalid Mansour', 'client', L('IT lead at Qamar, for hosting and network access', 'رئيس تقنية المعلومات لدى العميل، للاستضافة والوصول إلى الشبكة'))}</span>${act(L('Write to Khalid', 'مراسلة'), 'none', { sm: true })}</div></li></ul></div></section>${moreMenu('doc', [[L('Make it a new risk', 'تحويله إلى خطر جديد'), 'say:hosting=risk', 'PlusBold'], [L('Copy the link', 'نسخ الرابط'), 'none', 'LinkSimple'], [L('Lessons with the tag hosting', 'دروس بالوسم hosting'), 'none', 'MagnifyingGlass'], [L('Lessons with the tag approvals', 'دروس بالوسم approvals'), 'none', 'MagnifyingGlass']])}`);
  },
  on: { say: (v, a) => { a.state.said = v.split('=')[1]; a.render(); a.land('undo:hosting'); }, owner: (_, a, el) => a.open(ownerPanel(a.state), el), who: (v, a) => { a.state.who = v; a.open(ownerPanel(a.state)); }, give: (_, a) => { a.close(); a.state.owned = a.state.who; a.render(); a.land('unown'); }, unown: (_, a) => { a.state.owned = null; a.state.who = null; a.render(); a.land('owner'); }, undo: (_, a) => { a.state.said = null; a.render(); } },
};
