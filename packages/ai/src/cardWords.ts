/**
 * Where the words of a card come from (docs/conversation.md section 12.2). What Deputy writes on a card, its title,
 * its question, what was chosen and why, may hold two kinds of words and no other: those of the messages the card
 * rests on, which its readers are shown and which take it with them when they go; and the plain words of the lists
 * below, which say nothing of anyone or anything. So no word of a message can stand on a card that does not name it.
 *
 * Words are compared folded, and a word is the same in another form: "list" and "lists", "redraw" and "redrawing",
 * and in Arabic, whose titles name the doing, a verb and its noun: «سأرسل» and «إرسال». A form this does not know is
 * another word, which costs a card Deputy's wording and never a reader somebody else's words.
 */
import { fold } from '@almodeer/domain';

/** The words Deputy may always write in English: the grammar, the doing of work with nothing said of how it went, and how a message is spoken of. None that says what became of something, or how anyone is. */
const PLAIN_EN =
  'a an the this that these those it its itself they them their he him his she her hers who whom whose which what when where why how whether if then than as because reason ' +
  'at by for from in into of off on onto out over to up with within without via per through after before between during until since about around and or nor but not no yes ' +
  'so also too both either each every all any some other others another same own only just very more most less few many much one two three four five six seven eight nine ten once twice first second ' +
  'now here there again back together instead already yet still such ' +
  'be is are was were am been being do does did done doing have has had having will would shall should can could may might must need let get got ' +
  'send sent share write wrote written draft prepare make made create build built add put give gave given take took taken bring brought keep kept set read see seen saw look show shown tell told say said ask ' +
  'answer reply agree discuss talk mention explain decide choose chose chosen pick confirm finish complete start begin run ran use go come work provide hand find found collect gather list print post present ' +
  'publish report record note follow check arrange organise organize contact state settle offer promise commit name word try rerun redo ' +
  'thing piece part item way option choice question decision commitment request message task project team people person someone everyone anyone nobody writer speaker speak ' +
  'day date time approach method order format kind type step explicit explicitly clear clearly plain plainly';

/** The same in Arabic, each as it is written: a noun without its article, and a doing as a title names it. */
const PLAIN_AR =
  'في من إلى على عن مع حتى منذ خلال بين بعد قبل عند لدى حول دون بدون ضمن عبر نحو ثم أو أم و أن إن لأن لكن بل كما مثل كي لكي إذا لو لا لم لن ما ليس ليست غير سوى إلا قد لقد سوف هل كيف متى أين لماذا ماذا كم أي أية سبب ' +
  'هذا هذه ذلك تلك هؤلاء الذي التي الذين هو هي هم هن هما به بها فيه فيها منه منها عنه عنها عليه عليها إليه إليها له لها لهم معه معها ' +
  'كل بعض جميع كلا كلتا أحد إحدى آخر أخرى نفس ذات أول أولى ثان ثاني ثانية أيضا فقط معا مرة مرتين واحد واحدة اثنان اثنين ثلاثة أربعة خمسة الآن هنا هناك جدا أكثر أقل كثير قليل ' +
  'كان كانت يكون تكون سيكون ستكون يتم تم سيتم يجري تجري جرى يمكن يلزم ينبغي ' +
  'إرسال كتابة إعداد تحضير تجهيز إنشاء بناء إضافة وضع تقديم إعطاء أخذ إحضار حفظ ضبط قراءة نظر عرض إظهار قول إخبار إبلاغ سؤال إجابة جواب رد اتفاق موافقة مناقشة ذكر شرح اختيار تأكيد تأكد إنهاء انتهاء إكمال استكمال إتمام بدء ' +
  'تشغيل استخدام عمل توفير تسليم إيجاد جمع طباعة نشر تسجيل متابعة تحقق إعادة تنفيذ إنجاز مشاركة تولي قيام تنسيق تواصل ' +
  'يذكر تذكر ذكرت يقول تقول قال قالت يعد تعد يرسل سيرسل سترسل يكتب سيكتب ستكتب ينشئ سينشئ ستنشئ يعيد سيعيد ستعيد يعمل سيعمل يقوم تقوم سيقوم ستقوم يتولى سيتولى ستتولى ينهي سينهي يعرض سيعرض يطلب طلب طلبت طلبها وافق وافقت جاء جاءت ' +
  'حسم حسمت محسوم قرر تقرر تقررت اعتمد اعتمدت مطروح مطروحة طريقة ' +
  'شيء أمر قطعة جزء بند خيار قرار التزام رسالة مهمة مشروع فريق شخص أشخاص متحدث كاتب صاحب صراحة صريح صريحة واضح واضحة وضوح كلام كلمة كلمات نص ' +
  'يوم موعد تاريخ وقت حين ترتيب نوع خطوة جهة محدد محددة مذكور مذكورة';

/** A word of a text, folded, and where it stands. A picture says something too: a hospital is one. */
interface Word {
  text: string;
  start: number;
  end: number;
}
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\p{Cf}ـ]*|\p{Extended_Pictographic}/gu;
/** What English writes short: "don't" is grammar whole, and "we'll" is "we", not "well". */
const SHORTENED = /(?<!\p{L})(?:do|does|did|is|are|was|were|has|have|had|wo|would|should|could|must|need|ca)n['‘’ʼ]t(?!\p{L})|(?<=\p{L})['‘’ʼ](?:s|ll|re|ve|d|m)(?!\p{L})/giu;

/** Folded as the search folds, but that «ى» is an alef («على» is a word everyone uses, and «علي» a man's name), and the alef that only ends «يومًا» goes. */
const foldWord = (word: string) =>
  fold(word.replace(/\u064Bا|ا\u064B/g, '').replace(/ى/g, 'ا'))
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

function wordsOf(text: string): Word[] {
  const read = text.replace(SHORTENED, (s) => ' '.repeat(s.length));
  return [...read.matchAll(WORD)].map((m) => ({ text: foldWord(m[0]), start: m.index, end: m.index + m[0].length }));
}

const ARABIC = /^\p{Script=Arabic}+$/u;

/** An English word and what it may be a form of: "tests" is "test", "creating" is "create". A form keeps three letters, and is a whole word: "same" is no "Sam". */
function forms(word: string): string[] {
  const cut = (ending: RegExp, ...put: string[]) => (ending.test(word) ? put.map((p) => word.replace(ending, p)) : []);
  const found = [...cut(/ie[sd]$/u, 'y'), ...cut(/(?<=[^s])s$/u, ''), ...cut(/(?<=e)[sd]$/u, ''), ...cut(/e[sd]$/u, ''), ...cut(/ings?$/u, '', 'e')];
  return [word, ...found, ...found.map((f) => f.replace(/([^aeiou])\1$/u, '$1'))].filter((f) => f === word || f.length >= 3);
}
/** The same for a word two texts are compared by, where the doing may be named: "migration" is "migrate", "deployment" is "deploy". */
const named = (word: string): string[] =>
  forms(word).flatMap((f) => [f, ...[/(?<=...)ment$/u, /(?<=....)ation$/u, /(?<=.....)ion$/u].filter((e) => e.test(f)).flatMap((e) => [f.replace(e, ''), f.replace(e, 'e')])]);

/** An Arabic word as it is, and without what is joined to it: «والقائمة»، «للقائمة» and «قائمتها» are «قائمة». */
function joined(word: string): string[] {
  const found = new Set([word]);
  /** `left`: the fewest letters a word keeps, so that a short name is not cut down to a word. */
  const add = (from: RegExp, to: string, left: number) => {
    for (const f of [...found]) if (from.test(f) && f.replace(from, to).length >= left) found.add(f.replace(from, to));
  };
  add(/^[وف]/u, '', 3);
  add(/^[بك]/u, '', 4);
  add(/^لل|^ل/u, '', 3);
  add(/^ال/u, '', 2);
  add(/(?:هما|هم|هن|ها|ه)$/u, '', 3);
  add(/(?:ت|تان|تين)$/u, 'ه', 3);
  add(/(?:ات|ان|ين|ون|ي|ا)$/u, '', 4);
  add(/ه$/u, '', 3);
  return [...found];
}

/** The verb of an Arabic word that is one, without what conjugates it: «سأرسل»، «يرسل» and «أرسلنا» are all «رسل». */
function verbs(word: string): string[] {
  return [word, word.replace(/^[وفل](?=\p{L}{4})/u, '')].flatMap((bare) => {
    const now = /^س?[انيت](\p{L}{2,})$/u.exec(bare)?.[1];
    const then = /^ا?(\p{L}{3,}?)(?:نا|ت|وا)$/u.exec(bare)?.[1];
    return [now, now?.replace(/(?:ها|هم|ه|وا|ون|ين)$/u, ''), then].flatMap((v) => (v && v.length >= 2 ? [v] : []));
  });
}

/** What an Arabic verb's doing is called, by the forms a verb takes: «رسل» is «إرسال»، «عدل» «تعديل»، «راجع» «مراجعة»، «ستخدم» «استخدام». */
function doings(verb: string): string[] {
  const [a, b, c, d] = [...verb];
  if (verb.length === 2) return [verb, `ا${a}${b}ا${b}`];
  if (verb.length === 3) {
    const last = /[ايو]/u.test(c!);
    if (/[ايو]/u.test(b!)) return [`ا${a}ا${c}ه`, `${a}و${c}`, `${a}ي${c}`, `${a}يا${c}ه`, `${a}يا${c}`];
    return last
      ? [`ت${a}${b}يه`, `ا${a}${b}اء`, `${a}${b}اء`, `${a}${b}ي`, `${a}${b}ايه`]
      : [`ت${a}${b}ي${c}`, `ا${a}${b}ا${c}`, verb, `${verb}ه`, `${a}${b}ا${c}`, `${a}${b}ا${c}ه`, `${a}${b}و${c}`];
  }
  if (verb.length === 4) {
    if (b === 'ا') return [`م${verb}ه`, `${a}${c}ا${d}`];
    if (a === 'ت') return [verb];
    if (b === 'ت') return [`ا${a}ت${c}ا${/[ايو]/u.test(d!) ? 'ء' : d}`];
    if (a === 'ن') return [`ان${b}${c}ا${d}`];
    return [`${verb}ه`];
  }
  if (verb.startsWith('ست')) return /[ايو]/u.test(verb[3]!) ? [`است${verb[2]}ا${verb.slice(4)}ه`] : [`است${verb.slice(2, -1)}ا${verb.at(-1)}`];
  return [verb];
}

/** The words some texts hold, in every form they are known by. */
function known(texts: readonly string[]): Set<string> {
  const all = new Set<string>();
  for (const { text: w } of texts.flatMap(wordsOf)) {
    if (!ARABIC.test(w)) for (const f of named(w)) all.add(f);
    else {
      for (const f of joined(w)) all.add(f);
      for (const v of verbs(w)) for (const f of [`+${v}`, ...doings(v)]) all.add(f);
    }
  }
  return all;
}

/**
 * Whether a word is one of those. An Arabic verb is matched by its verb, or by what its doing is called; not where its
 * root begins with an alef or has a weak middle, so that «تامر» and «يزيد», who are people, are not «أمر» and «زيد».
 */
function isIn(word: string, all: ReadonlySet<string>): boolean {
  if (!ARABIC.test(word)) return named(word).some((f) => all.has(f));
  if (joined(word).some((f) => all.has(f))) return true;
  return /^س?[يت]/u.test(word) && verbs(word).some((v) => all.has(`+${v}`) || (/^[^ا][^ايو]/u.test(v) && doings(v).some((d) => all.has(d))));
}

const PLAIN = new Set([...PLAIN_EN.split(' '), ...PLAIN_AR.split(' ').map(foldWord)]);
/** A plain word; and a figure, which is held to the quotes by a check of its own, or one letter. */
const saysNothing = (word: string): boolean => /^(?:.|\p{N}+)$/u.test(word) ? !/\p{Extended_Pictographic}/u.test(word) : (ARABIC.test(word) ? joined(word) : forms(word)).some((f) => PLAIN.has(f));

/** The words of a text that some others do not hold, but for those that say nothing. */
export function wordsBeyond(text: string, others: readonly string[]): string[] {
  const own = known(others);
  return [...new Set(wordsOf(text).map((w) => w.text))].filter((w) => !saysNothing(w) && !isIn(w, own));
}

/** The part of a text that holds any of some words, from the first sentence that does to the last, and which of them it holds. Null when it holds none. */
export function partHolding(text: string, words: readonly string[]): { start: number; end: number; words: string[] } | null {
  const sentences = [...text.matchAll(/\S[^\n]*?(?:[.!?؟…]+(?=\s|$)|(?=\n|$))/gu)].map((s) => ({ start: s.index, end: s.index + s[0].length, holds: known([s[0]]) }));
  const held = sentences.filter((s) => words.some((w) => isIn(w, s.holds)));
  if (held.length === 0) return null;
  return { start: held[0]!.start, end: held.at(-1)!.end, words: words.filter((w) => held.some((s) => isIn(w, s.holds))) };
}
