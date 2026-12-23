/** All my projects: everything that needs the person, in one list by date, whichever project it stands on; then how the projects stand. A brief. */
import { env, L, typed, line, date, shortDate, weekday, phone } from '../../../kit/lib/env.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { PROJECTS, WHO, LATE, find } from '../../../kit/roles/data.mjs';
import { say } from '../../../kit/roles/forms.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, sec, two, dated, across, about } from '../../../kit/roles/parts.mjs';
import { go, act, done, answers, head, locked, src } from '../../../kit/parts/controls.mjs';
import { stones } from '../../../kit/draw/marks.mjs';
import { skeleton } from '../../../kit/parts/states.mjs';
import { finishes } from '../../../kit/roles/draw/finish.mjs';
import { pair } from '../../../kit/roles/draw/lates.mjs';

const own = (id) => PROJECTS[id].name; const P = (id) => typed(own(id)); const small = (w, to = '#', what = '') => act(w + (what ? about(what) : ''), to, { sm: phone() });
/** The list, by date. `id` is the project; a row's note is one line, and a phone keeps it only where the name can't do without it. */
const matters = (s) => [
  { id: 'late', on: 'qpp', stone: s.asked ? 'open' : 'late', when: L('Late', 'متأخر'), name: L('19 commitments wait on two late tasks', '19 التزامًا بانتظار مهمتين متأخرتين'), note: s.asked ? L('Asked today. Their dates show here once they answer.', 'سُئل عنهما اليوم. ويظهر الموعدان هنا بعد الرد.') : '', proof: s.asked ? '' : draw('pair', 10), end: s.asked ? done(L('Both asked today', 'سُئل كلاهما اليوم'), 'unask', 'ask') : go(L('Ask both for a date', 'طلب موعد من كليهما'), 'ask', { wide: phone() }) },
  { id: 'look', on: 'qpp', stone: 'open', when: L('Today', 'اليوم'), name: L('How did a decision turn out?', 'كيف كانت نتيجة أحد القرارات؟'), note: `${typed('How do we run the client’s design review?')}${env.rtl ? '<br>' : ' '}<span class="nb">${L('Decided 24 February', 'اتُّخذ في 24 فبراير')}</span>`, end: small(L('Look back on it', 'مراجعة القرار'), href('today')) },
  { id: 'sprint', on: 'wgr', stone: 'open', when: shortDate('2027-03-11'), name: L('Sprint 4 ends tomorrow', 'ينتهي السبرنت 4 غدًا'), note: L('Its review and its retrospective are still to record', 'لم تُسجَّل مراجعته ولا جلسة استخلاص دروسه بعد'), end: small(L('Record the review', 'تسجيل المراجعة')) },
  { id: 'plan', on: 'wgr', stone: 'open', when: shortDate('2027-03-14'), name: L('Sprint 5 starts on Sunday', 'يبدأ السبرنت 5 يوم الأحد'), note: L('Nothing is chosen for it yet', 'لم يُختر له عمل بعد'), end: small(L('Plan the sprint', 'تخطيط السبرنت')) },
  { id: 'salma', on: 'qpp', stone: 'open', when: shortDate('2027-03-15'), name: L('Four questions for Salma', 'أربعة أسئلة للعميل'), note: L(`The first holds up hosting: the approval in writing ${src('B.4')}`, `أولها يوقف الاستضافة: الموافقة الكتابية ${src('B.4')}`), end: small(L('Open the questions', 'فتح الأسئلة'), href('today')) + small(L('Brief for the call', 'إحاطة المكالمة'), href('today')) },
  { id: 'move', on: 'qpp', stone: 'open', when: L('Any day', 'أي يوم'), name: L('8 tasks are still planned before today', 'ما زالت 8 مهام مخططة قبل اليوم'), note: L('Moving them moves 16 more', 'نقلها ينقل 16 مهمة أخرى معها'), end: small(L('See what moves', 'عرض ما سيتغيّر'), href('today')) },
].map((m) => ({ ...m, project: P(m.on) }));
/** What needs an answer now: a matter that was asked about waits for someone else, and leaves the count. */
const open = (s) => matters(s).filter((m) => (!s.failed || m.on === 'qpp') && !(s.asked && m.id === 'late'));
/** What is expected soon, across both, the soonest first, two lines about the same silence said once. The client's review waits for us, and says so before anything else. */
const unheard = (s = {}) => `<section>${head(L('Not heard yet', 'لا خبر بعد'), act(L('Open the page', 'فتح الصفحة') + about(L('Not heard yet', 'لا خبر بعد')), href('unheard'), { sm: phone() }))}<ul class="rows" style="margin-top:4px">${s.quiet ? '' : dated({ at: '2027-02-28', name: typed('Qamar Health Cluster'), note: `<span class="st2">${stones(['risk'])}<span class="riskw m5">${L('Waits for our two late designs', 'بانتظار تصميمينا المتأخرين')}</span></span><br>${L('Its design review. Nothing since 17 February', 'مراجعة التصميم. لا خبر منذ 17 فبراير')}<br>${P('qpp')}` })}${dated({ at: '2027-03-21', name: typed('Build secure messaging'), note: `${typed(WHO.sami[1])}${L(', no check-in yet', ' · بلا تحديث بعد')}<br>${P('qpp')}` })}</ul></section>`;
const waits = () => `<section>${head(L('Others wait on you', 'آخرون ينتظرون عملك'))}<ul class="rows" style="margin-top:4px">${dated({ at: '2027-03-07', late: L('3 days late', 'متأخر 3 أيام'), name: L('Getting the solution design accepted', 'الحصول على قبول تصميم الحل'), note: `${L('Yousef, Tariq and Sami wait', 'ينتظره ثلاثة من الفريق')}<br>${P('qpp')}`, end: small(L('See what it needs', 'عرض ما يلزم'), href('today'), L('to be accepted', 'لقبول التصميم')) })}</ul></section>`;
const lesson = (s) => `<section>${head(L('From an earlier project', 'من مشروع سابق'), act(L('Two more', 'درسان آخران'), '#', { sm: true }))}<p style="margin-top:12px">${env.rtl ? line('Training clinic staff in groups of eight worked.') : 'Training clinic staff in groups of eight worked.'}</p><p class="t-note mute">${L(`From ${P('qlr')}, for ${P('qpp')}`, `${line(own('qlr'))}<br>يفيد مشروع <span class="nb">${P('qpp')}</span>`)}</p><div style="margin-top:12px">${s.lesson ? `<div class="acts">${done(s.lesson === 'risk' ? L('Now a risk', 'أصبح خطرًا مسجّلًا') : s.lesson === 'no' ? L('Won’t show here again', 'لن يظهر هنا مجددًا') : L('Kept as useful', 'سُجّل مفيدًا'), 'unlesson', 'lesson')}</div>` : phone() && !s.weigh ? act(L('Say if it fits', 'هل يناسب المشروع؟'), 'weigh', { sm: true }) : answers('lesson', [['yes', L('Useful', 'مفيد')], ['risk', L('Make it a risk', 'تحويله إلى خطر')], ['no', L('Not here', 'لا يناسب المشروع')]], undefined, { label: L('This lesson', 'هذا الدرس'), stack: true })}</div></section>`;
/** Behind the lock, by project, and never with a number on the lock itself. */
const mine = (s) => locked('private', s.private, `<ul class="rows">${[['Project kick-off', L('Your private review is ready', 'مراجعتك الخاصة جاهزة'), 'qpp'], ['Solution design accepted', L('A private review waits for the date', 'مراجعة خاصة بانتظار الموعد'), 'qpp']].map(([a, b, p]) => `<li><a class="row" href="#"><span class="grow"><span class="nm two">${typed(a)}</span><span class="t-note mute">${b}<br>${P(p)}</span></span></a></li>`).join('')}</ul>`, phone() ? '' : act(L('What changed since you last looked', 'ما تغيّر منذ آخر زيارة'), '#', { sm: true })) + (phone() ? `<div class="acts" style="margin-top:10px">${act(L('What changed since you last looked', 'ما تغيّر منذ آخر زيارة'), '#', { sm: true })}</div>` : '');

export default rolePage({
  title: ['Today', 'اليوم'], state: (o) => ({ asked: o.state === 'asked', quiet: o.state === 'clear', failed: o.state === 'failed', loading: o.state === 'loading' }),
  frame: (s) => ({ who: 'layla', space: 'today', scope: 'all', count: s.quiet || s.loading ? 0 : open(s).length, drafts: 3 }),
  render: (s) => {
    const list = s.quiet ? [] : matters(s).filter((m) => !s.failed || m.on === 'qpp'); const waiting = s.quiet ? [] : open(s); const mast = waiting.length ? `<span class="mcount">${stones(waiting.map((m) => m.stone))}</span>` : '';
    const top = { name: phone() ? `${weekday(TODAY)} ${date(TODAY)}` : L('All my projects', 'كل مشاريعي'), pageNamed: false, warm: `${weekday(TODAY)} ${date(TODAY)}`, end: mast };
    /* The rows of this list have no faces and no stones, so its loading shape has none either. */
    if (s.loading) return `<section class="wrap"><div class="in" style="padding-top:${phone() ? 24 : 40}px">${skeleton([['line'], ['lead'], ...Array.from({ length: phone() ? 4 : 6 }, () => ['draw', phone() ? 84 : 56]), ['draw', 200]])}</div></section>`;
    /* What was asked about steps back to the end of the list: it waits for someone else now. */
    const rows = [...list].sort((a, b) => Number(s.asked && a.id === 'late') - Number(s.asked && b.id === 'late'));
    const projects = band(`<section>${head(L('Your two projects', 'مشروعاك'))}${draw('finishes', 16)}</section>`);
    if (s.quiet) return `${opening({ ...top, lines: say('all', 'clear') })}${projects}${sec(two(unheard(s), lesson(s), 7))}${sec(mine(s), true)}`;
    return `${opening({ ...top, lines: s.failed ? say('all', 'partial', { n: waiting.length }) : say('all', 'needs', { n: waiting.length, on: 2 }), under: s.failed ? L(`${P('wgr')} couldn’t be loaded, so what needs you there isn’t counted.`, `${line(own('wgr'))}تعذّر تحميله، وما يحتاج إليك فيه غير محسوب هنا.`) : '', body: `<div style="margin-top:${phone() ? 22 : 32}px">${across(rows)}</div>` })}
    ${projects}${sec(two(`<div class="pile" style="gap:44px">${waits()}${unheard()}</div>`, lesson(s), 7))}${sec(mine(s), true)}`;
  },
  draw: {
    pair: (w) => pair(w, LATE.holds.map((n) => { const c = find(n); return { who: WHO[c[2]], name: typed(c[0]), due: c[1] }; })),
    finishes: (w, s) => finishes(w, [PROJECTS.qpp, s.failed ? { ...PROJECTS.wgr, lost: true } : PROJECTS.wgr], { open: (p) => (p.code === 'QPP' ? href('today') : '#'), note: (p) => (p.code === 'WGR' && !p.lost ? L('Changes since your last visit', 'تغييرات منذ زيارتك الأخيرة') : '') }),
  },
  on: { reload: (_, a) => { a.state.failed = false; a.render(); a.tell(L('Loaded', 'اكتمل التحميل')); }, ask: (_, a) => { a.state.asked = true; a.render(); a.tell(L('Yousef and Dana have your question', 'وصل سؤالك إلى صاحبَي المهمتين')); }, unask: (_, a) => { a.state.asked = false; a.render(); }, private: (_, a) => { a.state.private = !a.state.private; a.render(); }, weigh: (_, a) => { a.state.weigh = true; a.render(); a.land?.('lesson'); }, lesson: (k, a) => { a.state.lesson = k; a.render(); }, unlesson: (_, a) => { a.state.lesson = null; a.render(); } },
});
