/** Run's home: what is past its date and what would move it, then every commitment by its month, then the pages of this space, each with what is live on it. A brief. */
import { say } from '../../../kit/forms.mjs';
import { L, typed, date, phone, percent } from '../../../kit/lib/env.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { COMMITMENTS, WHO, LATE, CONTRACT_DAYS, find } from '../../../kit/roles/data.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, sec, two, facts, dated, eitherDay } from '../../../kit/roles/parts.mjs';
import { go, act, done, head } from '../../../kit/parts/controls.mjs';
import { key } from '../../../kit/parts/entries.mjs';
import { asList } from '../../../kit/parts/panel.mjs';
import { lates, dueWords } from '../../../kit/roles/draw/lates.mjs';
import { months } from '../../../kit/roles/draw/months.mjs';

const who = (k) => typed(WHO[k][1]); const asked = () => L('Asked today', 'سُئل اليوم'); const noDate = () => L('No new date yet', 'بلا موعد جديد بعد');
/** What would move each. Two of the five can be given a date by asking; the other three wait for those two. */
const MOVES = (s) => ({ yousef: [s.asked ? asked() : noDate(), true], dana: [s.asked ? asked() : noDate(), true], tariq: [L('Waits for the design document', 'بانتظار وثيقة التصميم')], salma: [L('Waits for both of them', 'بانتظارهما معًا')], layla: [L('Waits for the review', 'بانتظار المراجعة')] });
const row = (s) => (name) => { const [, due, w, pct] = find(name); return { who: w === 'layla' ? [...WHO.layla.slice(0, 2), 'you'] : WHO[w], name: typed(name), note: `${w === 'layla' ? L('You', 'أنت') : who(w)} · <span class="nb">${dueWords(due)}</span>${pct && !phone() ? ` · <span class="nb">${L(`${pct}% done`, `اكتمل ${percent(pct)}`)}</span>` : ''}`, due, end: MOVES(s)[w][0], can: MOVES(s)[w][1] }; };
/** On this page the three that can't start on their dates stand with the ones at risk. */
const stateOf = (c) => ({ kept: 'done', late: 'late', held: 'risk', lands: 'risk', open: 'open' })[c[4]]; const held = () => L('3 at risk, can’t start on their dates', '3 معرّضة للخطر، لا يمكن بدؤها في مواعيدها');
const behind = () => L('Three more are late behind them', 'ثلاثة أخرى متأخرة بسببهما');

export default rolePage({
  title: ['Run', 'التنفيذ'], state: (o) => ({ asked: o.state === 'asked' }), frame: () => ({ who: 'layla', space: 'run', count: 4 }),
  render: (s) => {
    const ask = `<div class="acts" style="margin-top:${phone() ? 20 : 24}px">${s.asked ? done(L('Yousef and Dana asked today', 'سُئل صاحبا المهمتين اليوم'), 'unask', 'ask') : go(L('Ask both for a date', 'طلب موعد من كليهما'), 'ask', { wide: phone() })}${act(L('Open Commitments', 'فتح الالتزامات'), '#')}</div>`;
    return `${opening({ name: L('Run', 'التنفيذ'), end: L('Updated today, 09:00', 'آخر تحديث اليوم 09:00'), lines: say('run', 'late', { n: 5 }), body: phone() ? `${draw('ask', 28)}${ask}<h2 class="t-name" style="margin-top:32px">${behind()}</h2>${draw('wait', 16)}` : `${draw('late', 28)}${ask}` })}
    ${band(`<section>${head(L('28 commitments, month by month', '28 التزامًا، شهرًا بشهر'), asList('all'))}${draw('months', 20)}<div style="margin-top:16px">${key([['done', L('4 done', '4 منجزة')], ['late', L('5 past their dates', '5 تجاوزت مواعيدها')], ['risk', held()], ['open', L('16 to come', '16 قادمة')]])}</div><p class="t-note mute" style="margin-top:10px;max-width:720px">${L('19 of them wait on the design document and the prototype: 3 already late, 16 still ahead.', 'منها 19 بانتظار وثيقة التصميم والنموذج التفاعلي: 3 متأخرة، و16 لم يحن موعدها.')}</p></section>`)}
    ${sec(two(`<section>${head(L('In Run', 'في التنفيذ'))}<div style="margin-top:4px">${facts([
    [L('Tasks', 'المهام'), L('12 should have started: 4 done, 5 past their dates, 3 held up', 'كان ينبغي أن تبدأ 12: أُنجزت 4، وتجاوزت 5 مواعيدها، وتعطّلت 3')],
    [L('Decisions', 'القرارات'), L('1 to look back on today, 2 with Omar', 'قرار واحد للمراجعة اليوم، وقراران لدى الراعي')],
    [L('Not heard yet', 'لا خبر بعد'), L('Qamar since 17 February, and Sami’s first word on 21 March', 'العميل منذ 17 فبراير، وأول خبر من فريق التكامل في 21 مارس'), '', href('unheard')],
  ])}</div></section>`, `<section>${head(L('Next dates', 'المواعيد التالية'))}<ul class="rows" style="margin-top:4px">${COMMITMENTS.filter((c) => c[1] > TODAY).slice(0, 4).map(([name, due, w]) => dated({ at: name.startsWith('Release for user') ? eitherDay() : due, name: typed(name), note: w.split(',').map(who).join(L(', ', '، ')) })).join('')}</ul></section>`, 7))}`;
  },
  draw: {
    late: (w, s) => lates(w, [...LATE.holds.map(row(s)), { head: behind() }, ...LATE.behind.map(row(s))], { list: 'all' }), ask: (w, s) => lates(w, LATE.holds.map(row(s))), wait: (w, s) => lates(w, LATE.behind.map(row(s)), { list: 'all' }),
    months: (w) => months(w, COMMITMENTS, { state: stateOf, dates: CONTRACT_DAYS() }),
  },
  lists: { all: () => ({ title: L('28 commitments', '28 التزامًا'), groups: [[L('Past their dates', 'تجاوزت مواعيدها'), 'late'], [L('At risk, can’t start on their dates', 'معرّضة للخطر، لا يمكن بدؤها في مواعيدها'), 'risk'], [L('To come', 'قادمة'), 'open'], [L('Done', 'منجزة'), 'done']].map(([h, st]) => [h, COMMITMENTS.filter((c) => stateOf(c) === st).map((c) => ({ name: typed(c[0]), note: c[2].split(',').map(who).join(L(', ', '، ')), end: c[0].startsWith('Release for user') ? L('15 or 22 Jun', '15 أو 22 يونيو') : date(c[1], true), state: st }))]) }) },
  on: { ask: (_, a) => { a.state.asked = true; a.render(); a.tell(L('Yousef and Dana have your question', 'وصل سؤالك إلى صاحبَي المهمتين')); }, unask: (_, a) => { a.state.asked = false; a.render(); } },
});
