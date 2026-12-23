/** Risks and issues with one risk open: the list on the grey, the open risk on the page. On a phone the list is one page and the risk another. */
import { say } from '../../kit/forms.mjs';
import { env, L, phone, typed, line, date, day, days, daysOf, iso, between, count } from '../../kit/lib/env.mjs';
import { icon } from '../../kit/lib/html.mjs';
import { TODAY, PEOPLE, FIRST } from '../../kit/lib/project.mjs';
import { LETTERS } from '../../kit/lib/letters.mjs';
import { go, act, done, answers, src, srcThen, caret, lead, pageName, head } from '../../kit/parts/controls.mjs';
import { entries, beside, key } from '../../kit/parts/entries.mjs';
import { message, drafting, draftsMade, draftPanel } from '../../kit/parts/panel.mjs';
import { rating, square, rated } from '../../kit/parts/rating.mjs';
import { ruler, rulerRest, rulerPitch } from '../../kit/draw/reach.mjs';
import { face, stone } from '../../kit/draw/marks.mjs';
import { hostingWait } from './rehearsal.mjs';

/** The register as the app holds it, every name as typed. Red is past its date; amber is what the app's own rule flags: no owner, no response, or one of the two high and the other at least medium. */
const noOwner = () => L('No owner', 'بلا مسؤول'); const past = () => L('Past its date', 'تجاوز موعده'); const flagged = (why) => L(`Needs attention: ${why[0]}`, `بحاجة إلى انتباه: ${why[1]}`);
const GROUPS = () => [
  [L('Past the date to check', 'تجاوزت موعد التحقق'), [
    { id: 'A1', name: 'The client names its sponsor and single point of contact on time.', note: `${noOwner()} · ${L('to check by 10 January', 'للتحقق بحلول 10 يناير')}`, state: 'late', stateWords: past() },
    { id: 'A2', name: 'Test environments of the hospital information system are available when integration starts.', note: `${noOwner()} · ${L('to check by 1 March', 'للتحقق بحلول 1 مارس')}`, state: 'late', stateWords: past() },
  ]],
  [L('In the next month', 'خلال شهر'), [
    { id: 'R1', name: 'The production environment is late because hosting is not approved.', note: L('Approval needed by 15 March', 'الموافقة مطلوبة بحلول 15 مارس'), state: 'risk', stateWords: flagged(['possible, major', 'ممكن، وأثره كبير']) },
    { id: 'D1', name: 'The client’s written approval of the hosting company.', note: `${noOwner()} · ${L('needed by 15 March', 'مطلوبة بحلول 15 مارس')}`, state: 'risk', stateWords: flagged(['no owner', 'بلا مسؤول']) },
  ]],
  [L('Later', 'لاحقًا'), [{ id: 'A3', name: 'The client supplies anonymised test data before testing starts.', note: `${noOwner()} · ${L('to check by 7 June', 'للتحقق بحلول 7 يونيو')}`, state: 'risk', stateWords: flagged(['no owner', 'بلا مسؤول']) }]],
  [L('No date', 'بلا موعد'), [{ id: 'R2', name: 'Integration slips while test environments are unavailable.', note: L('No review date', 'بلا موعد مراجعة'), state: 'open', stateWords: L('Open', 'مفتوح') }]],
];
/** The filter keeps the groups: R is a risk, A and D are what we rely on. */
const KIND = { all: /./, risks: /^R/, relied: /^[AD]/ };
const shown = (s) => GROUPS().map(([h, items]) => [h, items.filter((e) => KIND[s.show].test(e.id))]).filter(([, items]) => items.length);
const TITLE = 'The production environment is late because hosting is not approved.';
const RESPONSE = 'Ask for the written approval now and agree a date for it with the client.';
const SIGN = 'No approval a month before the environment is due.';

const part = (h, body) => `<section class="part"><h2 class="t-name" style="margin-bottom:12px">${h}</h2>${body}</section>`;
const said = (en) => (env.rtl ? line(en) : typed(en));
const step = (by, words, off) => `<button class="sq ring" data-do="day:${by}" data-key="day:${by}" aria-label="${words}"${off ? ' aria-disabled="true"' : ''}>${icon(by < 0 ? 'CaretLeftBold' : 'CaretRightBold', { size: 16, flip: true })}</button>`;
function reviewDate(s) {
  const v = s.review; return `<div class="given"><div class="grow"><span class="t-title nb"${v ? '' : ' style="color:var(--mute)"'}>${v ? date(v) : L('No date yet', 'بلا موعد')}</span>${v ? ` <span class="t-note mute nb">${L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}</span>` : ''}</div>${step(-1, L('A day back', 'يوم إلى الوراء'), !v || between(TODAY, v) <= 1)}${step(1, L('A day on', 'يوم إلى الأمام'))}</div>
    <div data-draw="ruler" class="ruler" tabindex="0" role="slider" aria-label="${L('Review date', 'موعد المراجعة')}" aria-valuemin="1" aria-valuemax="${FURTHEST}" aria-valuenow="${v ? between(TODAY, v) : 1}" aria-valuetext="${v ? date(v) : L('No date yet', 'بلا موعد')}" data-key="ruler" style="margin-top:10px"></div>
    <div class="acts">${v ? act(L('Clear', 'مسح'), 'review:none', { sm: true }) : ''}${act(L('Type a date', 'كتابة موعد'), '#', { sm: true })}</div>`;
}
/** The ruler gives a day from tomorrow to a year from today. */
const FURTHEST = 365; const within = (n) => Math.min(day(TODAY) + FURTHEST, Math.max(day(TODAY) + 1, n));
const NOW = () => ({ still: L('Still likely, said today', 'ما زال مرجّحًا، سُجّل اليوم'), happened: L('Happened. It is now an issue', 'وقع، وأصبح مشكلة'), closed: L('Closed today', 'أُغلق اليوم') });
/** The date in hand, said. */
const given = (s) => (s.review ? `${date(s.review)}, ${L(`in ${days(between(TODAY, s.review))}`, `بعد ${daysOf(between(TODAY, s.review))}`)}` : L('No date yet', 'بلا موعد'));
const kind = () => L('Risk, raised today', 'خطر مُسجّل اليوم'); const more = () => `<button class="sq" aria-label="${L('More', 'المزيد')}" style="margin-inline-end:-10px">${icon('DotsThreeBold', { size: 22 })}</button>`;
/** A person decides in the first screen: how long is left, what waiting does, and the message that ends the wait. */
const need = (mark = '') => L(`The written approval ${src('B.4')} is needed by 15 March ${srcThen('D1', mark)}`, `الموافقة الكتابية ${src('B.4')} مطلوبة بحلول 15 مارس ${srcThen('D1', mark)}`);
const ifNot = () => L('If it takes seven weeks again, the environment lands on 13 June, not 30 May. Go-live doesn’t move.', 'وإذا استغرقت سبعة أسابيع مجددًا، تجهز البيئة في 13 يونيو بدلًا من 30 مايو، ولا يتغيّر موعد التشغيل.');
const WRITE = () => L('Message to Salma', 'رسالة إلى العميل');
function entry(s) {
  const small = phone();
  return `${small ? pageName(kind()) : `<header class="first"><p class="t-note mute">${kind()}</p>${more()}</header>`}<p class="t-name" style="max-width:560px">${line(TITLE)}</p>
    <div style="margin-top:${small ? 10 : 20}px">${lead(say('risks', 'left', { n: 5 }))}</div>
    <p class="t-body mute" style="margin-top:6px;max-width:640px">${small ? need() : `${need('.')} ${ifNot()}`}</p>
    <div data-draw="hosting" style="margin-top:${small ? 16 : 26}px"></div>
    <div class="acts" style="margin-top:${small ? 12 : 22}px">${message(s, 'hosting', WRITE(), go, { wide: small })}${s.drafted?.hosting || s.sent?.hosting ? '' : `<span class="t-note mute">${L('Deputy drafts it. You read it and send it.', 'يصوغها النائب، وعليك قراءتها وإرسالها.')}</span>`}</div>${small ? `<p class="t-body" style="margin-top:14px">${ifNot()}</p>` : ''}
    <div class="pair">${part(L('What we do about it', 'ما الذي نفعله'), `<div class="who" style="align-items:flex-start;gap:14px">${face(PEOPLE.yousef[0], 'us', 'medium')}<div><p class="t-body m5">${said(RESPONSE)}</p><p class="t-note mute" style="margin-top:2px">${typed('Yousef Karim')} · ${L('owner', 'المسؤول')}</p></div></div><p class="t-note mute" style="margin-top:14px">${L('Early sign', 'العلامة المبكرة')}</p><p class="t-body bal">${said(SIGN)}</p>`)}
    ${part(L('Where it stands today', 'وضعه اليوم'), s.now ? `<div class="acts">${done(NOW()[s.now], 'unnow', 'now')}</div>` : answers('now', [['still', L('Still likely', 'ما زال مرجّحًا')], ['happened', L('Happened', 'وقع')], ['closed', L('Closed', 'أُغلق')]], undefined, { label: L('Where it stands today', 'وضعه اليوم') }))}</div>
    <div class="pair">${part(L('How likely, and how much', 'الاحتمال والأثر'), rating(s))}
    ${part(L('Review it on', 'موعد المراجعة'), reviewDate(s))}</div>
    ${part(L('Tied to the same approval', 'مرتبط بالموافقة نفسها'), `<ul class="rows">${LINKED().map(([w, n, to]) => `<li><div class="row"><span class="grow"><a class="nm stretch" style="font-weight:500;display:block" href="${to ? `${to}${location.hash}` : '#'}">${w}</a><span class="t-note mute">${n}</span></span>${caret()}</div></li>`).join('')}</ul>`)}
    <div class="acts" style="margin-top:20px">${act(L('Correct', 'تصحيح'), '#', { sm: true })}${act(L('Set aside', 'استبعاد'), '#', { sm: true })}${act(L('Comments', 'التعليقات'), '#', { sm: true })}</div>`;
}
const LINKED = () => [
  [said('The client’s written approval of the hosting company.'), L('Dependency, no owner', 'اعتمادية بلا مسؤول')],
  [said('Production environment ready'), L(`Due 13 May, 15 May in ${src('B.5')}`, `الموعد 13 مايو، و15 مايو في ${src('B.5')}`)],
  [L('Is Bayan Hosting approved in writing?', 'هل اعتُمدت شركة الاستضافة كتابيًا؟'), L('A question for Salma, in Today', 'سؤال إلى العميل، في «اليوم»'), 'today.html'],
  [L('Hosting approval takes weeks, not\u00a0days', 'تستغرق الموافقة على الاستضافة أسابيع لا\u00a0أيامًا'), L('A way to fail, in the Rehearsal room', 'طريقة للتعثّر، في «غرفة التمرين»'), 'rehearsal.html'],
];
const listSide = (s) => `<header style="display:flex;align-items:center;justify-content:space-between;min-height:44px"><${phone() ? 'h1' : 'h2'} class="${env.wide || phone() ? 't-title' : 't-name'}">${L('Risks and issues', 'المخاطر والمشكلات')}</${phone() ? 'h1' : 'h2'}><button class="sq" style="margin-inline-end:-10px" aria-label="${L('Add', 'إضافة')}">${icon('PlusBold')}</button></header>
  <p class="t-note mute">${L('6 entries, 5 need attention', '6 بنود، منها 5 بحاجة إلى انتباه')}</p>
  <div class="seg" style="margin-top:6px" role="group" aria-label="${L('Show', 'عرض')}">${[['all', L('All', 'الكل')], ['risks', L('Risks', 'المخاطر')], ['relied', L('Relied on', 'ما نعتمد عليه')]].map(([k, w]) => `<button aria-pressed="${s.show === k}" data-do="show:${k}" data-key="show:${k}"><span>${w}</span></button>`).join('')}</div>
  ${entries(shown(s), phone() ? null : 'R1')}${key([['late', L('past its date', 'تجاوز موعده')], ['risk', L('needs attention', 'بحاجة إلى انتباه')], ['open', L('open', 'مفتوح')]])}<div class="acts" style="margin-top:14px">${act(L('Full table', 'الجدول الكامل'), '#', { sm: true })}${act(L('Export', 'تصدير'), '#', { sm: true })}</div>`;

/** Nothing recorded on the first day: one page, not a list beside an empty pane. What each kind of entry is for is said once, here, where someone may not have kept a register before. */
const KINDS = () => [
  [L('Risks', 'المخاطر'), L('what may happen, with its response and early sign', 'ما قد يقع، مع الاستجابة والعلامة المبكرة')], [L('Issues', 'المشكلات'), L('what has happened and needs settling', 'ما وقع ويحتاج إلى حل')],
  [L('Assumptions', 'الافتراضات'), L('what we take as true until it is checked', 'ما نفترض صحته إلى أن يُتحقق منه')], [L('Dependencies', 'الاعتماديات'), L('what others must give us, and by when', 'ما ننتظره من الآخرين، وموعده')],
];
function firstDay() {
  const name = L('Risks and issues', 'المخاطر والمشكلات');
  return `<section class="wrap"><div class="in">${phone() ? pageName(name) : `<header class="mast"><span class="t-body b">${name}</span></header>`}
    ${lead(say('risks', 'none'))}<p class="t-body mute" style="margin-top:8px;max-width:640px">${L('Almodeer composes the first entries from the contract and the team list, and Deputy drafts the rest. Nothing counts until you confirm it.', 'تُؤلَّف البنود الأولى من العقد وقائمة الفريق، ويصوغ النائب الباقي. ولا يُحتسب شيء قبل تأكيدك له.')}</p>
    <div class="acts" style="margin-top:${phone() ? 24 : 28}px">${go(L('Start the registers', 'بدء السجلات'), 'none', { wide: phone() })}${act(L('Add one yourself', 'إضافة بند يدويًا'), '#', { sm: phone() })}</div></div></section>
  <section class="wrap band" style="margin-top:${phone() ? 40 : 56}px"><div class="in">${head(L('What they will hold', 'ما ستضمه السجلات'))}<ul class="rows" style="margin-top:8px;max-width:760px">${KINDS().map(([w, n]) => `<li><div class="row"><span class="mk18">${stone('open')}</span><span class="grow"><span class="nm" style="display:block">${w}</span><span class="t-note mute">${n}</span></span></div></li>`).join('')}</ul></div></section>`;
}
const page = {
  title: ['Risks and issues', 'المخاطر والمشكلات'],
  state: (o) => ({ l: 3, i: 4, show: 'all', review: null, centre: null, list: o.state === 'list', first: o.state === 'new', drafted: ['drafted', 'message'].includes(o.state) ? { hosting: true } : {}, want: o.state }),
  frame: (s) => ({ space: 'plan', sub: 'risks', ...(s.first ? { count: 1, early: true, drafts: 0, today: FIRST.today } : { count: 4 }), back: s.list || s.first || !phone() ? ['plan', L('Plan', 'الخطة')] : ['risks', L('Risks and issues', 'المخاطر والمشكلات'), 'entries'] }),
  render: (s) => (s.first ? firstDay() : phone() ? (s.list ? `<section class="wrap"><div class="in" style="padding-top:8px">${listSide(s)}</div></section>` : `<section class="wrap"><div class="in">${entry(s)}</div></section>`) : beside(listSide(s), entry(s))),
  draw: { hosting: hostingWait, square, ruler: (w, s) => ruler(w, { value: s.review, centre: s.review ?? s.centre, today: TODAY, notes: [{ date: '2027-03-15', words: L('approval needed', 'الموافقة مطلوبة') }] }) },
  mine: (s) => draftsMade(s, { hosting: () => L('Message to Salma about the hosting approval', 'رسالة إلى العميل عن الموافقة على الاستضافة') }),
  opens: (s) => { if (s.want === 'message') { s.reading = 'hosting'; return () => draftPanel(LETTERS.hosting()); } return null; },
  after: (s, a) => {
    const el = document.querySelector('.ruler'); if (!el) return; const dir = env.rtl ? -1 : 1; let from = null; const pitch = rulerPitch();
    const set = (d) => { s.review = iso(within(d)); a.render(); document.querySelector('.ruler').focus({ preventScroll: true }); };
    el.addEventListener('pointerdown', (e) => { from = { x: e.clientX, c: s.review || s.centre ? day(s.review ?? s.centre) : rulerRest(el.clientWidth, TODAY), moved: false }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!from) return; const by = Math.round(((from.x - e.clientX) * dir) / pitch); if (by) from.moved = true; s.centre = iso(from.c + by); el.innerHTML = ruler(el.clientWidth, { value: s.centre, centre: s.centre, today: TODAY }); });
    el.addEventListener('pointerup', (e) => { const r = el.getBoundingClientRect(); const at = dir * Math.round((e.clientX - r.left - r.width / 2) / pitch); const f = from; from = null; set(f.moved ? day(s.centre) : f.c + at); });
    el.addEventListener('keydown', (e) => { const now = day(s.review ?? TODAY); const to = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: day(TODAY) + 1, End: day(TODAY) + FURTHEST }[e.key]; if (!to) return; e.preventDefault(); set(to); });
  },
  on: {
    none: () => {}, ...drafting({ hosting: LETTERS.hosting }),
    rate: (v, a) => { [a.state.l, a.state.i] = v.split('.').map(Number); a.render(); },
    likely: (v, a) => { a.state.l = Math.min(5, Math.max(1, a.state.l + Number(v))); a.render(); a.tell(rated(a.state)); }, impact: (v, a) => { a.state.i = Math.min(5, Math.max(1, a.state.i + Number(v))); a.render(); a.tell(rated(a.state)); },
    day: (v, a) => { a.state.review = iso(within(day(a.state.review ?? TODAY) + Number(v))); a.render(); a.tell(given(a.state)); }, review: (_, a) => { a.state.review = null; a.render(); a.land('ruler'); a.tell(given(a.state)); },
    now: (v, a) => { a.state.now = v; a.render(); a.tell(NOW()[v]); }, unnow: (_, a) => { const was = a.state.now; a.state.now = null; a.render(); a.land(`now:${was}`); a.tell(L('Undone', 'تُراجع عنه')); },
    show: (v, a) => { a.state.show = v; a.render(); const n = shown(a.state).reduce((t, [, items]) => t + items.length, 0); a.tell(count(n, ['entry', 'entries'], ['بند واحد', 'بندان', 'بنود', 'بندًا', 'بند'])); },
    entries: (_, a) => { a.state.list = true; a.render(); scrollTo(0, 0); a.land('open:R1'); },
    open: (id, a) => { if (id !== 'R1') return; a.state.list = false; a.render(); scrollTo(0, 0); if (phone()) a.land(); },
  },
};
export default page;
