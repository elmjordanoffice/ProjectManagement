/**
 * The large thing's fixed forms for the briefs of this set, in the shape of `kit/forms.mjs` and held to the same length: two lines of 21 characters, 24 in Arabic.
 * No form names a person or a record: the line under it does.
 */
import { env, date } from '../lib/env.mjs';
import { inBoth } from '../forms.mjs';

const ar = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${n}\u00a0${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
const OUTCOME = { expected: ['as expected', 'كما كان متوقعًا'], better: ['better than expected', 'أفضل من المتوقع'], worse: ['worse than expected', 'أسوأ من المتوقع'], mixed: ['mixed', 'متفاوتة'] };

export const FORMS = {
  decision: { name: 'A decision', forms: {
    waits: { when: 'Asked of someone, not answered yet', ex: { n: 5 }, say: ({ n }) => [[n === 1 ? 'One day left' : `${n}\u00a0days left`, 'for an answer'], [n === 1 ? 'بقي يوم واحد' : n === 2 ? 'بقي يومان' : `${n <= 10 ? 'بقيت' : 'بقي'} ${ar(n, '', '', 'أيام', 'يومًا')}`, 'على موعد الإجابة']] },
    today: { when: 'The answer is due today', ex: {}, say: () => [['An answer', 'is due today'], ['موعد الإجابة', 'اليوم']] },
    past: { when: 'The day for the answer has passed', ex: { n: 3 }, say: ({ n }) => [['The answer is', `${n}\u00a0${n === 1 ? 'day' : 'days'} late`], ['تأخرت الإجابة', ar(n, 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا')]] },
    yours: { when: 'The one who reads it is the one who decides', ex: { by: '2027-03-15' }, say: ({ by }) => [['Your answer', `by ${date(by)}`], ['إجابتك مطلوبة', `بحلول ${date(by)}`]] },
    unrecorded: { when: 'Decided in words, with nothing recorded yet', ex: {}, say: () => [['Decided yesterday,', 'not recorded yet'], ['قرار اتُّخذ أمس', 'ولم يُسجَّل بعد']] },
    decided: { when: 'Recorded by the one who decided', ex: { on: '2027-03-09' }, say: ({ on }) => [['Decided', `on ${date(on)}`], ['سُجّل القرار', `بتاريخ ${date(on)}`]] },
    approved: { when: 'Approved', ex: { on: '2027-03-10' }, say: ({ on }) => [['Approved', `on ${date(on)}`], ['اعتُمد الطلب', `في ${date(on)}`]] },
    declined: { when: 'Declined', ex: { on: '2027-03-10' }, say: ({ on }) => [['Declined', `on ${date(on)}`], ['رُفض الطلب', `في ${date(on)}`]] },
    back: { when: 'Its day to be looked back on has come', ex: {}, say: () => [['How did it', 'turn out?'], ['كيف كانت', 'النتيجة؟']] },
    turned: { when: 'Looked back on', ex: { how: 'better' }, say: ({ how }) => [['It turned out', OUTCOME[how][0]], [how === 'mixed' ? 'كانت النتيجة' : 'جاءت النتيجة', OUTCOME[how][1]]] },
  } },
  review: { name: 'A private review', forms: {
    passed: { when: 'The milestone passed its date without being reached', ex: {}, say: () => [['This milestone', 'passed its date'], ['تجاوز المعلَم', 'موعده']] },
    late: { when: 'Reached after its date', ex: { n: 6 }, say: ({ n }) => [['This milestone', `came ${n}\u00a0${n === 1 ? 'day' : 'days'} late`], ['جاء المعلَم', `متأخرًا ${ar(n, 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا')}`]] },
    met: { when: 'Reached by its date', ex: {}, say: () => [['This milestone', 'was met on its date'], ['أُنجز المعلَم', 'في موعده']] },
    none: { when: 'No milestone has come yet', ex: {}, say: () => [['Your first review', 'is still to come'], ['مراجعتك الأولى', 'لم يحن موعدها']] },
  } },
  newProject: { name: 'Starting a project', forms: {
    start: { when: 'Nothing is added yet', ex: {}, say: () => [['Start with', 'the contract'], ['البداية', 'من العقد']] },
    reading: { when: 'The contract is being read', ex: {}, say: () => [['Reading', 'the contract'], ['تجري قراءة', 'العقد']] },
    about: { when: 'The project’s own facts', ex: {}, say: () => [['Check the name', 'and the dates'], ['مراجعة الاسم', 'والموعدين']] },
    blank: { when: 'The same, without a contract', ex: {}, say: () => [['Name the project', 'and its dates'], ['اسم المشروع', 'وموعداه']] },
    people: { when: 'Who is on it', ex: {}, say: () => [['Who is on it?'], ['فريق المشروع', 'من الجهتين']] },
    ready: { when: 'Created', ex: {}, say: () => [['Your project', 'is ready'], ['المشروع', 'جاهز']] },
  } },
  invitation: { name: 'An invitation, opened', forms: {
    open: { when: 'It is for this account and can be accepted', ex: {}, say: () => [['You’re invited', 'to a project'], ['وصلتك دعوة', 'إلى مشروع']] },
    shut: { when: 'Expired, withdrawn, or for another account', ex: {}, say: () => [['This invitation', 'can’t be opened'], ['لا يمكن فتح', 'هذه الدعوة']] },
  } },
  signIn: { name: 'Sign-in', forms: { always: { when: 'Always', ex: {}, say: () => [['Every project', 'needs a manager'], ['كل مشروع', 'يحتاج مديرًا']] } } },
  states: { name: 'In place of a page', forms: {
    nowhere: { when: 'The address leads to no page', ex: {}, say: () => [['This page', 'doesn’t exist'], ['هذه الصفحة', 'غير موجودة']] },
    missing: { when: 'The entry isn’t there, or isn’t this person’s to see', ex: {}, say: () => [['This isn’t here,', 'or isn’t shared'], ['هذا غير موجود', 'أو لم يُشارَك معك']] },
    gone: { when: 'A link to a task that was deleted, for someone who could see it', ex: {}, say: () => [['This task', 'was deleted'], ['حُذفت', 'هذه المهمة']] },
    refused: { when: 'A page kept for another role', ex: {}, say: () => [['The budget isn’t', 'shared with you'], ['لم تُشارَك', 'الميزانية معك']] },
    little: { when: 'Too little recorded to say anything', ex: {}, say: () => [['Too early to say', 'how it is going'], ['من المبكر الحكم', 'على سير المشروع']] },
  } },
};
const lone = (lines) => (env.size !== 'phone' && lines.length === 2 && lines.join(' ').length <= 23 ? [lines.join(' ')] : lines);
/** `two` keeps the two lines where the large thing stands in half a page and a short one would break by itself. */
export const say = (page, key, values, two) => { const f = FORMS[page].forms[key]; const l = f.say(values ?? f.ex)[env.lang === 'ar' ? 1 : 0]; return two ? l : lone(l); };
/** Every form keeps to its length; the build stops when one doesn't. */
export function check() {
  const bad = [];
  for (const [page, p] of Object.entries(FORMS)) for (const [key, f] of Object.entries(p.forms)) inBoth(f).forEach(([lines], i) => { if (lines.length > 2 || lines.some((l) => l.replace(/[\u064b-\u0652]/g, '').length > [21, 24][i] || l.endsWith('.') || /undefined|NaN/.test(l))) bad.push(`${page}.${key}: ${lines.join(' / ')}`); });
  return bad;
}
