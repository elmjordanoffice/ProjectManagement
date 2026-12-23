/** The portfolio, for those who lead the organisation: every project's finish against its contract, worst first, what went live last; then what stands open on each. Read only. A brief. */
import { say } from '../../../kit/forms.mjs';
import { say as said } from '../../../kit/roles/forms.mjs';
import { L, typed, phone, weekday, date } from '../../../kit/lib/env.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { PROJECTS } from '../../../kit/roles/data.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, seg, grid } from '../../../kit/roles/parts.mjs';
import { second, act, head } from '../../../kit/parts/controls.mjs';
import { finishes } from '../../../kit/roles/draw/finish.mjs';

const none = (w = L('None open', 'لا شيء مفتوح')) => `<span class="mute">${w}</span>`;
/** [project, commitments, past their dates, risks, decisions, stage]. Where nothing is open the cell says so in words; a phone leaves that cell out and keeps what is open. */
const FACTS = () => [
  ['qpp', L('24 open, 4 done', '24 مفتوحًا و4 منجزة'), `<b class="b latew">5</b>`, L('2 open, <b class="b riskw">1 needs attention</b>', 'خطران مفتوحان، <b class="b riskw">أحدهما بحاجة إلى انتباه</b>'), L('2 open', 'قراران مفتوحان'), L('Starting up', 'الانطلاق')],
  ['wgr', L('5 open, 19 done', '5 مفتوحة و19 منجزًا'), none(L('None', 'لا شيء')), none(L('None recorded yet', 'لم يُسجَّل شيء بعد')), none(), L('Starting up', 'الانطلاق')],
  ['qlr', L('All 5 done', 'أُنجزت الخمسة'), none(L('None', 'لا شيء')), none(), none(), L('Closing', 'الإغلاق')],
];
const chosen = (s) => (s.archived ? [] : s.risk ? ['qpp'] : ['qpp', 'wgr', 'qlr']);
const link = (id) => `<a href="${id === 'qpp' ? href('project') : '#'}">${typed(PROJECTS[id].name)}</a>`; const COLS = () => [L('Commitments', 'الالتزامات'), L('Past their dates', 'تجاوزت مواعيدها'), L('Risks', 'المخاطر'), L('Decisions', 'القرارات'), L('Stage', 'المرحلة')];
/** A phone's row holds what is open and leaves out what isn't, so three projects are read and not a column of Nones. */
const open = (rows) => `<div class="pile" style="gap:22px">${rows.map(([id, ...r]) => `<section><h3 class="nm">${link(id)}</h3><dl class="facts2">${COLS().map((c, i) => (/class="mute"/.test(r[i]) ? '' : `<div><dt class="t-small mute">${c}</dt><dd class="t-note">${r[i]}</dd></div>`)).join('')}</dl></section>`).join('')}</div>`;

export default rolePage({
  title: ['Projects', 'المشاريع'], state: (o) => ({ archived: o.state === 'archived', risk: o.state === 'risk' }),
  frame: () => ({ who: 'noura', space: 'projects', scope: 'org', count: 0 }),
  render: (s) => {
    const three = chosen(s); const rows = FACTS().filter(([id]) => three.includes(id)); const ways = `<div class="bar">${seg('show', [['now', L('Current', 'الحالية')], ['archived', L('Archived', 'المؤرشفة')]], s.archived ? 'archived' : 'now', L('Which projects', 'المشاريع المعروضة'))}<span class="acts">${s.archived ? '' : `${act(s.risk ? L('Status: At risk', 'الحالة: معرّض للخطر') : L('Filter', 'تصفية'), 'filter', { sm: true })}${act(L('Export', 'تصدير'), '#', { sm: true })}`}${second(L('New project', 'مشروع جديد'), 'new')}</span></div>`;
    const top = opening({ name: L('Projects', 'المشاريع'), warm: `${weekday(TODAY)} ${date(TODAY)}`, end: L('Updated today, 09:00', 'آخر تحديث اليوم 09:00'), lines: s.archived ? said('archived', 'none') : say('portfolio', 'risk', { n: 1 }), under: s.archived ? L('A project comes here once it is closed. Its records stay readable, and its lessons stay in Knowledge.', 'يصل المشروع إلى هنا بعد إغلاقه. وتبقى سجلاته متاحة للقراءة، ودروسه في المعرفة.') : '', body: `<div style="margin-top:${phone() ? 20 : 36}px">${ways}${s.archived ? '' : draw('finishes', 24)}</div>` });
    return `${top}${s.archived ? '' : band(`<section>${head(L('What stands open', 'ما زال مفتوحًا'))}<div style="margin-top:${phone() ? 12 : 20}px">${phone() ? open(rows) : grid([L('Project', 'المشروع'), ...COLS()], rows.map(([id, ...r]) => [link(id), ...r]), { label: L('What stands open on each project', 'ما زال مفتوحًا في كل مشروع') })}</div><p class="t-note mute bal" style="margin-top:20px;max-width:760px">${L('Counted from dates and records, never from anyone’s check-in. A stage changes when the project manager moves the project on, whatever its work has reached.', 'محسوبة من المواعيد والسجلات، لا من تحديثات أي شخص. وتتغيّر المرحلة عندما تنقل إدارة المشروع المشروع إليها، أيًّا كان ما أُنجز من العمل.')}</p></section>`)}`;
  },
  draw: { finishes: (w, s) => finishes(w, chosen(s).map((id) => PROJECTS[id]), { open: (p) => (p.code === 'QPP' ? href('project') : '#'), note: (p) => typed(p.client) }) },
  on: { show: (k, a) => { a.state.archived = k === 'archived'; a.render(); }, filter: (_, a) => { a.state.risk = !a.state.risk; a.render(); }, new: () => {} },
});
