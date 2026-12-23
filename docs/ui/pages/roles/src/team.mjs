/** Team and roles: everyone on the project by party, what each is here, the weeks ahead for those with planned work, and who can't sign in yet. Its second view says who answers for each deliverable. A brief. */
import { say } from '../../../kit/roles/forms.mjs';
import { L, typed, phone, date } from '../../../kit/lib/env.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { WHO, LOAD, WEEKS, PARTY, ROLES, DELIVERABLES } from '../../../kit/roles/data.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, two, seg, person, about } from '../../../kit/roles/parts.mjs';
import { second, act, done, head } from '../../../kit/parts/controls.mjs';
import { asList } from '../../../kit/parts/panel.mjs';
import { load, overWords, weekNames } from '../../../kit/roles/draw/load.mjs';

const CREW = [['sarab', ['layla', 'hana', 'omar', 'yousef', 'sami', 'tariq', 'dana', 'lina']], ['qamar', ['salma', 'khalid']], ['bayan', ['rami']]];
const SHUT = ['dana', 'lina', 'sami', 'tariq', 'khalid']; const name = (k) => typed(WHO[k][1]);
const side = { sarab: () => L('Our side, 8 people', 'فريقنا، 8 أشخاص'), qamar: () => L('The client, 2 people', 'العميل، شخصان'), bayan: () => L('The vendor, 1 person', 'المورّد، شخص واحد') };
/** The weeks someone has planned work in are drawn. Where nothing is planned it says so in words, because an empty chart reads as free time; and where a late task is why, it says that and how to put it right. */
const weeks = (k, s) => {
  if (LOAD[k]?.some(Boolean)) { const words = overWords(LOAD[k], WEEKS); return `<div class="ld"><div data-draw="load" data-who="${k}"></div>${words ? `<p class="t-small mute" style="margin-top:4px">${words}</p>` : ''}</div>`; }
  if (k === 'dana') return `<div class="ld"><p class="t-note bal">${L('Nothing planned. The prototype is <b class="b latew nb">28 days late</b> and isn’t planned again.', 'لا عمل مخططًا. النموذج التفاعلي <b class="b latew nb">متأخر 28 يومًا</b> ولم يُخطط له من جديد.')}</p>${s.planned ? `<div class="acts">${done(L('Planned from tomorrow', 'خُطط له ابتداءً من الغد'), 'unplan', 'plan')}</div>` : act(L('Plan it again', 'تخطيطه من جديد') + about(typed('UX design and clickable prototype')), 'plan', { sm: true })}</div>`;
  return `<div class="ld"><p class="t-note mute">${L('Nothing planned', 'لا عمل مخططًا')}</p></div>`;
};
const row = (k, s) => {
  const who = k === 'layla' ? [...WHO.layla.slice(0, 2), 'you'] : WHO[k];
  const end = SHUT.includes(k) ? (s.invited?.[k] ? done(L('Invited', 'أُرسلت الدعوة'), `uninvite:${k}`, `invite:${k}`) : act(L('Invite', 'دعوة') + about(name(k)), `invite:${k}`, { sm: true })) : k === 'layla' ? `<span class="t-note mute">${L('You', 'أنت')}</span>` : act(L('Message', 'رسالة') + about(L(`to ${WHO[k][1]}`, `إلى ${name(k)}`)), '#', { sm: true });
  const role = `${ROLES()[k]}${SHUT.includes(k) && !s.invited?.[k] ? `<br>${L('can’t sign in yet', 'الدخول غير متاح بعد')}` : ''}`;
  return `<li>${person(who, role)}${phone() ? `<span class="end">${end}</span>${weeks(k, s)}` : `${weeks(k, s)}<span class="end">${end}</span>`}</li>`;
};
const party = ([id, people], s) => {
  const ours = id === 'sarab'; const to = id === 'qamar' ? href('party') : '#'; const planned = L('Planned work each week, against five days', 'العمل المخطط كل أسبوع، مقابل خمسة أيام');
  return `<section>${ours ? head(typed(PARTY.sarab), `<span class="t-note mute">${side.sarab()}</span>`) : `<h2 class="t-title">${typed(PARTY[id])}</h2><p class="t-note mute">${side[id]()}</p>`}${ours && !phone() ? `<div class="crewh"><span></span><div class="t-small mute"><p class="bal" style="margin-bottom:2px">${planned}</p><div data-draw="weeks"></div></div><span></span></div>` : ''}${ours && phone() ? `<div class="crewn"><p class="t-note mute bal">${planned}</p><div class="ldw" data-draw="weeks"></div></div>` : ''}<ul class="crew${ours ? '' : ' plain'}" style="margin-top:${ours ? 2 : 6}px">${people.map((k) => row(k, s)).join('')}</ul>${ours ? `<p class="t-note mute" style="margin-top:14px">${L('It counts what the Schedule plans. Late work that isn’t planned again isn’t in it.', 'تُحسب مما يخططه الجدول الزمني، ولا تشمل العمل المتأخر الذي لم يُخطط من جديد.')}</p>` : `<div class="acts" style="margin-top:10px">${act(L('Open their page', 'فتح صفحتهم') + about(typed(PARTY[id])), to, { sm: true })}</div>`}</section>`;
};

/**
 * Who answers for each of the five deliverables: one choice a row, an empty face to fill, because each needs exactly one person who does. The other three (who does the work,
 * who is asked, who is told) can stay empty, so they are there when the row opens and not before.
 */
const blank = `<span class="face none" style="--s:40px" aria-hidden="true">${icon('PlusBold', { size: 14 })}</span>`;
const PARTS = () => [['r', L('Does the work', 'المنفّذ')], ['c', L('Is asked', 'يُستشار')], ['i', L('Is told', 'يُبلَّغ')]];
const pick = (i, key, what, seen) => `<button class="fill" data-do="name:${i}.${key}" data-key="name:${i}.${key}">${blank}<span class="t-note b${seen ? '' : ' sr'}">${L('Choose', 'اختيار')}<span class="sr"> ${what}</span></span></button>`;
const answers = ([title, , , d, , by], i, s) => {
  const day = d === '2027-06-15' ? L('due 15 or 22 June', 'الموعد 15 أو 22 يونيو') : L(`due ${date(d)}`, `الموعد ${date(d)}`); const has = s.named?.[i]; const open = s.wide === i; const whole = typed(title);
  return `<li><div class="duty"><button class="nm open" aria-expanded="${open}" data-do="wide:${i}" data-key="wide:${i}"><span><span style="display:block">${whole}</span><span class="t-note mute">${day}</span></span>${icon('CaretDownBold', { size: 14 })}</button>${has ? `<div class="who">${`<span class="face us" style="--s:40px">${WHO[by][0]}</span>`}<span class="grow"><span class="nm" style="display:block">${name(by)}</span></span>${act(L('Undo', 'تراجع') + about(whole), `unname:${i}`, { sm: true })}</div>` : pick(i, 'a', L(`who answers for ${title}`, `المسؤول عن ${whole}`), true)}</div>
    ${open ? `<dl class="duty3">${PARTS().map(([k, w]) => `<div><dt class="t-note mute">${w}</dt><dd>${s.helps?.[`${i}.${k}`] ? `<span class="t-note b">${name(by)}</span>` : pick(i, k, `${w}: ${whole}`, true)}</dd></div>`).join('')}</dl>` : ''}</li>`;
};
const roles = (s) => `<div class="dutyh t-small mute"><span>${L('Deliverable', 'المُخرَج')}</span><span>${L('Answers for it', 'المسؤول عنه')}</span></div><ul class="duties">${DELIVERABLES.map((d, i) => answers(d, i, s)).join('')}</ul>
  <div class="acts" style="margin-top:20px">${act(L('Full table, person by person', 'الجدول الكامل بالأشخاص'), '#', { sm: true })}${act(L('Export', 'تصدير'), '#', { sm: true })}</div>`;

export default rolePage({
  title: ['Team and roles', 'الفريق والأدوار'], state: (o) => ({ view: o.state === 'roles' ? 'roles' : 'team', wide: null, invited: o.state === 'invited' ? { sami: true } : {} }),
  frame: () => ({ who: 'layla', space: 'plan', sub: 'team', count: 4, back: ['plan', L('Plan', 'الخطة')] }),
  render: (s) => {
    const duties = s.view === 'roles'; const empty = DELIVERABLES.filter((_, i) => !s.named?.[i]).length; const shut = SHUT.filter((k) => !s.invited?.[k]).length;
    return `${opening({ name: L('Team and roles', 'الفريق والأدوار'), end: shut === 1 ? L('1 can’t sign in yet', 'شخص واحد لا يمكنه الدخول بعد') : L(`${shut} can’t sign in yet`, `${shut} أشخاص لا يمكنهم الدخول بعد`), lines: duties ? (empty ? say('duties', 'lack', { n: empty }) : say('duties', 'clear')) : say('crew', 'who', { people: 11 }), body: `<div class="bar" style="margin-top:${phone() ? 18 : 32}px">${seg('view', [['team', L('Team', 'الفريق')], ['roles', L('Responsibilities', 'المسؤوليات')]], s.view, L('Show', 'عرض'))}<span class="acts">${duties ? '' : asList('people', { sm: true })}${second(L('Invite someone', 'دعوة شخص'), 'new')}</span></div>${duties ? `<div style="margin-top:28px">${roles(s)}</div>` : `<div style="margin-top:${phone() ? 24 : 32}px">${party(CREW[0], s)}</div>`}` })}
    ${duties ? '' : band(two(party(CREW[1], s), party(CREW[2], s), 7, 40, { halves: true }))}`;
  },
  draw: { load: (w, s, d) => load(w, LOAD[d.who], { weeks: WEEKS, unit: 5 }), weeks: (w) => weekNames(w, WEEKS) },
  lists: { people: () => ({ title: L('11 people', '11 شخصًا'), groups: CREW.map(([id, people]) => [typed(PARTY[id]), people.map((k) => ({ name: name(k), note: ROLES()[k], end: SHUT.includes(k) ? L('Can’t sign in yet', 'الدخول غير متاح بعد') : '' }))]) }) },
  on: {
    view: (k, a) => { a.state.view = k; a.render(); }, invite: (k, a) => { a.state.invited = { ...a.state.invited, [k]: true }; a.render(); a.tell(L('Invited', 'أُرسلت الدعوة')); }, uninvite: (k, a) => { a.state.invited = { ...a.state.invited, [k]: false }; a.render(); },
    wide: (i, a) => { a.state.wide = a.state.wide === Number(i) ? null : Number(i); a.render(); }, name: (v, a) => { const [i, k] = v.split('.'); if (k === 'a') a.state.named = { ...a.state.named, [i]: true }; else a.state.helps = { ...a.state.helps, [v]: true }; a.render(); }, unname: (i, a) => { a.state.named = { ...a.state.named, [i]: false }; a.render(); },
    plan: (_, a) => { a.state.planned = true; a.render(); a.tell(L('Planned from tomorrow', 'خُطط له ابتداءً من الغد')); }, unplan: (_, a) => { a.state.planned = false; a.render(); }, new: () => {},
  },
});
