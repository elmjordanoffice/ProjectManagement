/**
 * The large thing's forms for the pages the shared `forms.mjs` has none for. The same rules: at most two lines of 21 characters (24 in Arabic), no full stop, never a
 * record's name, and a line under whatever is a forecast. `kit/roles/build.mjs` stops when one is too long.
 */
import { env, date } from '../lib/env.mjs';

const EN = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']; const word = (n) => EN[n] ?? String(n); const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ar = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${n}\u00a0${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
const AR7 = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
const g = (n) => n.toLocaleString('en-US');

export const MORE = {
  all: { name: 'All my projects', forms: {
    needs: { kind: 'trouble', when: 'Things need the person, on one or more projects', ex: { n: 6, on: 2 }, say: ({ n, on }) => [[n === 1 ? 'One thing needs you' : `${n}\u00a0things need you`, on === 1 ? 'on one project' : `on ${word(on)} projects`], [ar(n, 'أمر واحد', 'أمران', 'أمور', 'أمرًا') + ' بحاجة إليك', on === 1 ? 'في مشروع واحد' : on === 2 ? 'في مشروعين' : `في ${ar(on, '', '', 'مشاريع', 'مشروعًا')}`]] },
    clear: { kind: 'clear', when: 'Nothing needs the person on any project; also everything is on track', ex: {}, say: () => [['Nothing needs you', 'on any project'], ['لا شيء بحاجة إليك', 'في أي مشروع']] },
    partial: { kind: 'trouble', when: 'One of the projects couldn’t be loaded, so the count holds only for the others', ex: { n: 4 }, say: ({ n }) => [[n === 1 ? 'One thing needs you' : `${n}\u00a0things need you`, 'on what was loaded'], [ar(n, 'أمر واحد', 'أمران', 'أمور', 'أمرًا') + ' بحاجة إليك', 'في ما تم تحميله']] },
    first: { kind: 'new', when: 'Every project began this week; also too little data', ex: { n: 2 }, say: ({ n }) => [[`${cap(word(n))} projects`, 'began this week'], [ar(n, 'بدأ مشروع', 'بدأ مشروعان', 'مشاريع بدأت', 'مشروعًا بدأت'), 'هذا الأسبوع']] },
  } },
  client: { name: 'Today for the client', forms: {
    answer: { kind: 'trouble', when: 'A delivery waits for the client to accept it or list its defects', ex: { n: 1 }, say: ({ n }) => [n === 1 ? ['One delivery waits', 'for your answer'] : [`${n}\u00a0deliveries wait`, 'for your answer'], [ar(n, 'تسليم واحد', 'تسليمان', 'تسليمات', 'تسليمًا'), 'بانتظار ردك']] },
    ours: { kind: 'trouble', when: 'Their own work is past its date because of late work on our side', ex: { n: 2 }, say: ({ n }) => [['Your review waits', n === 1 ? 'on one late design' : `on ${word(n)} late designs`], ['مراجعتك بانتظار', n === 1 ? 'تصميم متأخر' : n === 2 ? 'تصميمين متأخرين' : `${ar(n, '', '', 'تصاميم', 'تصميمًا')} متأخرة`]] },
    clear: { kind: 'good', when: 'Nothing on their side waits for an answer or is late; also nothing to do', ex: {}, say: () => [['Nothing waits', 'for your answer'], ['لا شيء', 'بانتظار ردك']] },
    first: { kind: 'new', when: 'The first thing they owe is still ahead; also too little data', ex: { on: '2027-02-28' }, say: ({ on }) => [['Your first date', `is ${date(on)}`], ['أول موعد عليك', `في ${date(on)}`]] },
  } },
  unheard: { name: 'Not heard yet', forms: {
    silent: { kind: 'trouble', when: 'Everything not heard is due from one side, and nothing is recorded from it since a day', ex: { days: 21 }, say: ({ days: n }) => [[`No word for ${n === 1 ? 'a day' : `${n}\u00a0days`}`, 'from the client'], ['لا خبر من العميل', `منذ ${ar(n, 'يوم واحد', 'يومين', 'أيام', 'يومًا')}`]] },
    waits: { kind: 'trouble', when: 'Word was expected by now and none is recorded', ex: { n: 2 }, say: ({ n }) => [[n === 1 ? 'One answer' : `${cap(word(n))} answers`, n === 1 ? 'is due to you' : 'are due to you'], [ar(n, 'رد واحد', 'ردّان', 'ردود', 'ردًا'), 'بانتظار وصوله'.replace('وصوله', n === 1 ? 'وصوله' : n === 2 ? 'وصولهما' : 'وصولها')]] },
    clear: { kind: 'good', when: 'Everything expected by now has been heard; also nothing to do', ex: {}, say: () => [['No word', 'is overdue'], ['لا خبر متأخر', 'اليوم']] },
    none: { kind: 'new', when: 'Nothing is expected yet; also too little data', ex: { on: '2027-01-17' }, say: ({ on }) => [['The first word is', `expected ${date(on)}`], ['أول خبر متوقع', `في ${date(on)}`]] },
  } },
  party: { name: 'A party', forms: {
    both: { kind: 'trouble', when: 'Each side owes the other something', ex: { theirs: 2, ours: 7 }, say: ({ theirs, ours }) => [[`They owe us ${word(theirs)},`, `we owe them ${word(ours)}`], [`${theirs === 1 ? 'لنا التزام واحد' : theirs === 2 ? 'لنا التزامان' : `لنا ${AR7[theirs] ?? theirs} التزامات`}،`, `وعلينا ${AR7[ours] ?? ours}`]] },
    ours: { kind: 'trouble', when: 'Only we owe something', ex: { ours: 7 }, say: ({ ours }) => [[`We owe them ${word(ours)}`, 'and they owe nothing'], [ours === 1 ? 'علينا التزام واحد' : ours === 2 ? 'علينا التزامان' : `علينا ${ours} التزامات`, 'ولا شيء لنا']] },
    kept: { kind: 'good', when: 'Everything owed on both sides is done', ex: {}, say: () => [['Everything owed', 'is done'], ['أُنجز كل', 'ما على الطرفين']] },
    none: { kind: 'little', when: 'Nothing is recorded between us', ex: {}, say: () => [['Nothing owed', 'on either side yet'], ['لا التزامات', 'بين الطرفين بعد']] },
  } },
  benefits: { name: 'Benefits', forms: {
    short: { kind: 'trouble', when: 'A benefit is short of its target', ex: { n: 1 }, say: ({ n }) => [n === 1 ? ['One benefit is short', 'of its target'] : [`${n}\u00a0benefits are short`, 'of their targets'], [ar(n, 'منفعة واحدة', 'منفعتان', 'منافع', 'منفعة'), n === 2 ? 'دون المستهدف' : 'دون المستهدف']] },
    met: { kind: 'good', when: 'Every benefit that can be judged has met its target', ex: { n: 2 }, say: ({ n }) => [[n === 1 ? 'One benefit' : `${n}\u00a0benefits`, 'met, none short'], [n === 1 ? 'تحققت منفعة' : n === 2 ? 'تحققت منفعتان' : `تحققت ${ar(n, '', '', 'منافع', 'منفعة')}`, 'ولا منفعة دون المستهدف']] },
    early: { kind: 'new', when: 'Go-live hasn’t happened, or too few values to judge', ex: {}, say: () => [['Benefits are measured', 'after go-live'], ['تُقاس المنافع', 'بعد التشغيل']] },
    none: { kind: 'little', when: 'No benefit recorded', ex: {}, say: () => [['No benefits yet'], ['لا منافع بعد']] },
  } },
  benefit: { name: 'One benefit', forms: {
    short: { kind: 'trouble', when: 'Measured, and not at its target; the line under it says the unit', ex: { left: 850, by: '2027-04-30' }, say: ({ left, by }) => [[`${g(left)}\u00a0calls to go`, `by ${date(by)}`], [`يبقى خفض ${g(left)}\u00a0مكالمة`, `قبل ${date(by)}`]] },
    no: { kind: 'trouble', when: 'Someone marked it as not realised', ex: { left: 850 }, say: ({ left }) => [['Not realised,', `${g(left)}\u00a0calls short`], ['غير محققة،', `ينقصها ${g(left)}\u00a0مكالمة`]] },
    met: { kind: 'good', when: 'At its target or past it', ex: { on: '2026-12-31' }, say: ({ on }) => [['Target met', `on ${date(on, true)}`], ['تحقق المستهدف', `في ${date(on)}`]] },
    early: { kind: 'new', when: 'Fewer than three values', ex: { n: 2 }, say: ({ n }) => [['Too early to say:', n === 1 ? 'one more value' : `${word(n)} more values`], ['من المبكر الحكم', n === 1 ? 'بقيت قيمة واحدة' : n === 2 ? 'بقيت قيمتان' : `بقيت ${n}\u00a0قيم`]] },
  } },
  crew: { name: 'Team and roles, the team', forms: {
    who: { kind: 'new', when: 'People have joined; the parties are few enough to say as a word in both languages', ex: { people: 11 }, say: ({ people }) => [[people === 1 ? 'One person' : `${people}\u00a0people`, 'in three parties'], [ar(people, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا'), 'في ثلاثة أطراف']] },
  } },
  duties: { name: 'Team and roles, responsibilities', forms: {
    lack: { kind: 'trouble', when: 'A deliverable has nobody to answer for it', ex: { n: 5 }, say: ({ n }) => [[n === 1 ? 'One deliverable has' : `${n}\u00a0deliverables have`, 'no one to answer'], [n === 1 ? 'مُخرَج واحد' : n === 2 ? 'مُخرَجان' : `${ar(n, '', '', 'مُخرَجات', 'مُخرَجًا')}`, 'بلا مسؤول عنها'.replace('عنها', n === 1 ? 'عنه' : n === 2 ? 'عنهما' : 'عنها')]] },
    clear: { kind: 'good', when: 'Every deliverable has someone to answer for it; also nothing to do', ex: {}, say: () => [['Every deliverable', 'has its person'], ['لكل مُخرَج', 'مسؤول عنه']] },
    none: { kind: 'little', when: 'No deliverable is recorded yet; also a new project', ex: {}, say: () => [['No deliverables', 'to answer for yet'], ['لا مُخرَجات', 'بعد']] },
  } },
  archived: { name: 'Projects, archived', forms: {
    none: { kind: 'little', when: 'Nothing is archived; also a new organisation', ex: {}, say: () => [['Nothing is', 'archived yet'], ['لا مشروع', 'في الأرشيف بعد']] },
    some: { kind: 'clear', when: 'Projects are kept here', ex: { n: 2 }, say: ({ n }) => [[n === 1 ? 'One project' : `${n}\u00a0projects`, 'in the archive'], [ar(n, 'مشروع واحد', 'مشروعان', 'مشاريع', 'مشروعًا'), 'في الأرشيف']] },
  } },
  signed: { name: 'Contract, its questions answered', forms: {
    clear: { kind: 'good', when: 'Every question the contract leaves has its answer; also nothing to do', ex: {}, say: () => [['No question', 'is open'], ['لا سؤال', 'مفتوح في العقد']] },
  } },
  changes: { name: 'Scope and quality, changes', forms: {
    answer: { kind: 'trouble', when: 'The client asked for something and has no answer yet', ex: { n: 1 }, say: ({ n }) => [[n === 1 ? 'One request waits' : `${n}\u00a0requests wait`, 'for your answer'], [ar(n, 'طلب واحد', 'طلبان', 'طلبات', 'طلبًا'), 'بانتظار ردك']] },
    clear: { kind: 'clear', when: 'Every request has its answer; also good news', ex: {}, say: () => [['Every request', 'has its answer'], ['لكل طلب', 'رد مسجّل']] },
    none: { kind: 'little', when: 'Nothing asked for yet', ex: {}, say: () => [['No change', 'asked for yet'], ['لم يُطلب', 'أي تغيير بعد']] },
  } },
  project: { name: 'One project in the portfolio', forms: {
    status: { kind: 'trouble', when: 'At risk or Off track, with its stone', ex: { status: 'risk', on: '2027-03-08' }, say: ({ status, on }) => [[status === 'risk' ? 'At risk' : 'Off track', `since ${date(on)}`], [status === 'risk' ? 'معرّض للخطر' : 'خارج المسار', `منذ ${date(on)}`]] },
    track: { kind: 'good', when: 'On track; also nothing to do', ex: { on: '2027-01-10' }, say: ({ on }) => [['On track', `since ${date(on, true)}`], ['في المسار الصحيح', `منذ ${date(on)}`]] },
    live: { kind: 'clear', when: 'It has gone live', ex: { on: '2026-11-03' }, say: ({ on }) => [['Live since', date(on, true)], ['بدأ التشغيل', `في ${date(on)}`]] },
    none: { kind: 'little', when: 'No status yet', ex: {}, say: () => [['No status yet'], ['لا حالة بعد']] },
  } },
};

/** The same measure as the shared check. */
export function checkMore() {
  const was = env.lang; const bad = [];
  for (const [page, p] of Object.entries(MORE)) for (const [key, f] of Object.entries(p.forms)) ['en', 'ar'].forEach((lang, i) => { env.lang = lang; const lines = f.say(f.ex)[i]; if (lines.length > 2 || lines.some((l) => l.replace(/[\u064b-\u0652]/g, '').length > [21, 24][i]) || lines.some((l) => l.endsWith('.') || /undefined|NaN/.test(l))) bad.push(`${page}.${key} (${lang}): ${lines.join(' / ')}`); });
  env.lang = was; return bad;
}
const lone = (lines) => (env.size !== 'phone' && lines.length === 2 && lines.join(' ').length <= 23 ? [lines.join(' ')] : lines);
export const say = (page, key, values) => { const f = MORE[page].forms[key]; return lone(f.say(values ?? f.ex)[env.lang === 'ar' ? 1 : 0]); };
