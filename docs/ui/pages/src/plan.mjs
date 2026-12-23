/** Plan's home. A brief: when go-live lands, the line that shows it, the changes that would move it, then the twelve pages behind it. */
import { forms } from '../../kit/tokens.mjs';
import { say, under } from '../../kit/forms.mjs';
import { env, L, date, shortDate, days, day, iso, phone, typed, line, count, between, byDays, lateWords, lateOn, before } from '../../kit/lib/env.mjs';
import { TODAY, START, MILESTONES, SCENARIOS, GOLIVE, BESIDE, FIRST } from '../../kit/lib/project.mjs';
import { go, act, lead, head, caret, sum } from '../../kit/parts/controls.mjs';
import { asList, listPanel, panel } from '../../kit/parts/panel.mjs';
import { slip, besideRow, blend, landings, dueOf, lateOf } from '../../kit/draw/slip.mjs';
import { stones } from '../../kit/draw/marks.mjs';
import { heard } from '../../kit/draw/frame.mjs';

const AT = { on: GOLIVE.pace, late: between(GOLIVE.due, GOLIVE.pace) };
/** The basis in quiet ink, the lateness in red beside its word. */
const basis = (words) => { const [say1, late] = words.split('. '); return `<span class="mute">${say1}.</span> <b class="b latew nb">${late}</b>`; };
const num = (D) => D.map((r) => r.map(day));
const ends = (s) => s.dates.at(-1);
const BASE = SCENARIOS[0];
const nameOf = (s) => (s.id === 'asis' ? L('The plan as it is', 'الخطة كما هي') : env.rtl ? line(s.name) : typed(s.name));
/** A date is told against the contract, in red when it is past it; what the change did to it follows in quiet ink. */
const against = (d) => { const n = between(GOLIVE.due, d); return n > 0 ? `<span class="latew">${lateWords(n)}</span>` : `<span class="m5">${L('on the contract’s date', 'في موعد العقد')}</span>`; };
const moved = (s, k) => { const d = day(ends(s)[k]) - day(ends(BASE)[k]); return s.id === 'asis' || !d ? '' : d < 0 ? L(`${days(-d)} sooner`, `أبكر ${byDays(-d)}`) : L(`${days(d)} later`, `أبعد ${byDays(d)}`); };
/** What a change does comes first, because the dates it starts from are already on the page: how much sooner or later, then the day it gives and how that stands to the contract. */
const cell = (s, k) => `${moved(s, k) ? `<b class="t-body b" style="display:block">${moved(s, k)}</b>` : ''}<span class="${moved(s, k) ? 't-note' : 't-body'} m5 nb" style="display:block">${date(ends(s)[k])}</span><span class="t-small" style="display:block">${against(ends(s)[k])}</span>`;
/** Where a change leaves go-live alone, what it does move leads, in the same weight as its neighbours, and go-live's standing still is said last. */
const beside = (s) => day(s.beside) - day(BASE.beside); const fewer = (s) => BASE.late - s.late;
const does = (s) => (beside(s) ? [L(`${days(beside(s))} later`, `أبعد ${byDays(beside(s))}`), L('Production environment ready', 'جاهزية بيئة الإنتاج')] : [L(`${fewer(s)} fewer`, 'أقل بالتزام واحد'), L('lands after its due date', 'يتجاوز موعده')]);
const FIXED = () => L('Go-live doesn’t move', 'لا يتغيّر موعد التشغيل');
const stays = (s) => { const [big, what] = does(s); return `<b class="t-body b" style="display:block">${big}</b><span class="t-note m5 bal" style="display:block">${what}</span><span class="t-small mute" style="display:block">${FIXED()}</span>`; };
const BASIS = () => [L('If the rest goes to plan', 'إذا سار باقي العمل وفق الخطة'), L('At the pace so far', 'بالوتيرة الحالية')];
const short = () => [L('if the rest goes to plan', 'إن سار الباقي حسب الخطة'), L('at the pace so far', 'بالوتيرة الحالية')];
const LABEL = () => L('Changes tried', 'تغييرات سبقت تجربتها');
/** What a change does beside go-live, from the same scenario. */
const NOTES = {
  early: () => L('Go-live is back on the contract’s date if the rest goes to plan. 21 commitments still land after their due dates, not 24.', 'يرجع موعد التشغيل إلى موعده في العقد إذا سار باقي العمل وفق الخطة. ويبقى 21 التزامًا متأخرًا عن موعده بدلًا من 24.'),
  holidays: () => L('Five days off in May put go-live 7 days further from the contract.', 'خمسة أيام عطلة في مايو تُبعد التشغيل عن موعد العقد 7 أيام أخرى.'),
  hosting: () => { const [was, now] = [BASE, SCENARIOS[3]].map((c) => c.beside); return L(`The production environment lands on ${date(now)}, not\u00a0${date(was)}. That is still ${before(between(now, GOLIVE.plan))}, so go-live doesn’t move.`, `تجهز بيئة الإنتاج في ${date(now)} بدلًا من ${date(was)}. ويبقى ذلك ${before(between(now, GOLIVE.plan))}، فلا يتغيّر موعده.`); },
  after: () => L('It needs a change request: the contract has secure messaging before go-live. 23 commitments land after their due dates, not 24.', 'يحتاج إلى طلب تغيير، فالعقد يضع المراسلة الآمنة قبل التشغيل. ويتجاوز 23 التزامًا موعده بدلًا من 24.'),
};
const radio = (s, c, cls, style = '') => `<button class="${cls}" role="radio" aria-checked="${s.pick === c.id}" tabindex="${s.pick === c.id ? 0 : -1}" data-do="pick:${c.id}" data-key="pick:${c.id}"${style ? ` style="${style}"` : ''}>`;
const openIt = () => act(L('Open in What\u00a0if…', 'فتحه في «ماذا لو…»'), '#', { sm: phone() });

/* Five columns where there is room, rows with both dates beside them on a tablet, rows with both under their name on a phone. */
const columns = (s) => `<div class="compare" role="radiogroup" aria-label="${LABEL()}"><div class="h"><span></span>${BASIS().map((b) => `<span class="cell t-note mute bal">${b}</span>`).join('')}</div>${SCENARIOS.map((c) => `${radio(s, c, 'col')}<span class="t-note b bal">${nameOf(c)}</span>${c.same ? `<span class="cell t-note">${stays(c)}</span>` : [0, 1].map((k) => `<span class="cell">${cell(c, k)}</span>`).join('')}</button>`).join('')}</div>`;
const table = (s) => `<div class="tries two2" role="radiogroup" aria-label="${LABEL()}"><div class="t-note mute heads"><span></span>${BASIS().map((b) => `<span>${b}</span>`).join('')}</div>${SCENARIOS.map((c) => `<div style="border-top:1px solid var(--hair)">${radio(s, c, 'try')}<span class="mk"></span><span class="grow nm" style="padding-inline-end:20px">${nameOf(c)}</span>${c.same ? `<span class="v2 t-note">${stays(c)}</span>` : [0, 1].map((k) => `<span class="v">${cell(c, k)}</span>`).join('')}</button></div>`).join('')}</div>`;
/** What the chosen change does stands straight under it, with the way into it. */
const rows = (s) => `<div class="tries" role="radiogroup" aria-label="${LABEL()}">${SCENARIOS.map((c, i) => `<div${i ? ' style="border-top:1px solid var(--hair)"' : ''}>${radio(s, c, 'try')}<span class="mk"></span><span class="grow"><span class="nm" style="display:block">${nameOf(c)}</span>${heard('. ')}${c.same ? `<span class="t-note" style="display:block"><b class="m5">${does(c)[0]}</b> <span class="mute">${does(c)[1]}</span></span><span class="t-note mute" style="display:block">${FIXED()}</span>` : [0, 1].map((k) => `<span class="t-note bal" style="display:block"><b class="m5${between(GOLIVE.due, ends(c)[k]) > 0 ? ' latew' : ''}">${shortDate(ends(c)[k])}</b> <span class="mute">${ends(c)[k] === GOLIVE.due ? L('in the contract and if the rest goes to plan', 'في العقد وإن سار الباقي حسب الخطة') : short()[k]}</span></span>`).join(heard(', '))}</span></button>${s.pick === c.id && NOTES[c.id] ? `<div class="says"><p class="t-note">${NOTES[c.id]()}</p>${openIt()}</div>` : ''}</div>`).join('')}</div>`;
const form = () => (phone() || env.content / env.scale < forms.compare[0] ? rows : env.content / env.scale < forms.compare[1] ? table : columns);

/** The pages behind the plan. A page with a gap says it in ink and comes first; one with none stays quiet. Only the entries' own states are drawn. */
const PAGES = () => [
  [L('What we promised', 'ما التزمنا به'), [
    ['#', L('Contract', 'العقد'), L('13 dates to set', '13 موعدًا ينتظر التحديد'), 1],
    ['#', L('Scope and quality', 'النطاق والجودة'), L('5 deliverables without acceptance criteria', '5 مُخرَجات بلا معايير قبول'), 1],
    ['#', L('Charter and plans', 'الميثاق والخطط'), L('7 plans, none approved yet', '7 خطط لم تُعتمد بعد'), 1],
    ['#', L('Documents', 'المستندات'), L('Annex A is missing', 'الملحق A مفقود'), 1],
  ]],
  [L('How we get there', 'كيف نصل إليه'), [
    ['#', L('Schedule', 'الجدول الزمني'), L('28 tasks, 4 done, 5 past their planned finish', '28 مهمة: أُنجزت 4، و5 تجاوزت موعد انتهائها المخطط'), 1],
    ['#', L('Budget', 'الميزانية'), L('SAR 308,654 over, at the cost so far', 'تجاوز 308,654 ريالًا بمعدل الإنفاق الحالي'), 1],
    ['#', L('Stakeholders', 'أصحاب المصلحة'), L('2 parties no planned message reaches', 'طرفان لا تصلهما أي رسالة مخططة'), 1],
    ['#', L('Team and roles', 'الفريق والأدوار'), L('11 people in 3 parties', '11 شخصًا في 3 أطراف')],
  ]],
  [L('What could change it', 'ما قد يغيّره'), [
    ['risks.html', L('Risks and issues', 'المخاطر والمشكلات'), L('5 of 6 need attention', '5 من 6 بحاجة إلى انتباه'), 1, ['late', 'late', 'risk', 'risk', 'risk', 'open']],
    ['rehearsal.html', L('Rehearsal room', 'غرفة التمرين'), L('4 ways to fail, none answered', '4 طرق للتعثّر لم يُجب عن أي منها'), 1],
    ['#', L('Decisions and lessons', 'القرارات والدروس'), L('2 decisions due, 15 and 24 March', 'قراران مطلوبان في 15 و24 مارس'), 1],
    ['#', L('What if…', 'ماذا لو…'), L('4 changes kept', '4 تغييرات محفوظة')],
  ]],
];
/** The same twelve on a project's first day, when only the contract has been read. */
const FIRST_FACTS = () => { const none = L('Nothing yet', 'لا شيء بعد'); return [[[L(`${FIRST.facts} facts to check`, `${FIRST.facts} معلومة بانتظار المراجعة`), 1], none, L('7 plans to draft from what you confirm', '7 خطط تُصاغ مما تؤكده'), L('The contract, read', 'العقد، وقد قُرئ')], [L('No tasks yet', 'لا مهام بعد'), none, none, none], [none, L('Not rehearsed yet', 'لم يُجرَ تمرين بعد'), none, L('Needs a Schedule', 'يحتاج إلى جدول زمني')]]; };
const firstPages = () => PAGES().map(([h, list], g) => [h, list.map(([to, name], i) => { const f = FIRST_FACTS()[g][i]; return Array.isArray(f) ? [to, name, ...f] : [to, name, f]; })]);
const pageRow = ([to, name, fact, gap, marks]) => `<li><a class="row" href="${to === '#' ? '#' : `${to}${location.hash}`}"><span class="grow"><span class="nm">${name}</span><span class="t-note${gap ? '' : ' mute'}">${fact}</span></span>${marks ? stones(marks, { k: 0.86 }) : ''}</a></li>`;

/**
 * The change being tried is the drawing's caption: its name, then what it gives, so nobody reads the page's large date as its result. The name and the result are two texts,
 * side by side where they fit and one under the other where they don't. A desktop gives both dates, a tablet the one the page's large date can be held against, and a phone the
 * one that isn't in the drawing's last row. On a desktop and a tablet its room is always kept; on a phone, where the changes are far below, it isn't.
 */
const gives = (c) => { const [plan, pace] = ends(c); const d = (on, brief) => (on > GOLIVE.due ? lateOn(date(on, brief)) : `<b class="b nb" style="color:var(--ink)">${date(on, brief)}</b>`); return c.same ? FIXED() : phone() ? `${d(plan, true)} ${short()[0]}` : !env.wide ? `${d(pace)} ${short()[1]}` : L(`${d(plan)} if the rest goes to plan, ${d(pace)} at the pace so far`, `${d(plan)} إذا سار باقي العمل وفق الخطة، و${d(pace)} بالوتيرة الحالية`); };
const trying = (s) => { const c = SCENARIOS.find((x) => x.id === s.pick); if (s.pick === 'asis') return phone() ? '' : '<div class="trying"></div>'; return `<p class="trying t-note">${heard(L('With this change: ', 'مع هذا التغيير: '))}<b class="b">${typed(c.name)}</b>${heard(': ')}<span class="mute">${gives(c)}</span></p>`; };
function render(s) {
  if (s.first) return firstDay(s);
  const wide = env.wide; const low = phone() || !wide; const pick = SCENARIOS.find((c) => c.id === s.pick); const note = NOTES[s.pick]?.(); const make = form(); const inRow = make === rows; const at = { ...AT, tried: s.pick !== 'asis' };
  const hint = `<p class="t-note mute bal" style="margin:${phone() ? 4 : 0}px 0 ${phone() ? 8 : 16}px">${L('Choose one to see the line bend. Nothing in the plan changes.', 'اختيار أحدها يحرّك الخط، ولا يتغيّر شيء في الخطة.')}</p>`;
  /* The two small actions stand beside the basis on a desktop and under the drawing on anything narrower, where the basis needs its line. */
  const ways = `${asList('slip', { sm: true })}${act(L('How this is worked out', 'طريقة الحساب'), 'sums', { open: !!s.sums, opens: 'sums', sm: true })}`; const tryIt = go(L('Try a change', 'تجربة تغيير'), 'try', { wide: phone() });
  return `<section class="wrap"><div class="in">${phone() ? '' : `<header class="mast"><span class="t-body b">${L('Plan', 'الخطة')}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ''}>${lead(say('plan', 'pace', at))}<div class="basis"><p class="t-body">${basis(under('plan', 'pace', at))}</p>${low ? '' : `<span class="acts">${ways}</span>`}</div></div>
    ${trying(s)}<div data-draw="slip"></div>${phone() ? `<div style="margin-top:18px">${tryIt}</div>` : ''}${low ? `<div class="acts" style="margin-top:${phone() ? 6 : 14}px${phone() ? ';justify-content:center' : ''}">${ways}</div>` : ''}${s.sums ? sums() : ''}${phone() ? '<div class="apart"><div data-draw="beside"></div></div>' : ''}</div></section>
  <section class="wrap" style="padding-top:${phone() ? 36 : 28}px"><div class="in"><header class="hd"><h2 class="t-title">${LABEL()}</h2>${phone() ? '' : tryIt}</header>${hint}
    ${inRow ? `<div class="pin"><div data-draw="ends"></div></div>` : ''}${make(s)}
    ${inRow || !note ? '' : `<div class="acts" style="margin-top:14px;justify-content:space-between"><p class="t-note bal" style="flex:1 1 380px;max-width:640px">${note}</p>${openIt()}</div>`}</div></section>
  ${behind(PAGES(), `${act(count(12, ['gap', 'gaps'], ['فجوة واحدة', 'فجوتان', 'فجوات', 'فجوة', 'فجوة']), '#')}${act(count(3, ['draft to confirm', 'drafts to confirm'], ['مسودة للتأكيد', 'مسودتان للتأكيد', 'مسودات للتأكيد', 'مسودة للتأكيد']), '#')}`)}`;
}
const behind = (pages, ways) => `<section class="wrap band" style="margin-top:${env.wide ? 48 : 40}px"><div class="in">${head(L('What the plan rests on', 'ما تقوم عليه الخطة'), ways)}
    <div class="idx" style="margin-top:${phone() ? 12 : 20}px">${pages.map(([h, list], i) => `<div${i && phone() ? ' style="margin-top:28px"' : ''}><h3 class="t-note mute m5">${h}</h3><ul class="rows">${list.map(pageRow).join('')}</ul></div>`).join('')}</div></div></section>`;
/** A project one day old: the contract's own dates, straight, with nothing yet to measure them by. There is nothing to bend, so the changes and their button aren't there; the way on is the facts the plan will be made from. */
function firstDay() {
  return `<section class="wrap"><div class="in">${phone() ? '' : `<header class="mast"><span class="t-body b">${L('Plan', 'الخطة')}</span></header>`}
    <div${phone() ? ' style="margin-top:8px"' : ''}>${lead(say('plan', 'asked', { on: GOLIVE.due }))}<p class="t-body mute" style="margin-top:8px">${under('plan', 'asked', { on: GOLIVE.due })}</p></div>
    <div data-draw="first" style="margin-top:${phone() ? 20 : 32}px"></div>
    <div class="acts" style="margin-top:${phone() ? 20 : 24}px;${phone() ? 'justify-content:center' : ''}">${go(L('Check the contract’s facts', 'مراجعة معلومات العقد'), 'none', { wide: phone() })}${asList('first', { sm: phone() })}</div><p class="t-note mute" style="margin-top:${phone() ? 8 : 12}px;max-width:560px">${L('The dates become a plan once you confirm them. The pace is measured after four weeks of work.', 'تصبح هذه المواعيد خطة بعد تأكيدها. ولا تُقاس الوتيرة قبل مضيّ أربعة أسابيع عمل.')}</p></div></section>
  ${behind(firstPages(), '')}`;
}
/** What can be tried, in three groups: the plan's own days, what it waits for, and money. The words are What if…'s own, and each says what it would be on this project where the records already name it. */
const KINDS = () => [
  [L('The work', 'العمل'), [[L('Run two tasks side by side', 'تنفيذ مهمتين معًا'), L('Such as the build during the design’s review', 'مثل البناء أثناء مراجعة التصميم')], [L('A task takes longer or shorter', 'مهمة تستغرق مدة أطول أو أقصر')], [L('A task starts later or earlier', 'مهمة تبدأ لاحقًا أو مبكرًا')], [L('Move work after go-live', 'نقل عمل إلى ما بعد التشغيل')], [L('Days off', 'أيام عطلة'), L('The summer’s public holidays aren’t in the plan yet', 'عطل الصيف الرسمية غير موجودة في الخطة بعد')], [L('A working day more or less', 'يوم عمل زائد أو ناقص في الأسبوع')]]],
  [L('What it waits for', 'ما ينتظره العمل'), [[L('A dependency arrives on a date', 'اعتمادية تصل في موعد'), L('The hosting approval is needed by 15 March', 'الموافقة على الاستضافة مطلوبة بحلول 15 مارس')], [L('A client duty arrives late', 'التزام على العميل يتأخر')], [L('An assumption proves wrong', 'افتراض يتبيّن خطؤه')]]],
  [L('Money', 'المال'), [[L('An extra cost', 'تكلفة إضافية')]]],
];
const tryPanel = () => panel({ title: L('Try a change', 'تجربة تغيير'), body: KINDS().map(([h, list]) => `<section class="grp"><h3 class="t-note mute">${h}</h3><ul class="rows">${list.map(([w, n]) => `<li><a class="row" href="#"><span class="grow"><span class="nm">${w}</span>${n ? `<span class="t-note mute" style="display:block">${n}</span>` : ''}</span>${caret()}</a></li>`).join('')}</ul></section>`).join(''), foot: `<p class="t-small mute">${L('Nothing in the plan changes until you apply it.', 'لا يتغيّر شيء في الخطة قبل تطبيقه.')}</p>` });
/** The forecast as sums a person can check: the same form as Report's. */
const sums = () => `<div id="sums" class="cols worked">${[
  [L('If the rest goes to plan', 'إذا سار باقي العمل وفق الخطة'), '', L('Unfinished work starts today or when what it follows ends, and takes the time planned for it. That ends on {}.', 'يبدأ العمل غير المنجز اليوم أو بعد انتهاء ما يسبقه، ويستغرق المدة المخططة له، فينتهي في {}.').replace('{}', lateOn(date(GOLIVE.plan)))],
  [L('At the pace so far', 'بالوتيرة الحالية'), sum('142 × 50 ÷ 36.5', '194.5'), L('142 working days of work remain. 36.5 of the 50 planned by today are done. 195 working days from today end on {}.', 'بقي 142 يوم عمل، وأُنجز 36.5 من 50 يومًا كانت مخططة حتى اليوم. أي 195 يوم عمل من اليوم، تنتهي في {}.').replace('{}', lateOn(date(GOLIVE.pace)))],
].map(([h, f, w]) => `<div class="c6"><h3 class="t-body b">${h}</h3>${f}<p class="t-note mute">${w}</p></div>`).join('')}</div>`;

const scene = (id) => SCENARIOS.find((c) => c.id === id);
const chosen = (s) => scene(s.pick).dates;
/** Where the marks stand now, on their way between two sets of dates or at rest, and the two sets the words are taken from. */
const standing = (s) => { const p = s.p ?? 1; const t = s.t ?? 1; const a = scene(t < 1 ? s.last ?? 'asis' : s.pick); const b = scene(s.pick); const quiet = s.pick === 'asis' && t === 1;
  return { miles: MILESTONES, all: SCENARIOS.map((c) => num(c.dates)), from: num(a.dates), to: num(b.dates), t, dates: p < 1 ? blend(a.dates, b.dates, p) : num(b.dates), was: quiet ? null : num(BASE.dates), beside: { ...BESIDE, from: day(a.beside), to: day(b.beside), lands: day(a.beside) + (day(b.beside) - day(a.beside)) * p, was: quiet ? null : day(BASE.beside) } }; };
/** A chosen change, said: its name, go-live's dates with their bases, and what else it does. */
const spoken = (s) => { const [plan, pace] = ends(scene(s.pick)); const met = plan === GOLIVE.due; return `${scene(s.pick).id === 'asis' ? nameOf(scene('asis')) : scene(s.pick).name}. ${L(`Go-live: ${met ? `${date(plan)} in the contract and if the rest goes to plan` : `${date(plan)} if the rest goes to plan`}, ${date(pace)} at the pace so far.`, `التشغيل: ${met ? `${date(plan)} في العقد وإن سار الباقي حسب الخطة` : `${date(plan)} إن سار الباقي حسب الخطة`}، و${date(pace)} بالوتيرة الحالية.`)} ${NOTES[s.pick]?.() ?? ''}`; };
/** On the first day nothing says yet which date holds up which, so the production environment stands on the contract's line with the rest, on the contract's own day. */
const CONTRACT = [...MILESTONES.map((m) => ({ ...m, done: false })), { key: BESIDE.key, name: BESIDE.name, due: '2027-05-15', from: BESIDE.from }].sort((a, b) => a.due.localeCompare(b.due));
const page = {
  title: ['Plan', 'الخطة'],
  state: (o) => ({ pick: SCENARIOS.some((c) => c.id === o.state) ? o.state : 'asis', sums: o.state === 'sums', first: o.state === 'new', want: o.state }),
  frame: (s) => (s.first ? { space: 'plan', count: 1, early: true, drafts: 0, today: FIRST.today } : { space: 'plan', count: 4 }),
  render,
  draw: {
    beside: (w, s) => besideRow(w, standing(s)),
    slip: (w, s) => slip(w, { ...standing(s), start: START, today: TODAY }),
    first: (w) => slip(w, { miles: CONTRACT, dates: null, start: START, today: FIRST.today }),
    ends: (w, s) => { const { dates, from, to, was, t, all } = standing(s); return landings(w, { due: GOLIVE.due, dates: dates.at(-1), from: from.at(-1), to: to.at(-1), was: was?.at(-1), t, all: all.map((D) => D.at(-1)) }); },
  },
  lists: {
    slip: (s) => ({
      title: L('Every contract date', 'مواعيد العقد كلها'), note: s.pick === 'asis' ? L('Where each one lands at the pace so far.', 'موعد وصول كل منها بالوتيرة الحالية.') : L('Where each one lands at the pace so far, with the change chosen.', 'موعد وصول كل منها بالوتيرة الحالية، مع التغيير المختار.'),
      groups: [['', MILESTONES.filter((m) => !m.done).map((m, i) => { const [a, b] = num(chosen(s))[i]; return { name: typed(m.name), plain: m.name, note: `${L(`Due ${dueOf(m)}`, `الموعد ${dueOf(m)}`)}<br>${L(`${shortDate(iso(a))} if the rest goes to plan`, `${shortDate(iso(a))} إن سار الباقي حسب الخطة`)}`, end: `${shortDate(iso(b))}<span class="latew">${lateOf(m, b)}</span>` }; })], [L('Has room before go-live', 'يسبق التشغيل بمدة كافية'), [(() => { const d = scene(s.pick).beside; return { name: typed(BESIDE.name), plain: BESIDE.name, note: `${L(`Due ${date(BESIDE.due, true)} in the Schedule, 15 May in the contract`, `الموعد ${date(BESIDE.due, true)} في الجدول الزمني، و15 مايو في العقد`)}<br>${L(`${before(between(d, ends(scene(s.pick))[0]))}, if the rest goes to plan`, `${before(between(d, ends(scene(s.pick))[0]))} إن سار الباقي حسب الخطة`)}<br>${L('No date at the pace so far is worked out for it', 'لا يُحسب له موعد بالوتيرة الحالية')}`, end: `${shortDate(d)}<span class="latew">${lateWords(between(BESIDE.due, d))}</span><span>${L('if the rest goes to plan', 'إن سار الباقي حسب الخطة')}</span>` }; })()]], [L('Met', 'تحقّقت'), MILESTONES.filter((m) => m.done).map((m) => ({ name: typed(m.name), plain: m.name, state: 'done', end: shortDate(m.due) }))]],
    }),
    first: () => ({ title: L('Every contract date', 'مواعيد العقد كلها'), note: L('As the contract gives them. None is confirmed yet.', 'كما وردت في العقد، ولم يُؤكَّد أي منها بعد.'), groups: [['', CONTRACT.map((m) => ({ name: typed(m.name), plain: m.name, end: dueOf(m) }))]] }),
  },
  opens: (s) => (s.want === 'list' ? () => listPanel(page.lists.slip(s)) : s.want === 'try' ? tryPanel : null),
  on: {
    pick: (id, a) => { if (id === a.state.pick) return; a.state.last = a.state.pick; a.state.pick = id; a.state.p = 0; a.state.t = 0; a.render(); a.tell(spoken(a.state)); const run = a.state.run = (a.state.run ?? 0) + 1; a.move(480, (p, t) => { if (run !== a.state.run) return; a.state.p = p; a.state.t = t; a.drawAll(['slip', 'ends', 'beside']); }); },
    sums: (_, a) => { a.state.sums = !a.state.sums; a.render(); }, try: (_, a, b) => a.open(tryPanel, b), none: () => {},
  },
};
export default page;
