/** The frame round every page: sidebar on a desktop, or folded to the rail; the rail on a tablet; page bar and tab bar on a phone; and Deputy. */
import { env, L, typed, shortDate, day, count as counted, narrow } from './lib/env.mjs';
import { icon, deputyStone, attrs } from './lib/html.mjs';
import { face, bar, milestone } from './draw/marks.mjs';
import { path, scale } from './draw/frame.mjs';
import { GOLIVE, NAME, START, TODAY } from './lib/project.mjs';
import { panel } from './parts/panel.mjs';

const SPACES = [['today', 'SunHorizon', 'Today', 'اليوم'], ['plan', 'MapTrifold', 'Plan', 'الخطة'], ['run', 'Kanban', 'Run', 'التنفيذ'], ['report', 'PresentationChart', 'Report', 'التقارير']];
const PAGES = {
  /* In Plan's own three groups and their order: what we promised, how we get there, what could change it. */
  plan: [['contract', 'Contract', 'العقد'], ['scope', 'Scope and quality', 'النطاق والجودة'], ['plans', 'Charter and plans', 'الميثاق والخطط'], ['documents', 'Documents', 'المستندات'], ['schedule', 'Schedule', 'الجدول الزمني', 1], ['budget', 'Budget', 'الميزانية'], ['stakeholders', 'Stakeholders', 'أصحاب المصلحة'], ['team', 'Team and roles', 'الفريق والأدوار'], ['risks', 'Risks and issues', 'المخاطر والمشكلات', 1], ['rehearsal', 'Rehearsal room', 'غرفة التمرين'], ['decisions', 'Decisions and lessons', 'القرارات والدروس'], ['whatif', 'What if…', 'ماذا لو…']],
  report: [['stages', 'Stages', 'المراحل'], ['reports', 'Reports', 'التقارير المُعدّة'], ['health', 'Project health', 'صحة المشروع'], ['sponsor', 'What the sponsor sees', 'ما يراه الراعي']],
};
const LIVE = { today: 'today.html', plan: 'plan.html', rehearsal: 'rehearsal.html', risks: 'risks.html', report: 'report.html' };
const href = (k) => (LIVE[k] ? `${LIVE[k]}${location.hash}` : '#');

/** Go-live's small line: what has passed is solid, the contract is a diamond, the forecast is dashed: red past the contract, ink up to it on a project that is on time (`met`). It opens Plan. */
export function goLine(w, { early = false, met = false, today = TODAY } = {}) {
  const X = scale(day(START), day('2027-12-08'), 1, w - 1); const c = X.at(day(GOLIVE.due));
  return `<svg width="${w}" height="16" viewBox="0 0 ${w} 16" class="${env.rtl ? 'turned' : ''}" aria-hidden="true">${path(`M${(X.at(day(today)) + (met ? 5 : 0)).toFixed(1)} 8H${(c - (met ? 8 : 6)).toFixed(1)}`, met ? { line: 'var(--ink)', w: 2, dash: '5 4' } : { line: 'var(--planned)', w: 1.5 })}${early || met ? '' : path(`M${(c + 8).toFixed(1)} 8H${w - 2}`, { line: 'var(--late)', w: 2.5, dash: '5 4' })}${bar(1, X.at(day(today)), 8, { h: 4 })}<g style="--paper-here:transparent">${milestone('open', c, 8, 5)}</g></svg>`;
}
/** The two dates, always with their words. A project a day old has only the contract's. */
const twoDates = (early) => `<span>${L(`${shortDate(GOLIVE.due)} in the contract`, `${shortDate(GOLIVE.due)} في العقد`)}</span>${early ? `<span>${L('Too early to forecast', 'من المبكر توقّع الموعد')}</span>` : `<span class="latew m5">${L(`${shortDate(GOLIVE.pace)} at the pace so far`, `${shortDate(GOLIVE.pace)} بالوتيرة الحالية`)}</span>`}`;

/** Today with its count, said as a sentence. Deputy has a dot when something waits and says how many aloud and in its panel: two numbers side by side would read as one count said twice. */
const todaySaid = (n) => (n ? L(`Today, ${counted(n, ['thing needs', 'things need'], [])} you`, `اليوم، ${counted(n, [], ['أمر واحد بحاجة إليك', 'أمران بحاجة إليك', 'أمور بحاجة إليك', 'أمرًا بحاجة إليك'])}`) : null);
/** What the eye reads as a word and a number is said as a sentence. */
const counting = (said, word, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
const deputySaid = (n) => (n ? L(`Deputy, ${counted(n, ['thing', 'things'], [])} waiting for you`, `النائب، ${counted(n, [], ['أمر واحد ينتظرك', 'أمران ينتظرانك', 'أمور تنتظرك', 'أمرًا ينتظرك'])}`) : L('Deputy', 'النائب'));
const FOLD = () => L('Collapse sidebar', 'طيّ الشريط الجانبي');

function side({ space, sub, count, early, met, golive, today, drafts }) {
  const nav = SPACES.map(([k, ic, en, ar]) => {
    const here = k === space; const on = here && !sub;
    const subs = here && PAGES[k] ? PAGES[k].map(([id, e, a, gap]) => `<a href="${href(id)}" class="sub${gap ? ' gap' : ''}${id === sub ? ' on' : ''}"${attrs({ 'aria-current': id === sub ? 'page' : null })}>${L(e, a)}</a>`).join('') : '';
    return `<a href="${href(k)}" class="${on ? 'on' : ''}"${attrs({ 'aria-current': on ? 'page' : null })}>${icon(here ? `${ic}Fill` : ic)}${k === 'today' && count ? counting(todaySaid(count), L(en, ar), count) : `<span>${L(en, ar)}</span>`}</a>${subs}`;
  }).join('');
  return `<aside class="side" aria-label="${L('Main navigation', 'التنقل الرئيسي')}">
    <button class="proj" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><span class="p">${typed(NAME)}${icon('CaretUpDownBold', { size: 14 })}</span>${goLine(196, { early, met, today })}<span class="g">${golive ?? twoDates(early)}</span></button>
    <div class="tools"><button class="find">${icon('MagnifyingGlass')}<span>${L('Search', 'بحث')}</span><kbd dir="ltr">Ctrl K</kbd></button><button class="sq fold" data-fold aria-label="${FOLD()}" title="${FOLD()} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon('SidebarSimple', { flip: true })}</button></div>
    <nav class="nav">${nav}<a href="#" class="gap" style="margin-top:12px">${icon('BookOpenText')}<span>${L('Knowledge', 'المعرفة')}</span></a></nav>
    <div class="foot"><button class="dep" data-deputy>${deputyStone(18)}<span class="sr">${deputySaid(drafts)}</span><span aria-hidden="true">${L('Deputy', 'النائب')}${drafts ? '<i class="waits"></i>' : ''}</span><kbd dir="ltr" aria-hidden="true">Ctrl J</kbd></button>
    <button class="acct" data-menu="account" aria-haspopup="menu" aria-expanded="false">${face('LH', 'you', 'small')}${typed('Layla Haddad')}${icon('CaretUpDownBold', { size: 14 })}</button></div></aside>`;
}
/** Menus stand at the root and open beside the button that asked for them. */
export const menus = () => `<div class="menu" id="projects" role="menu" hidden>
  <a href="#" role="menuitem">${typed(NAME)}${icon('CheckBold', { size: 14, cls: 'end' })}</a><a href="#" role="menuitem">${typed('Wadi Ghaim refill app')}</a><a href="#" role="menuitem" class="mute">${icon('PlusBold', { size: 14 })}${L('New project', 'مشروع جديد')}</a><hr>
  <a href="#" role="menuitem">${icon('GearSix')}${L('Project settings', 'إعدادات المشروع')}</a><a href="#" role="menuitem">${icon('Buildings')}${typed('Sarab Systems')}</a></div>
  <div class="menu" id="account" role="menu" hidden><button role="menuitem" data-look>${icon('Moon')}${L('Dark appearance', 'المظهر الداكن')}</button><button role="menuitem" data-lang>${icon('Translate')}<span lang="${L('ar', 'en')}">${L('العربية', 'English')}</span></button><a href="#" role="menuitem">${icon('GearSix')}${L('Settings', 'الإعدادات')}</a><hr><a href="#" role="menuitem">${icon('SignOut', { flip: true })}${L('Sign out', 'تسجيل الخروج')}</a></div>`;

const tab = ([k, ic, en, ar], space, count) => `<a href="${href(k)}" class="${k === space ? 'on' : ''}"${attrs({ 'aria-current': k === space ? 'page' : null })}>${icon(k === space ? `${ic}Fill` : ic, { size: 24 })}${k === 'today' && count ? counting(todaySaid(count), L(en, ar), count) : `<span>${L(en, ar)}</span>`}</a>`;
function rail({ space, count, drafts }) {
  const big = env.size === 'desktop';
  return `<aside class="rail" aria-label="${L('Main navigation', 'التنقل الرئيسي')}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="QP, ${NAME}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">QP</span></button>${big ? `<button class="sq" data-fold aria-label="${L('Expand sidebar', 'توسيع الشريط الجانبي')}" title="${L('Expand sidebar', 'توسيع الشريط الجانبي')} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon('SidebarSimple', { size: 22, flip: true })}</button>` : ''}<button class="sq" aria-label="${L('Search', 'بحث')}">${icon('MagnifyingGlass', { size: 22 })}</button>
    ${SPACES.map((x) => tab(x, space, count)).join('')}<a href="#">${icon('BookOpenText', { size: 24 })}<span>${L('Knowledge', 'المعرفة')}</span></a>
    <div class="foot"><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(24)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ''}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face('LH', 'you', 'small')}</button></div></aside>`;
}
function phoneBars({ space, count, early, golive, band, back, drafts }) {
  const live = golive ?? (early ? L(`Go-live ${shortDate(GOLIVE.due)} in the contract`, `التشغيل ${shortDate(GOLIVE.due)} في العقد`) : L(`Go-live <span class="latew">${shortDate(GOLIVE.pace)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(GOLIVE.pace)} بالوتيرة الحالية</span>`)); const large = env.scale >= 1.6 || narrow();
  /* A page read beside someone else leaves the line out (`golive` is empty). With very large text, or on a very narrow phone, the bar that stays keeps to the project's name; its second line goes with the page. */
  return `<header class="top"${band ? ' style="--bar-bg:var(--quiet)"' : ''}>${back ? `<${back[2] ? `button data-do="${back[2]}" data-key="${back[2]}"` : `a href="${href(back[0])}"`} class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon('CaretLeftBold', { flip: true })}</${back[2] ? 'button' : 'a'}>` : ''}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${typed(NAME)}${icon('CaretDownBold', { size: 12 })}</b>${large || !live ? '' : `<small>${live}</small>`}</button><button class="sq" aria-label="${L('Search', 'بحث')}">${icon('MagnifyingGlass', { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="LH, Layla Haddad">${face('LH', 'you', 'small')}</button></header>${large && live ? `<p class="live t-small mute"${band ? ' style="background:var(--quiet)"' : ''}>${live}</p>` : ''}
  <div class="dock"><nav class="tabs" aria-label="${L('Main navigation', 'التنقل الرئيسي')}">${SPACES.map((x) => tab(x, space, count)).join('')}</nav><button class="depb" data-deputy aria-label="${deputySaid(drafts)}">${deputyStone(28)}${drafts ? '<i class="waits" aria-hidden="true"></i>' : ''}</button></div>`;
}
/** Deputy's panel grows from its button. It drafts and finds; a person decides. What waits comes first, a draft made on this page before the rest. */
const WAITING = () => [[L('Second opinion on the charter', 'الرأي الثاني في الميثاق'), L('3 points to answer', '3 ملاحظات بانتظار الرد')], [L('Issues', 'المشكلات'), L('1 draft to confirm', 'مسودة واحدة للتأكيد')], [L('Dependencies', 'الاعتماديات'), L('1 draft to confirm', 'مسودة واحدة للتأكيد')], [L('Lessons', 'الدروس'), L('1 draft to confirm', 'مسودة واحدة للتأكيد')]];
export const DRAFTS = WAITING().length;
export const deputyPanel = (mine, clear) => panel({
  title: L('Deputy', 'النائب'), mark: deputyStone(22),
  body: `${clear ? '' : `<h3 class="t-note mute">${L('Waiting for you', 'ما ينتظرك')} <span class="num">${WAITING().length + (mine ? 1 : 0)}</span></h3><ul class="rows">${mine ? `<li><button class="row" data-do="${mine[2]}"><span class="grow"><span class="nm">${mine[0]}</span><span class="t-note mute">${mine[1]}</span></span>${icon('CaretRightBold', { size: 14, flip: true, cls: 'car' })}</button></li>` : ''}${WAITING().map(([a, b]) => `<li><a class="row" href="#"><span class="grow"><span class="nm">${a}</span><span class="t-note mute">${b}</span></span>${icon('CaretRightBold', { size: 14, flip: true, cls: 'car' })}</a></li>`).join('')}</ul>`}
  <h3 class="t-note mute" style="margin-top:${clear ? 0 : 20}px">${L('Ask about this page', 'أسئلة عن هذه الصفحة')}</h3><ul class="rows">${[['What does Clause 7.1 give the client?', 'ماذا يمنح البند 7.1 للعميل؟'], ['What waits on the design?', 'ما الذي ينتظر التصميم؟']].map(([e, a]) => `<li><button class="row"><span class="grow m5">${L(e, a)}</span></button></li>`).join('')}</ul>`,
  foot: `<label class="field"><span class="sr">${L('Ask Deputy', 'سؤال النائب')}</span><input data-ask placeholder="${L('Ask about the project', 'سؤال عن المشروع')}"><button class="sq" style="width:32px;height:32px;margin-inline-end:-6px" aria-label="${L('Ask', 'سؤال')}">${icon('ArrowUpBold', { size: 18 })}</button></label><p class="t-small mute">${L('Nothing is sent or changed until you approve it.', 'لا يُرسل شيء ولا يتغيّر قبل موافقتك.')}</p>`,
});

export function shell(page, body) {
  const p = { ...page, drafts: page.drafts ?? DRAFTS }; const nav = env.size === 'phone' ? phoneBars(p) : env.size === 'tablet' || env.rail ? rail(p) : side(p);
  const [bars, dock] = env.size === 'phone' ? nav.split('<div class="dock">') : [nav, ''];
  return `<a class="sr skip" href="#main">${L('Skip to content', 'الانتقال إلى المحتوى')}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock ? `<div class="dock">${dock}` : ''}${menus()}</div>`;
}
