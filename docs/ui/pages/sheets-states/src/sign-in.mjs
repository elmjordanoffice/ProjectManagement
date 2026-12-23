/**
 * Sign-in: the name, one line about what this is for, and the two ways in. They are of equal weight, so neither is orange. The way used last on this device comes first and says so.
 * The headline has one place in every state: what goes wrong and the development list open under the two ways in, and push nothing up.
 * Beside them, from a tablet's height or a desktop's width, one drawing of what the app keeps in view, labelled as an example.
 * state: (none) · dev, the development list open · failed, it didn't work
 */
import { L, typed, phone } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { lead } from '../../../kit/parts/controls.mjs';
import { face } from '../../../kit/draw/marks.mjs';
import { moment } from '../../../kit/sheets-states/moments.mjs';
import { unsaved } from '../../../kit/sheets-states/parts.mjs';
import { example } from '../../../kit/sheets-states/draw.mjs';
import { say } from '../../../kit/sheets-states/forms.mjs';
import { MARKS } from '../../../kit/sheets-states/icons.mjs';

const ALL = () => [['LH', 'Layla Haddad', L('Project manager', 'مدير المشروع')], ['HA', 'Hana Aziz', L('Co-manager', 'مدير مشارك')], ['YK', 'Yousef Karim', L('Team member', 'عضو في الفريق')], ['LF', 'Lina Farouk', L('Team member', 'عضو في الفريق')], ['OS', 'Omar Saleh', L('Sponsor', 'الراعي')], ['SR', 'Salma Rahman', L('Client’s representative', 'ممثل العميل'), 'client'], ['RA', 'Rami Aoun', L('Vendor’s representative', 'ممثل المورّد'), 'vendor'], ['FN', 'Faris Nasser', L('Owner', 'المالك')], ['MQ', 'Maha Qasim', L('Administrator', 'مسؤول المؤسسة')], ['NF', 'Noura Al-Faisal', L('Portfolio lead', 'قائد المحفظة')], ['RK', 'Reem Khatib', L('Guest', 'ضيف'), 'client']];
const way1 = (ic, words, last) => `<button class="btn line3" data-do="none" style="width:100%;min-height:52px;justify-content:flex-start;gap:14px;padding-inline:20px">${MARKS[ic]}<span class="grow" style="text-align:start">${words}</span>${last ? `<span class="t-small mute" style="font-weight:500">${L('Last used here', phone() ? 'آخر استخدام هنا' : 'آخر طريقة استُخدمت هنا')}</span>` : ''}</button>`;
export default moment({
  title: ['Sign in', 'تسجيل الدخول'], alone: () => true, state: (o) => ({ dev: o.state === 'dev', failed: o.state === 'failed' }),
  render: (s) => `<div class="alone"><main class="signs"><div class="sl"><header style="display:flex;justify-content:space-between;align-items:center;gap:20px"><i class="logo" role="img" aria-label="Almodeer"></i><button class="act sm" data-lang><span lang="${L('ar', 'en')}">${L('العربية', 'English')}</span></button></header>
    <div class="sm1">${lead(say('signIn', 'always', null, true))}<p class="t-body mute" style="margin-top:14px">${L('Sign in with your work account', 'تسجيل الدخول بحساب العمل')}</p>
    <div class="two1">${way1('google', L('Continue with Google', 'المتابعة بحساب Google'), true)}${way1('microsoft', L('Continue with Microsoft', 'المتابعة بحساب Microsoft'))}</div>${s.failed ? `<div style="margin-top:16px;max-width:440px">${unsaved(L('Sign-in didn’t work.', 'تعذّر تسجيل الدخول.'), L('Choose an account and try again.', 'يمكن اختيار حساب وإعادة المحاولة.'))}</div>` : ''}</div>
    <footer>${`<button class="lrow" data-do="dev" data-key="dev" aria-expanded="${!!s.dev}" style="border-top:0;min-height:44px;gap:10px"><span class="t-note mute m5">${L('Development sign-in', 'تسجيل الدخول للتطوير')}</span>${icon('CaretDownBold', { size: 12, cls: `mute${s.dev ? ' up' : ''}` })}</button>`}${s.dev ? `<ul class="devs">${ALL().map(([i, n, r, side = 'us']) => `<li><button data-do="none">${face(i, side, 'small')}<span class="grow" style="text-align:start"><span class="m5" style="display:block;line-height:1.375rem">${typed(n)}</span><span class="t-small mute">${r}</span></span></button></li>`).join('')}<li><button data-do="none">${icon('Envelope', { cls: 'mute' })}<span class="grow m5" style="text-align:start">${L('Another address', 'عنوان بريد آخر')}</span></button></li></ul>` : ''}</footer></div>
    <div class="sr1"><div data-draw="ex" style="width:100%;max-width:620px;margin-inline:auto"></div><p class="t-small mute" style="margin-top:${phone() ? 12 : 48}px;text-align:center">${L('An example', 'مثال')}</p></div></main></div>`,
  draw: { ex: (w) => example(w) }, on: { dev: (_, a) => { a.state.dev = !a.state.dev; a.render(); } },
});
