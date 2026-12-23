/**
 * The frame for a page seen by somebody other than the project manager, by the project manager across her projects, or below Run.
 * The shared `shell.mjs` holds one person, one project and no page under Run; this one takes them as data and draws the same bars with the same classes.
 * A page says `frame(state)`: { who, space, sub, scope, project, count, band, back, drafts }.
 */
import './clauses.mjs';
import { env, L, typed, shortDate, count as counted, narrow } from '../lib/env.mjs';
import { icon, deputyStone, attrs } from '../lib/html.mjs';
import { icons } from '../lib/icons.mjs';
import { face, stone } from '../draw/marks.mjs';
import { goLine, DRAFTS } from '../shell.mjs';
import { WHO, PROJECTS } from './data.mjs';
import { miniLine } from './draw/finish.mjs';

/** The icons the shared set doesn't hold, from the same family (Phosphor, regular and fill). */
icons.Stack ??= 'M230.91 172a8 8 0 0 1-2.91 10.91l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 36 169.09l92 53.65 92-53.65a8 8 0 0 1 10.91 2.91M220 121.09l-92 53.65-92-53.65a8 8 0 0 0-8 13.82l96 56a8 8 0 0 0 8.06 0l96-56a8 8 0 1 0-8.06-13.82M24 80a8 8 0 0 1 4-6.91l96-56a8 8 0 0 1 8.06 0l96 56a8 8 0 0 1 0 13.82l-96 56a8 8 0 0 1-8.06 0l-96-56A8 8 0 0 1 24 80m23.88 0L128 126.74 208.12 80 128 33.26Z';
icons.FolderSimple ??= 'M216,72H130.67L102.93,51.2a16.12,16.12,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V200a16,16,0,0,0,16,16H216.89A15.13,15.13,0,0,0,232,200.89V88A16,16,0,0,0,216,72Zm0,128H40V64H93.33L123.2,86.4A8,8,0,0,0,128,88h88Z';
icons.FolderSimpleFill ??= 'M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z';

const NAMES = {
  contract: ['Contract', 'العقد'], scope: ['Scope and quality', 'النطاق والجودة'], plans: ['Charter and plans', 'الميثاق والخطط'], documents: ['Documents', 'المستندات'], schedule: ['Schedule', 'الجدول الزمني'], budget: ['Budget', 'الميزانية'], stakeholders: ['Stakeholders', 'أصحاب المصلحة'], team: ['Team and roles', 'الفريق والأدوار'],
  risks: ['Risks and issues', 'المخاطر والمشكلات'], rehearsal: ['Rehearsal room', 'غرفة التمرين'], decisions: ['Decisions and lessons', 'القرارات والدروس'], whatif: ['What if…', 'ماذا لو…'],
  tasks: ['Tasks', 'المهام'], commitments: ['Commitments', 'الالتزامات'], choices: ['Decisions', 'القرارات'], unheard: ['Not heard yet', 'لا خبر بعد'],
  stages: ['Stages', 'المراحل'], reports: ['Reports', 'التقارير المُعدّة'], health: ['Project health', 'صحة المشروع'], sees: ['What the sponsor sees', 'ما يراه الراعي'],
};
/** The four spaces, and the pages of each, as each role may open them (`navOrder.ts`). `gap` starts one of Plan's three groups. */
const GAP = ['schedule', 'risks'];
const MANAGER = { plan: ['contract', 'scope', 'plans', 'documents', 'schedule', 'budget', 'stakeholders', 'team', 'risks', 'rehearsal', 'decisions', 'whatif'], run: ['tasks', 'commitments', 'choices', 'unheard'], report: ['stages', 'reports', 'health', 'sees'] };
const TEAM = { plan: ['scope', 'plans', 'documents', 'schedule', 'stakeholders', 'team', 'risks', 'decisions'], run: ['tasks', 'commitments', 'choices'], report: ['stages', 'reports'] };
const ROLE = { layla: MANAGER, hana: MANAGER, yousef: TEAM, omar: { ...TEAM, run: ['commitments', 'choices'] }, salma: { plan: ['documents', 'team'], run: ['commitments'], report: ['stages', 'reports'] } };
const HOME = { layla: '../today.html', hana: null, yousef: 'mine.html', omar: 'sponsor.html', salma: 'client.html', noura: 'portfolio.html' };
const LIVE = { plan: '../plan.html', risks: '../risks.html', rehearsal: '../rehearsal.html', report: '../report.html', run: 'run.html', contract: 'contract.html', scope: 'scope.html', budget: 'budget.html', stakeholders: 'stakeholders.html', team: 'team.html', unheard: 'unheard.html', stages: 'stages.html', health: 'health.html', all: 'all.html', portfolio: 'portfolio.html', project: 'project.html' };
/** A page of this set opens on a press; the rest of the app is not built here. Only the project manager's own pages are, so nobody else is sent to them. */
const href = (k, who = 'layla') => { const to = k === 'today' ? HOME[who] : who === 'layla' || ['all', 'portfolio', 'project'].includes(k) ? LIVE[k] : null; return to ? `${to}${location.hash.replace(/,?state=[^,]*/, '')}` : '#'; };
const SPACES = [['today', 'SunHorizon', 'Today', 'اليوم'], ['plan', 'MapTrifold', 'Plan', 'الخطة'], ['run', 'Kanban', 'Run', 'التنفيذ'], ['report', 'PresentationChart', 'Report', 'التقارير']];
const ORG = [['projects', 'FolderSimple', 'Projects', 'المشاريع'], ['organisation', 'Buildings', 'Organisation', 'المؤسسة']];

const todaySaid = (n) => L(`Today, ${counted(n, ['thing needs', 'things need'], [])} you`, `اليوم، ${counted(n, [], ['أمر واحد بحاجة إليك', 'أمران بحاجة إليك', 'أمور بحاجة إليك', 'أمرًا بحاجة إليك'])}`);
const counting = (said, word, n) => `<span class="sr">${said}</span><span aria-hidden="true">${word}</span><span class="n num" data-count aria-hidden="true">${n}</span>`;
const word = (k, en, ar, count) => (k === 'today' && count ? counting(todaySaid(count), L(en, ar), count) : `<span>${L(en, ar)}</span>`);
const FOLD = () => L('Collapse sidebar', 'طيّ الشريط الجانبي');

/** What stands at the top of the bars: a project with its own line on go-live, or the projects this person sees together. */
const scopes = {
  all: () => ({ name: L('All my projects', 'كل مشاريعي'), sign: 'Stack', line: '', say: [`<span>${counted(2, ['project', 'projects'], ['مشروع واحد', 'مشروعان', 'مشاريع', 'مشروعًا'])}</span>`] }),
  org: () => ({ name: typed('Sarab Systems'), sign: 'Buildings', line: '', say: [`<span>${counted(3, ['project', 'projects'], ['مشروع واحد', 'مشروعان', 'مشاريع', 'مشروعًا'])}</span>`] }),
};
/** The client and the vendor see the contract's date and no forecast; everyone else sees both, each with its words. A page read beside the client (`beside`) says what a client would see. */
const guestly = (p) => p.who === 'salma' || !!p.beside;
const projectTop = (id, guest) => {
  const p = PROJECTS[id]; const due = L(`${shortDate(p.contract)} in the contract`, `${shortDate(p.contract)} في العقد`);
  if (p.done) return { name: typed(p.name), short: p.code, line: miniLine(196, p), say: [`<span>${due}</span>`, `<span class="m5" style="color:var(--ink)">${L(`Live since ${shortDate(p.done)}`, `التشغيل منذ ${shortDate(p.done)}`)}</span>`] };
  return { name: typed(p.name), short: 'QP', line: goLine(196, { early: guest }), say: [`<span>${due}</span>`, guest ? '' : `<span class="latew m5">${L(`${shortDate(p.likely)} at the pace so far`, `${shortDate(p.likely)} بالوتيرة الحالية`)}</span>`] };
};
/** Across several projects, Plan, Run and Report still belong to one of them: the one that was open last. Its name stands over the three, so nobody opens another client's plan by mistake. */
const OPEN = 'qpp';
const whose = (p) => p.scope === 'all';
const topOf = (p) => (p.scope ? scopes[p.scope]() : projectTop(p.project ?? 'qpp', guestly(p)));
const nav = (p) => (p.scope === 'org' ? ORG : SPACES);
/** On a scope of several projects they stand under its home, worst first, each with the stone of its status. */
const mine = (p) => (p.scope === 'org' ? ['qpp', 'wgr', 'qlr'] : ['qpp', 'wgr']);

const link = (to, on, cls, html) => `<a href="${to}" class="${[cls, on && 'on'].filter(Boolean).join(' ')}"${attrs({ 'aria-current': on ? 'page' : null })}>${html}</a>`;
function side(p) {
  const t = topOf(p); const pages = ROLE[p.who] ?? {}; const you = WHO[p.who];
  const rows = nav(p).map(([k, ic, en, ar]) => {
    const here = k === p.space; const on = here && !p.sub; const several = p.scope && here && mine(p).map((id) => link(p.scope === 'org' ? (id === 'qpp' ? href('project') : '#') : id === 'qpp' ? href('today') : '#', p.sub === id, 'sub', `<span style="flex:1">${typed(PROJECTS[id].name)}</span>`)).join('');
    const subs = p.scope ? several || '' : here ? (pages[k] ?? []).map((id, i, all) => link(href(id, p.who), id === p.sub, `sub${GAP.includes(id) && i && all.length > 8 ? ' gap' : ''}`, L(...NAMES[id]))).join('') : '';
    const over = whose(p) && k === 'plan' ? `<span class="whose t-small mute" id="whose"><span class="sr">${L('The open project: ', 'المشروع المفتوح: ')}</span>${typed(PROJECTS[OPEN].name)}</span>` : '';
    return over + link(k === 'projects' ? href('portfolio') : k === 'today' && p.scope === 'all' ? href('all') : href(k, p.who), on, '', `${icon(here ? `${ic}Fill` : ic)}${word(k, en, ar, p.count)}`) + subs;
  }).join('');
  return `<aside class="side" aria-label="${L('Main navigation', 'التنقل الرئيسي')}">
    <button class="proj" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><span class="p"${t.line ? '' : ' style="margin-bottom:0"'}>${t.name}${icon('CaretUpDownBold', { size: 14 })}</span>${t.line}<span class="g"${t.line ? '' : ' style="margin-top:2px"'}>${t.say.join('')}</span></button>
    <div class="tools"><button class="find">${icon('MagnifyingGlass')}<span>${L('Search', 'بحث')}</span><kbd dir="ltr">Ctrl K</kbd></button><button class="sq fold" data-fold aria-label="${FOLD()}" title="${FOLD()} · Ctrl \\" aria-keyshortcuts="Control+\\">${icon('SidebarSimple', { flip: true })}</button></div>
    <nav class="nav">${rows}${p.who === 'salma' ? '' : `<a href="#" class="gap" style="margin-top:12px">${icon('BookOpenText')}<span>${L('Knowledge', 'المعرفة')}</span></a>`}</nav>
    <div class="foot">${p.who === 'noura' ? '' : `<button class="dep" data-deputy>${deputyStone(18)}<span>${L('Deputy', 'النائب')}${p.drafts ? '<i class="waits"></i>' : ''}</span><kbd dir="ltr" aria-hidden="true">Ctrl J</kbd></button>`}
    <button class="acct" data-menu="account" aria-haspopup="menu" aria-expanded="false">${face(you[0], 'you', 'small')}${typed(you[1])}${icon('CaretUpDownBold', { size: 14 })}</button></div></aside>`;
}
const tab = ([k, ic, en, ar], p) => `<a href="${k === 'projects' ? href('portfolio') : k === 'today' && p.scope === 'all' ? href('all') : href(k, p.who)}" class="${k === p.space ? 'on' : ''}"${attrs({ 'aria-current': k === p.space ? 'page' : null })}>${icon(k === p.space ? `${ic}Fill` : ic, { size: 24 })}${word(k, en, ar, p.count)}${whose(p) && k !== 'today' ? `<span class="sr">${L(', ', '، ')}${typed(PROJECTS[OPEN].name)}</span>` : ''}</a>`;
function rail(p) {
  const t = topOf(p); const you = WHO[p.who]; const big = env.size === 'desktop'; const plain = t.name.replace(/<[^>]+>/g, '');
  return `<aside class="rail" aria-label="${L('Main navigation', 'التنقل الرئيسي')}"><button class="sq" data-menu="projects" aria-haspopup="menu" aria-expanded="false" aria-label="${t.sign ? '' : `${t.short.slice(0, 2)}, `}${plain}"><span class="face f-us" style="--s:40px;border-radius:12px" aria-hidden="true">${t.sign ? icon(t.sign, { size: 22 }) : t.short.slice(0, 2)}</span></button>${big ? `<button class="sq" data-fold aria-label="${L('Expand sidebar', 'توسيع الشريط الجانبي')}">${icon('SidebarSimple', { size: 22, flip: true })}</button>` : ''}<button class="sq" aria-label="${L('Search', 'بحث')}">${icon('MagnifyingGlass', { size: 22 })}</button>
    ${nav(p).map((x) => (whose(p) && x[0] === 'plan' ? `<span class="whose rl t-small mute"><span class="sr">${L('The open project: ', 'المشروع المفتوح: ')}</span>${typed(PROJECTS[OPEN].name)}</span>` : '') + tab(x, p)).join('')}${p.who === 'salma' ? '' : `<a href="#">${icon('BookOpenText', { size: 24 })}<span>${L('Knowledge', 'المعرفة')}</span></a>`}
    <div class="foot">${p.who === 'noura' ? '' : `<button class="depb" data-deputy aria-label="${L('Deputy', 'النائب')}">${deputyStone(24)}${p.drafts ? '<i class="waits" aria-hidden="true"></i>' : ''}</button>`}<button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="${you[0]}, ${you[1]}">${face(you[0], 'you', 'small')}</button></div></aside>`;
}
/** One short line on go-live, as the shared page bar has it. */
const lineOf = (p) => {
  if (whose(p)) return L(`2 projects · <span class="nb" style="color:var(--ink)">${typed(PROJECTS[OPEN].name)}</span> is open`, `مشروعان، والمفتوح <span class="nb" style="color:var(--ink)">${typed(PROJECTS[OPEN].name)}</span>`);
  if (p.scope) return scopes[p.scope]().say.join('').replace(/<\/?span>/g, ''); const x = PROJECTS[p.project ?? 'qpp'];
  return x.done ? L(`Live since ${shortDate(x.done)}`, `التشغيل منذ ${shortDate(x.done)}`) : guestly(p) ? L(`Go-live ${shortDate(x.contract)} in the contract`, `التشغيل ${shortDate(x.contract)} في العقد`) : L(`Go-live <span class="latew">${shortDate(x.likely)} at the pace so far</span>`, `التشغيل <span class="latew">${shortDate(x.likely)} بالوتيرة الحالية</span>`);
};
function phoneBars(p) {
  const t = topOf(p); const you = WHO[p.who]; const live = lineOf(p); const large = env.scale >= 1.6 || narrow(); const back = p.back;
  const top = `<header class="top"${p.band ? ' style="--bar-bg:var(--quiet)"' : ''}>${back ? `<a href="${href(back[0], p.who)}" class="sq" style="margin-inline-start:-14px" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon('CaretLeftBold', { flip: true })}</a>` : ''}<button class="p" data-menu="projects" aria-haspopup="menu" aria-expanded="false"><b>${t.name}${icon('CaretDownBold', { size: 12 })}</b>${large ? '' : `<small>${live}</small>`}</button><button class="sq" aria-label="${L('Search', 'بحث')}">${icon('MagnifyingGlass', { size: 22 })}</button><button class="sq" data-menu="account" aria-haspopup="menu" aria-expanded="false" aria-label="${you[0]}, ${you[1]}">${face(you[0], 'you', 'small')}</button></header>${large ? `<p class="live t-small mute"${p.band ? ' style="background:var(--quiet)"' : ''}>${live}</p>` : ''}`;
  const dock = `<div class="dock"><nav class="tabs" aria-label="${L('Main navigation', 'التنقل الرئيسي')}">${nav(p).map((x) => tab(x, p)).join('')}</nav>${p.who === 'noura' ? '' : `<button class="depb" data-deputy aria-label="${L('Deputy', 'النائب')}">${deputyStone(28)}${p.drafts ? '<i class="waits" aria-hidden="true"></i>' : ''}</button>`}</div>`;
  return [top, dock];
}
/** The menus: whoever holds two projects or more is offered them together first. */
const HOLDS = { layla: ['qpp', 'wgr'], yousef: ['qpp', 'wgr', 'qlr'], omar: ['qpp', 'wgr', 'qlr'], salma: ['qpp', 'qlr'], hana: ['qpp', 'wgr', 'qlr'], noura: ['qpp', 'wgr', 'qlr'] };
const menus = (p) => `<div class="menu" id="projects" role="menu" hidden>
  <a href="${p.who === 'noura' ? href('portfolio') : p.who === 'layla' ? href('all') : '#'}" role="menuitem">${p.who === 'noura' ? L('All projects', 'كل المشاريع') : L('All my projects', 'كل مشاريعي')}${p.scope ? icon('CheckBold', { size: 14, cls: 'end' }) : ''}</a>${HOLDS[p.who].map((id) => `<a href="${id === 'qpp' ? href('today', p.who) : '#'}" role="menuitem">${typed(PROJECTS[id].name)}${!p.scope && (p.project ?? 'qpp') === id ? icon('CheckBold', { size: 14, cls: 'end' }) : ''}</a>`).join('')}${['salma', 'yousef', 'omar'].includes(p.who) ? '' : `<a href="#" role="menuitem" class="mute">${icon('PlusBold', { size: 14 })}${L('New project', 'مشروع جديد')}</a>`}${p.who === 'salma' ? '' : `<hr>${p.who === 'layla' ? `<a href="#" role="menuitem">${icon('GearSix')}${L('Project settings', 'إعدادات المشروع')}</a>` : ''}<a href="#" role="menuitem">${icon('Buildings')}${typed('Sarab Systems')}</a>`}</div>
  <div class="menu" id="account" role="menu" hidden><button role="menuitem" data-look>${icon('Moon')}${L('Dark appearance', 'المظهر الداكن')}</button><button role="menuitem" data-lang>${icon('Translate')}<span lang="${L('ar', 'en')}">${L('العربية', 'English')}</span></button><a href="#" role="menuitem">${icon('GearSix')}${L('Settings', 'الإعدادات')}</a><hr><a href="#" role="menuitem">${icon('SignOut', { flip: true })}${L('Sign out', 'تسجيل الخروج')}</a></div>`;

export function shell(p, body) {
  const [bars, dock] = env.size === 'phone' ? phoneBars(p) : [env.size === 'tablet' || env.rail ? rail(p) : side(p), ''];
  return `<a class="sr skip" href="#main">${L('Skip to content', 'الانتقال إلى المحتوى')}</a><div class="app">${bars}<main class="page" id="main" tabindex="-1" style="outline:0">${body}</main>${dock}${menus(p)}</div>`;
}
/**
 * Answers of equal weight stay equal at every size: when one part needs a second line, all of them stand under each other, whole, each with its own line. Measured after each
 * drawing (in the app, on layout), so it holds for every width, language and text size. Two by two becomes one by one in the same way.
 */
const whole = () => { for (const el of document.querySelectorAll('#main .answers')) { el.classList.remove('whole'); const parts = [...el.querySelectorAll(':scope>button>span,:scope>button>small')]; if (parts.some((x) => x.getBoundingClientRect().height > parseFloat(getComputedStyle(x.parentElement).lineHeight) * (x.matches('small') ? 1.4 : 1.5)) || el.scrollWidth > el.clientWidth + 1) el.classList.add('whole'); } };
/** Wraps a page so that `kit/app.mjs` runs it as it stands: the page brings its own bars. Only the project manager on her own project has drafts waiting with Deputy. */
export const rolePage = (page) => {
  const framed = (s) => { const p = page.frame(s); return { drafts: p.who === 'layla' ? DRAFTS : 0, ...p }; };
  return { ...page, bare: true, frame: framed, render: (s) => shell(framed(s), page.render(s)), after: (s, api) => { const p = framed(s); const t = topOf(p).name.replace(/<[^>]+>/g, ''); document.title = `${L(...page.title)} · ${t} · Almodeer`; whole(); page.after?.(s, api); } };
};
export { href, NAMES };
