/**
 * The state of a piece of work, in one form for every table of the workbenches: a stone, 10, the words, and under them in grey what it waits for. Late is a day that has passed, so the
 * number of late things is one number on every page. What is planned to land after its own date isn't late yet: it sits up in amber with the other work that needs a look.
 */
import { L, shortDate, between, days, daysOf } from '../lib/env.mjs';
import { stone } from '../draw/marks.mjs';

/** Late by so many calendar days. In Arabic a column keeps one gender: a task's in the Schedule and in Tasks, a commitment's in Commitments. */
export const lateSaid = (n, masculine) => L(`${days(n)} late`, `${masculine ? 'متأخر' : 'متأخرة'} ${daysOf(n)}`);
/** A date of its own that the plan passes, with no contract behind it: Integrate with the hospital information system is due on 18 April and planned to 25 April. */
export const ownDue = (t) => t.kind === 'task' && !t.due && t.done < 100 && !t.late && t.on < t.to;
/** Why a row is late when the cause is work before it that is still open. Whose work that is stands in it, so a client who waits for us is never shown as simply late. */
const WHY = { 9: ['waits for our design', 'بانتظار تصميمنا'], 10: ['waits for the client’s review', 'بانتظار مراجعة العميل'], 12: ['waits for the design document', 'بانتظار مستند التصميم'] };
export const because = (t) => (t.late && WHY[t.n] ? L(...WHY[t.n]) : '');
/** The same in a line of words: the lateness in its own ink, the cause in grey after it. */
export const lateLine = (t, masculine) => `<b class="b latew nb">${lateSaid(t.late, masculine)}</b>${because(t) ? `<span class="mute">${L(', ', '، ')}${because(t)}</span>` : ''}`;
/** A finish past the row's own date, in the words every page uses for it. */
export const pastOwn = (t, masculine) => (ownDue(t) ? L(`planned ${days(between(t.on, t.to))} after its date`, `${masculine ? 'مخطط بعد موعده' : 'مخططة بعد موعدها'} بـ${daysOf(between(t.on, t.to))}`) : '');

/** A date still to come, and where the work lands from today. Every open date of the project lands after it, so a page that shows one shows the other. `GOLIVE`'s basis stands with it. */
export const landsLine = (t) => { const [land] = [t.now?.[1]]; const due = shortDate(t.on); const n = land ? between(t.on, land) : 0; return n > 0 ? L(`<span class="mute">Due ${due}, </span>lands ${shortDate(land)} <span class="mute nb">if the rest goes to plan</span>`, `<span class="mute">الاستحقاق ${due}، </span>والمتوقع ${shortDate(land)} <span class="mute nb">إن سار الباقي حسب الخطة</span>`) : `<span class="mute">${L(`Due ${due}`, `الاستحقاق ${due}`)}</span>`; };

export const cell = (kind, words, why = '') => `<span class="stc"><span class="stc-m${kind === 'late' ? '' : ' flat'}">${stone(kind, 1)}</span><span class="stc-w">${words}${why ? `<small>${why}</small>` : ''}</span></span>`;
/** What a row's state is, by the plan's own dates. `m` is the Arabic gender of the column; `rest` says what a table shows for work that is neither late, slow nor done. */
export const stateCell = (t, { m = false, rest } = {}) => {
  if (t.done === 100) return cell('done', `<span class="mute">${L('Done', m ? 'مكتمل' : 'مكتملة')}</span>`);
  if (t.late) return cell('late', `<b class="b latew">${lateSaid(t.late, m)}</b>`, because(t));
  if (t.behind) return cell('risk', L(`Should have started ${shortDate(t.from)}`, `كان ${m ? 'بدؤه' : 'بدؤها'} مقررًا في ${shortDate(t.from)}`), pastOwn(t, m));
  if (rest) return rest(t);
  if (t.can) return cell('open', L('Can start', 'يمكن أن تبدأ'));
  return cell('open', `<span class="mute">${t.done ? L('In progress', 'قيد التنفيذ') : L('Waiting', 'بانتظار غيرها')}</span>`);
};
