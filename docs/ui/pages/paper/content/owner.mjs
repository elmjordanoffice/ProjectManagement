/** The one thing the hosting lesson asks for on this project: the dependency it is about has no owner. Rule: when a lesson fits an open entry with no owner, its action names that entry; else "Make it a risk" when no risk fits it; else "Useful". */
import { L, phone, typed } from '../../../kit/lib/env.mjs';
import { act, choices, done, go } from '../../../kit/parts/controls.mjs';
import { panel } from '../../../kit/parts/panel.mjs';
import { by } from '../../../kit/paper/frame.mjs';
import { gate } from '../../../kit/paper/gate.mjs';

/* Everyone who could follow it, with what they do on this project. Nobody is chosen for them: nothing in the records says whose it is. */
const WHO = { layla: ['LH', 'Layla Haddad', 'you', () => L('You, project manager', 'أنت، مديرة المشروع')], hana: ['HA', 'Hana Aziz', 'us', () => L('Co-manager', 'مديرة مشاركة')], yousef: ['YK', 'Yousef Karim', 'us', () => L('Technical lead', 'القائد التقني')], omar: ['OS', 'Omar Saleh', 'us', () => L('Sponsor', 'الراعي')] };
export const ownerFace = (id, note) => { const [i, n, side] = WHO[id]; return by(i, n, side, note); };
export const ownerName = (id) => typed(WHO[id][1]);
export const ownerAsk = () => L('Give the approval an owner', 'تعيين مسؤول عن الموافقة');
export const ownedWords = (id) => L(`${WHO[id][1]} owns the approval`, `المسؤول عن الموافقة: ${typed(WHO[id][1])}`);
/** What can be done with a lesson on this project. Giving the approval an owner answers one thing and leaves the other: whether the lesson was any use. */
export const lessonActs = (s, id, o = {}) => { const { owned, said, risk } = o; const words = { yes: L('Marked as useful', 'سُجّل أنه مفيد'), no: L('Not for this project', 'لا يناسب هذا المشروع'), risk: L('Added to Risks as a draft', 'أُضيف إلى المخاطر مسودةً') };
  const first = o.first ? (owned ? `<span class="acts tight">${done(ownedWords(owned), 'unown')}</span>` : go(ownerAsk(), 'owner', { wide: phone() })) : '';
  const rest = said ? `<span class="acts tight">${done(words[said], `undo:${id}`)}</span>` : `<span class="acts pairs">${act(L('Useful', 'مفيد'), `say:${id}=yes`, { sm: true })}${risk ? act(L('Make it a risk', 'تحويله إلى خطر'), `say:${id}=risk`, { sm: true }) : ''}${act(L('Not for this project', 'لا يناسب هذا المشروع'), `say:${id}=no`, { sm: true })}</span>`;
  return first + rest; };
export const ownerPanel = (s) => () => { const first = s.who && WHO[s.who][1].split(' ')[0];
  return panel({ title: ownerAsk(), body: `<p class="t-body b">${L('The client’s written approval of the hosting company.', '<bdi lang="en" class="line">The client’s written approval of the hosting company.</bdi>')}</p><p class="t-note mute" style="margin:4px 0 20px">${L('Needed by 15 March. Last time it took seven weeks.', 'مطلوبة بحلول 15 مارس. استغرقت آخر مرة 7 أسابيع.')}</p><h3 class="t-note b" style="margin-bottom:8px">${L('Who follows it until it is given?', 'من يتابعها حتى تصدر؟')}</h3><div class="eachrow">${choices('who', Object.entries(WHO).map(([id, [i, n, side, note]]) => [id, by(i, n, side, note())]), s.who, { label: L('Owner', 'المسؤول') })}</div><p class="t-note mute" style="margin-top:14px">${L('It joins their list on Today. The first thing on it is to send the hosting form to Qamar’s IT security office.', 'تُضاف إلى قائمة من يتولاها في صفحة اليوم، وأول ما فيها إرسال نموذج الاستضافة إلى مكتب أمن المعلومات لدى العميل.')}</p>`,
    foot: gate(s.who ? L(`Give it to ${first}`, `إسنادها إلى ${typed(first)}`) : L('Give it an owner', 'إسنادها'), 'give', !!s.who, L('Choose who follows it', 'يلزم اختيار من يتابعها')) }); };
