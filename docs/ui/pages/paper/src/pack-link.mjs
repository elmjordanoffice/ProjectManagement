/** The closure pack as the client opens it from its link: the sheet, and beside it what is asked of them, by when, and the one file that holds everything. */
import { env, L, phone, typed } from '../../../kit/lib/env.mjs';
import { act, answers, field, go, second } from '../../../kit/parts/controls.mjs';
import { by, linkFrame } from '../../../kit/paper/frame.mjs';
import { desk, settle, sheet } from '../../../kit/paper/sheet.mjs';
import { drawDelivery, NAME, packDoc } from '../content/pack.mjs';

const N = 9; const HELD = { put: { letter: true }, cr2: 'without' };
const ask = (s) => {
  if (s.at === 'accepted') return `<div class="give" aria-live="polite"><h2 class="t-name" tabindex="-1" data-took="yes">${L('You accepted the handover', 'قُبل التسليم')}</h2><p class="t-note mute" style="margin-top:4px">${L('On 18 March 2027, with no exceptions. Your name is on the certificate, and Hana Aziz has your answer.', 'في 18 مارس 2027 ومن دون استثناءات. الاسم على الشهادة، ووصلنا الرد.')}</p><div class="acts" style="margin-top:14px">${go(L('Download the signed pack', 'تنزيل الملف الموقَّع'), 'get')}</div></div>`;
  if (s.at === 'signed') return `<div class="give"><h2 class="t-name" tabindex="-1">${L('Do you accept the handover?', 'هل يُقبل التسليم؟')}</h2><p class="t-note mute">${L('Please answer by 24 March 2027.', 'يُرجى الرد بحلول 24 مارس 2027.')}</p>
    <div style="margin:14px 0">${answers('say', [['yes', L('Accept', 'قبول')], ['no', L('Return it', 'إعادة')]], s.say, { label: L('Your answer', 'الرد') })}</div>
    ${s.say === 'no' ? `${field(L('What has to change?', 'ما الذي يجب تغييره؟'), '<textarea rows="3"></textarea>', { help: L('Hana Aziz reads this and prepares a new pack.', 'يصل إلى فريق المشروع ليُعدّ ملفًا جديدًا.') })}<div class="acts" style="margin-top:12px">${go(L('Return the pack', 'إعادة الملف'), 'send')}</div>` : s.say === 'yes' ? `<p class="t-note">${L('Your name and role go on the certificate, as it shows now.', 'يوضع الاسم والصفة على الشهادة كما يظهران فيها الآن.')}</p><div style="margin-top:14px">${field(L('Exceptions, if any', 'استثناءات إن وُجدت'), '<textarea rows="2"></textarea>')}</div><div class="acts" style="margin-top:12px">${go(L('Accept the handover', 'قبول التسليم'), 'send')}</div>` : ''}
    <div class="acts" style="margin-top:14px">${act(L('Download the pack', 'تنزيل ملف الإغلاق'), 'get', { sm: true })}</div></div>`;
  return `<div class="give"><h2 class="t-name" tabindex="-1">${L('Please answer by 24 March 2027', 'يُرجى الرد بحلول 24 مارس 2027')}</h2><p class="t-note" style="margin-top:4px">${L('Read the pack, sign the certificate at its end, and send the signed copy to Hana Aziz.', 'بعد قراءة الملف تُوقَّع الشهادة في آخره، وتُرسل النسخة الموقَّعة إلينا.')}</p>
    ${phone() ? '' : `<div class="acts" style="margin-top:14px">${go(L('Download the pack', 'تنزيل ملف الإغلاق'), 'get')}</div>`}<p class="t-note mute" style="margin-top:8px">${L(`The pack and its ${N} files, in one file. This link works until 9 April 2027.`, `ملف الإغلاق و${N} مرفقات معًا. يعمل هذا الرابط حتى 9 أبريل 2027.`)}</p>
    <div class="acts">${act(L('Sign in to answer here', 'تسجيل الدخول للرد هنا'), 'signin', { sm: true })}</div></div>`;
};
/** The one movement of the page: as Accept is chosen the client's name and role are written on the certificate in grey, and they turn to ink, with the day, once the answer is sent. */
const signs = (s) => (s.at === 'accepted' ? 'done' : s.at === 'signed' && s.say === 'yes' ? 'writing' : undefined);
export default {
  title: ['Handover and acceptance', 'التسليم والقبول'], bare: true, state: (o) => ({ at: o.state ?? 'open', say: o.state === 'signed' ? 'yes' : null }), draw: { delivery: drawDelivery }, after: () => { settle(); document.title = `${NAME()} · Sarab Systems`; },
  render(s) {
    const wide = env.size === 'desktop'; const doc = sheet(packDoc({ s: HELD, sign: signs(s), ours: s.at !== 'open', alone: true }), { label: NAME() }); const open = s.at === 'open';
    return linkFrame({ who: open ? '' : by('SR', 'Salma Rahman', 'client'), bar: open ? `<span class="w">${L(`The pack and ${N} files`, `ملف الإغلاق و${N} مرفقات`)}</span>${go(L('Download', 'تنزيل'), 'get')}` : '' }, desk({ sheet: `${wide ? '' : `<div class="above">${ask(s)}</div>`}${doc}`, notes: wide ? `<div class="aside0">${ask(s)}</div>` : '' }));
  },
  on: { say: (v, a) => { a.state.say = v; a.render(); a.land(`say:${v}`); }, signin: (_, a) => { a.state.at = 'signed'; a.render(); }, send: (_, a) => { if (a.state.say === 'yes') { a.state.at = 'accepted'; a.render(); a.land('yes'); if (env.size === 'desktop') document.querySelector('.sigs')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } a.tell(L('Your answer is recorded', 'سُجّل الرد')); } },
};
export { second, typed };
