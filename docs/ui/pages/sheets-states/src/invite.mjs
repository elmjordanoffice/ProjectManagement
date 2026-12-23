/**
 * Inviting someone. The panel asks for a person, an address and what they will do here, with what that role sees said under it; it leaves a link, because no email is sent yet.
 * What the list behind says follows what was really done: a link that is made is ready, and somebody is invited only once it is copied or put in an email.
 * state: (none) Dana's invitation · link, made · sent, copied · person, somebody new · received, what Dana opens · expired
 */
import { L, env, date, typed, phone } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { go, act, second, done, lead, field } from '../../../kit/parts/controls.mjs';
import { face } from '../../../kit/draw/marks.mjs';
import { moment } from '../../../kit/sheets-states/moments.mjs';
import { sheet, input, notYet, oneOf } from '../../../kit/sheets-states/parts.mjs';
import { team } from '../../../kit/sheets-states/behind.mjs';
import { guest } from '../../../kit/sheets-states/draw.mjs';
import { say } from '../../../kit/sheets-states/forms.mjs';

const ROLES = () => [
  ['team', L('Team member', 'عضو في الفريق'), L('Sees the plan, gives check-ins on their own work', 'اطّلاع على الخطة، وتقديرات عن العمل المسند إليه')],
  ['co', L('Co-manager', 'مدير مشارك'), L('Does what you do, except your private notes', 'صلاحيات مدير المشروع، عدا الملاحظات الخاصة')],
  ['sponsor', L('Sponsor', 'الراعي'), L('Sees the reports and decides what is asked', 'اطّلاع على التقارير، والبتّ فيما يُعرض')],
  ['client', L('Client’s representative', 'ممثل العميل'), L(`Sees only what is shared with ${typed('Qamar Health Cluster')}`, `اطّلاع على ما يُشارَك مع ${typed('Qamar Health Cluster')} فقط`)],
  ['vendor', L('Vendor’s representative', 'ممثل المورّد'), L(`Sees only the tasks given to ${typed('Bayan Hosting')}`, `اطّلاع على مهام ${typed('Bayan Hosting')} فقط`)],
  ['observer', L('Observer', 'مراقب'), L('Reads the plan and changes nothing', 'قراءة الخطة دون تعديل')]];
const roles = (s) => oneOf('role', L('Role', 'الدور'), ROLES(), s.role);
const LINK = 'almodeer.example/invite/8KQ2-VT7M';
const form = (s) => (s.link ? sheet({ title: typed('Dana Yassin'), mark: '', sub: L('Team member', 'عضو في الفريق'), more: '', body: `<div class="who" style="gap:14px">${face('DY', 'us', 'large')}<div class="grow"><p class="m5">${s.copied ? L('Invited today', 'أُرسلت الدعوة اليوم') : L('The invitation is ready to send', 'الدعوة جاهزة للإرسال')}</p><p class="t-note mute">${typed('dana@sarab.example')}</p></div></div>
    <div style="margin-top:22px"><span class="t-note b lab">${L('Send this link', 'رابط الدعوة')}</span><span class="field">${`<bdi class="num" lang="en" dir="ltr" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${LINK}</bdi>`}${icon('LinkSimple', { cls: 'mute' })}</span><p class="t-note mute" style="margin-top:8px">${L(`It works for this email only, until ${date('2027-03-24')}.`, `يعمل لهذا البريد وحده، حتى ${date('2027-03-24')}.`)}</p></div>
    ${s.copied ? '' : `<p class="t-note mute" style="margin-top:8px">${L('Nobody has been told yet.', 'لم يصل إشعار إلى أحد بعد.')}</p>`}`, foot: `${s.copied ? `<div class="acts">${done(L('Copied', 'نُسخ'), '', 'copy')}${act(L('Copy it again', 'نسخه مرة أخرى'), 'copy')}</div>` : go(L('Copy the link', 'نسخ الرابط'), 'copy', { wide: true })}<div class="acts">${act(L('Open an email', 'فتح رسالة بريد'), 'mail')}${act(L('Withdraw it', 'سحب الدعوة'), 'withdraw')}</div>` })
  : sheet({ title: L('Invite someone', 'دعوة شخص'), cls: 'form', body: `${s.blank ? `<div class="stack1">${field(L('Name', 'الاسم'), input({ name: 'name', first: true }))}${field(L('Work email', 'البريد الإلكتروني للعمل'), input({ type: 'email', mode: 'email', name: 'mail', hint: 'name@company.example' }))}</div>` : `<div class="who" style="gap:14px;min-height:64px">${face('DY', 'us', 'large')}<span class="grow"><span class="t-name" style="display:block">${typed('Dana Yassin')}</span><span class="t-note mute">${typed('UX designer')}</span></span>${act(L('Someone else', 'اختيار شخص آخر'), 'blank', { sm: true })}</div><div style="margin-top:16px">${field(L('Work email', 'البريد الإلكتروني للعمل'), input({ value: 'dana@sarab.example', type: 'email', mode: 'email', name: 'mail' }))}</div>`}
    <div style="margin-top:22px"><span class="t-note b lab">${L('What will they do here?', 'الدور في المشروع')}</span>${roles(s)}</div>`,
  foot: s.blank && !s.typed?.mail?.trim() ? notYet(L('Make the invitation', 'إنشاء الدعوة'), L('Write a work email first.', 'يلزم كتابة البريد الإلكتروني أولًا.'), { wide: true, to: 'missing:mail' }) : `${go(L('Make the invitation', 'إنشاء الدعوة'), 'make', { wide: true })}<p class="t-small mute">${L('You get a link to send yourself. No email is sent yet.', 'يظهر رابط تُرسله بنفسك، فالتطبيق لا يرسل بريدًا بعد.')}</p>` }));

/** What the invited person opens, before or after signing in: who asks, to what, and as what. */
const bar = (name, ini) => `<header class="abar"><i class="logo" role="img" aria-label="Almodeer"></i><span class="who t-note">${face(ini, 'you', 'small')}<span class="m5">${typed(name)}</span></span></header>`;
/** The words and what can be done stand at the start, and what they are about beside them, so the first page a guest opens is whole. On a phone it stands between the two. */
const guestPage = (words, about, acts) => { const wide = env.size !== 'phone'; return `<div class="alone">${bar('Dana Yassin', 'DY')}<main class="aw"><div class="duo guest1"><div>${words}${wide ? acts : ''}</div><div>${about}</div>${wide ? '' : `<div>${acts}</div>`}</div></main></div>`; };
/** The project's own line says what the task is part of, and that it is late, before anybody joins. */
const received = () => guestPage(`${lead(say('invitation', 'open', null, true))}<div class="who" style="gap:16px;margin-top:${phone() ? 20 : 32}px">${face('LH', 'us', 'large')}<div><p class="t-body m5">${L(`${typed('Layla Haddad')} invites you`, `الدعوة من ${typed('Layla Haddad')}`)}</p><p class="t-body mute">${L('as a team member', 'بدور عضو في الفريق')}</p></div></div>`,
  `<section class="pcard" aria-labelledby="gp"><h2 class="t-title" id="gp">${typed('Qamar patient portal')}</h2><p class="t-note mute" style="margin-top:2px">${L(`For ${typed('Qamar Health Cluster')}`, `العميل: ${typed('Qamar Health Cluster')}`)}</p><div data-draw="guest" style="margin-top:28px"></div></section>`,
  `<div class="acts" style="margin-top:${phone() ? 0 : 32}px">${go(L('Join the project', 'الانضمام إلى المشروع'), 'none', { wide: phone() })}${act(L('Not now', 'ليس الآن'), 'none')}</div>`);
const expired = () => guestPage(`${lead(say('invitation', 'shut', null, true))}<p class="t-body" style="margin-top:16px;max-width:480px">${L('It is for another account, or it has expired or been withdrawn. Whoever invited you can send a new link.', 'هي لحساب آخر، أو انتهت صلاحيتها، أو سُحبت. ويمكن إرسال رابط جديد من صاحب الدعوة.')}</p>`,
  `<section class="pcard"><p class="t-note mute">${L('You are signed in as', 'الحساب المستخدم الآن')}</p><div class="who" style="gap:14px;margin-top:14px">${face('DY', 'you', 'medium')}<span><b class="b" style="display:block">${typed('Dana Yassin')}</b><span class="t-note mute">${typed('dana@sarab.example')}</span></span></div></section>`,
  `<div class="acts" style="margin-top:${phone() ? 0 : 28}px">${second(L('Use another account', 'استخدام حساب آخر'), 'account')}</div>`);
export default moment({
  title: ['Team and roles', 'الفريق والأدوار'], state: (o) => ({ view: ['received', 'expired'].includes(o.state) ? o.state : 'team', role: 'team', link: ['link', 'sent'].includes(o.state), copied: o.state === 'sent', blank: o.state === 'person' }), alone: (s) => s.view !== 'team',
  frame: { space: 'plan', sub: 'team', count: 4, back: ['plan', L('Plan', 'الخطة')] }, render: (s) => (s.view === 'received' ? received(s) : s.view === 'expired' ? expired() : team(s)), draw: { guest: (w) => guest(w, { start: '2027-01-10', due: '2027-08-31', task: { name: 'UX design and clickable prototype', from: '2027-01-21', due: '2027-02-10' } }) }, opens: (s) => (s.view === 'team' ? () => form(s) : null),
  on: { role: (v, a) => { a.state.role = v; a.render(); }, blank: (_, a) => { a.state.blank = true; a.render(); document.querySelector('[data-field=name]')?.focus(); }, make: (_, a) => { a.state.link = true; a.render(); document.querySelector('.panel h2')?.focus(); a.tell(L('The invitation is ready to send', 'الدعوة جاهزة للإرسال')); }, copy: (_, a) => { a.state.copied = true; a.render(); a.land('copy'); a.tell(L('Copied', 'نُسخ')); }, mail: (_, a) => { a.state.copied = true; a.render(); a.land('mail'); }, account: () => { location.href = 'sign-in.html'; }, withdraw: (_, a) => { a.state.link = false; a.state.copied = false; a.render(); a.land('make'); }, person: (_, a, el) => a.open(() => form(a.state), el) },
});
