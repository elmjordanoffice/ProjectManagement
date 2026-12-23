/** What every part needs to know: language, layout, appearance. In the app these are contexts. */
/** `size` is the window's class: it picks the frame and the type. `wide` is the content's own width: it picks how a page is arranged. */
/** `scale` is the reader's text size (React Native's `fontScale`): 1 is the size the style is drawn at. Every height that holds words is multiplied by it. */
export const env = { lang: 'en', rtl: false, size: 'desktop', width: 1440, content: 1064, wide: true, look: 'light', scale: 1, rail: false };
/** The lines a record's name may take before it is cut: two, and more when the letters are larger. */
export const nameLines = () => (env.scale >= 1.6 ? 4 : env.scale > 1.15 ? 3 : 2);
/** A size and its line height that grow with the reader's text. */
export const set = (size, lh) => `font-size:${size / 16}rem;line-height:${lh / 16}rem`;
/** A day and its month, two dates that are one doubt, a clause or an annex and its number, a figure and its currency: none of them parts at the end of a line. */
const TOGETHER = /(\d) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|ريال|(?:or|أو) \d))|(Clause|البند|SAR|(?<=\d[ \u00a0])(?:or|أو)|(?<=Annex )B,|(?<=Annex\u00a0)B,) (?=[\dBM])|(Annex|الملحق) (?=[AB]\b)|(اكتمل|done|Done) (?=\d+%|\u2066)/g;
/** Every line a person reads goes through this, the letters included: `L` does it for a page's own words. */
export const keep = (s) => (typeof s === 'string' ? s.replace(TOGETHER, (_, a, b, c, d) => `${a ?? b ?? c ?? d}\u00a0`).replace(/What if…/g, 'What\u00a0if…').replace(/ماذا لو…/g, 'ماذا\u00a0لو…').replace(/Go-live/g, 'Go-\u2060live').replace(/go-live/g, 'go-\u2060live') : s);
/** The same words without the marks that hold a line together, for the clipboard. */
export const bare = (s) => s.replace(/[\u2060\u2066\u2069]/g, '').replace(/\u00a0/g, ' ');
export const L = (en, ar) => keep(env.lang === 'ar' ? ar : en);
/** A share of the whole. In Arabic the figure and its sign are one left-to-right unit, so the sign always stands on the figure's right, whatever letters are beside it. */
export const percent = (n) => (env.lang === 'ar' ? `\u2066${n}%\u2069` : `${n}%`);
export const phone = () => env.size === 'phone';
/** A phone narrower than 360: the bar keeps to one line and the large thing may shrink to keep its two. */
export const narrow = () => phone() && env.width < 360;

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** Text as a person typed it: isolated, in its own language, so it never disturbs the line around it. */
export const typed = (s, lang = 'en') => `<bdi lang="${lang}">${s}</bdi>`;
/** Several people's names, each isolated. */
export const people = (s) => s.split(', ').map((n) => typed(n)).join(env.lang === 'ar' ? '، ' : ', ');
/** The same on a line of its own, as every record's name stands in Arabic. */
export const line = (s, cls = '') => `<bdi lang="en" class="line ${cls}">${s}</bdi>`;

const DAY = 864e5;
export const day = (iso) => Math.round(Date.parse(`${iso}T00:00Z`) / DAY);
export const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const between = (a, b) => day(b) - day(a);
const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
};
const WEEK = { en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] };
export const month = (m, short = true) => (env.lang === 'ar' ? MONTHS.ar : short ? MONTHS.short : MONTHS.en)[m];
/** A date: the day and the month, never apart; the year only when it isn't this one. */
export const date = (s, short = false) => { const [y, m, d] = s.split('-').map(Number); return `${d}\u00a0${month(m - 1, short)}${y === 2027 ? '' : `\u00a0${y}`}`; };
export const shortDate = (s) => date(s, true);
export const weekday = (s) => WEEK[env.lang][new Date(`${s}T00:00Z`).getUTCDay()];
export const isOff = (n) => { const w = new Date(n * DAY).getUTCDay(); return w === 5 || w === 6; };

/** A count with its noun. English takes [one, many]; Arabic takes one and two as words, then the forms for 3 to 10, 11 to 99 and round hundreds. */
export const count = (n, en, ar) => {
  if (env.lang === 'en') return `${n}\u00a0${n === 1 ? en[0] : en[1]}`;
  const r = n % 100; const [one, two, few, many, other = many] = ar;
  return n === 1 ? one : n === 2 ? two : `${n}\u00a0${r >= 3 && r <= 10 ? few : r >= 11 ? many : other}`;
};
export const days = (n) => count(n, ['day', 'days'], ['يوم واحد', 'يومان', 'أيام', 'يومًا', 'يوم']);
/** After «متأخر», «بعد» and «منذ», one and two take their other forms (يومًا واحدًا، يومين). */
export const daysOf = (n) => count(n, ['day', 'days'], ['يومًا واحدًا', 'يومين', 'أيام', 'يومًا', 'يوم']);
/** By how much, in Arabic: «بيوم واحد», «بيومين», «بـ7 أيام», «بـ35 يومًا». «بعد» is only for time from today. */
export const byDays = (n) => (n === 1 ? 'بيوم واحد' : n === 2 ? 'بيومين' : `بـ${daysOf(n)}`);
/**
 * How a landing stands to its date, in calendar days: late, on its date or early. `other` is how it stands to the later of two dates the contract holds: then both
 * counts are given, the smaller first, and a landing no later than the first of them meets both. One of the two dates is never taken for the settled one.
 */
export const lateWords = (n, other) => {
  if (other !== undefined && other !== n) return n <= 0 ? L('meets both dates', 'ضمن الموعدين كليهما') : other <= 0 ? L(`up to ${days(n)} late`, `متأخر حتى ${daysOf(n)}`) : L(`${other}\u00a0or ${days(n)} late`, `متأخر ${other <= 2 ? daysOf(other) : other}\u00a0أو ${daysOf(n)}`);
  return n === 0 ? L('on its date', 'في موعده') : n < 0 ? L(`${days(-n)} early`, `قبل موعده ${byDays(-n)}`) : L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
};
/** Room between two landings: whole weeks from two weeks on, days below that. */
export const before = (n) => { const w = Math.floor(n / 7); return w >= 2 ? L(`${w}\u00a0weeks before go-live`, `قبل التشغيل ${w === 2 ? 'بأسبوعين' : `بـ${w}\u00a0${w % 100 >= 3 && w % 100 <= 10 ? 'أسابيع' : 'أسبوعًا'}`}`) : L(`${days(n)} before go-live`, `قبل التشغيل ${byDays(n)}`); };
export const workingDays = (n) => count(n, ['working day', 'working days'], ['يوم عمل واحد', 'يوما عمل', 'أيام عمل', 'يوم عمل', 'يوم عمل']);
export const late = (n) => (env.lang === 'ar' ? `متأخرة ${daysOf(n)}` : `${days(n)} late`);

/** Go-live's date once it is past the contract, or a cost over its budget, is in the late ink wherever a sentence says it; the words round it stay as they are. */
export const lateOn = (words) => `<b class="b latew nb">${words}</b>`;

/** Money: no .00, the currency beside the figure, never apart from it. */
const group = (n) => Math.round(n).toLocaleString('en-US');
export const money = (n) => (env.lang === 'ar' ? `${group(n)}\u00a0ريال` : `SAR\u00a0${group(n)}`);
export const million = (n) => (env.lang === 'ar' ? `${n.toFixed(2)}\u00a0مليون ريال` : `SAR\u00a0${n.toFixed(2)}M`);

/** Where a fact stands in a document. The number is the document's own, in both languages. */
export const clause = (n) => L(`Clause ${n}`, `البند\u00a0${n}`);
export const annex = (n) => L(`Annex B, ${n}`, `الملحق\u00a0B، البند\u00a0${n}`);
export const list = (a) => (a.length < 2 ? a.join('') : L(`${a.slice(0, -1).join(', ')} and ${a.at(-1)}`, `${a.slice(0, -1).join('، ')} و${a.at(-1)}`));
