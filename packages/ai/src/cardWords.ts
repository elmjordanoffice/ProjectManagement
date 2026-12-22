/**
 * Where the words of a card come from (docs/conversation.md section 12.2). What Deputy writes on a card, its title,
 * its question, what was chosen and why, may hold two kinds of words and no other: those of the messages the card
 * rests on, which its readers are shown and which take it with them when they go; and Deputy's own, the grammar and
 * the plain words of the lists below, the plain ones only while no other message says them. So no word of a message
 * can stand on a card that does not name it, however plain: "she was moved" is told in three words of everyone's.
 *
 * Words are compared folded, and a word is the same in another form: "list" and "lists", "redraw" and "redrawing",
 * and in Arabic, whose titles name the doing, a verb and its noun: «سأرسل» and «إرسال». Some of those are guesses, and
 * a guess can fall on a name: «إسلام» is what doing «سأسلم» would be called, and "Said" is a man as well as a verb. So
 * a word is never settled by the card's own messages alone. **It belongs to the text that holds it most nearly**: as
 * it is written, before in another form, before by a guess. Where another message holds a word more nearly than the
 * card's own do, it is that message's, whatever the word is and whoever's name it is.
 */
import { fold } from '@almodeer/domain';

/**
 * The grammar of English: who, what, when and how things hang together, which says nothing by itself. These words are
 * nobody's, whoever used them.
 */
const GRAMMAR_EN =
  'a an the this that these those it its itself they them their he him his she her hers who whom whose which what when where why how whether if then than as because since ' +
  'at by for from in into of on onto out over to up with within without via per through after before during between until about around under against toward towards regarding and or nor but ' +
  'so also too both either each every all any some other others another same own one two three four five six seven eight nine ten once twice first second single ' +
  'here there such rather be is are was were am been being do does did done doing have has had having will would shall should can could may might must let get got';

/**
 * The words Deputy may write of its own in English: the doing of a piece of work, and how a promise, a decision, an
 * answer or a day is spoken of. None that says what became of something or someone, how they are, or who they are to
 * the project: "removed", "late" and "manager" are news when somebody says them, and stand on a card only with who did.
 */
const PLAIN_EN =
  // Doing a piece of work.
  'send sent share write wrote written draft prepare make made create build built add put give gave given take took taken bring brought keep kept set read see seen saw look show shown tell told say ask ' +
  'discuss talk explain finish complete start begin run ran use go come work provide hand find found collect gather list print post present publish report record note follow check arrange organise organize ' +
  'contact try rerun redo deliver delivery deploy deployment push release upload download update review revise edit modify adjust correct fix repair resolve test verify install ' +
  'configure setup schedule book reserve reservation email call message notify inform forward submit design draw translate handle carry perform produce sort need ready ' +
  // Promising, deciding, answering, and what they are of.
  'answer reply respond response agree agreement accept acceptance mention decide decision choose chose chosen choice pick select selection confirm confirmation settle offer promise commit commitment name word reason ' +
  'undertake undertook undertaking volunteer guarantee pledge assume intend intention plan responsible responsibility request approve approval announce announcement declare declaration state statement ' +
  'specify specific define determine conclude conclusion rule happen remain stay describe description indicate express refer relate concern mean include cover apply belong raise reach ' +
  'explicit explicitly clear clearly plain plainly definite definitely firm firmly final finally concrete direct directly formal formally certain exact exactly precise ' +
  'thing piece part item way option alternative question task action activity project system team people person someone everyone anyone nobody writer author speaker speak spoke ' +
  'day date time deadline due timeframe timeline approach method course order format form kind type step matter subject topic detail scope purpose term sentence text wording ' +
  'again back together instead already yet still later earlier next new current following previous soon now ' +
  // Turning a thing round, or saying how much of it: what is said with one of them is news, "without her" and "not yet".
  'not no never without off yes only just very more most less few many much';

/** What may be to be done, and is news once it has been: plain only where it opens a title or a choice, "Remove the old button", and never "after it was removed". */
const TO_DO_EN = 'move change replace remove open close';

/** Those of them that are people's names too. Where a capital opens the sentence, nothing shows which was meant. */
const NAMES_TOO_EN = 'will may day hand saw say read post work call promise order rule still';

/**
 * The same two in Arabic, each word as it is written and without its article. A verb is given by its present, its
 * past, what its doing is called and what is said to be so, and stands in each of its forms: «يحدد»، «ستحدد»، «حددت».
 */
const GRAMMAR_AR =
  'في من إلى على عن مع حتى منذ خلال بين بعد قبل عند لدى حول ضمن عبر نحو ثم أو أم و أن إن لأن لكن بل كما مثل كي لكي إذا إذن لو ما قد لقد سوف هل كيف متى أين لماذا ماذا كم أي أية بأي لأي سبب ' +
  'أن أنه أنها أنهم إنه إنها لأنه لأنها بأن بأنه بأنها هذا هذه ذلك بذلك لذلك تلك هؤلاء الذي التي الذين هو هي هم هن هما به بها فيه فيها منه منها عنه عنها عليه عليها إليه إليها له لها لهم معه معها ' +
  'كل بعض جميع كلا كلتا أحد إحدى آخر أخرى نفس نفسه نفسها ذات أول أولى ثان ثاني ثانية أيضا معا مرة مرتين واحد واحدة اثنان اثنين ثلاثة أربعة خمسة هنا هناك ' +
  'كان كانت يكون تكون سيكون ستكون يجري تجري يجرى تجرى جرى يمكن يلزم ينبغي بشكل بصورة وفق وفقا حسب بحسب بناء تجاه بشأن بخصوص فور بدل بدلا عوضا نيابة';
const PLAIN_AR =
  'مباشرة صراحة تحديدا ردا جوابا استجابة جاء جاءت نظر إحضار إيجاد عمل قيام إتمام تأكد تحقق إجراء إجراءات خطوة خطوات مهمة مهام مشروع نظام فريق شخص أشخاص متحدث متحدثة كاتب كاتبة مسؤولية مسئولية ' +
  'شيء أمر مسألة موضوع نقاش قطعة جزء بند خيار خيارات خيارين بديل بدائل قرار سؤال جواب رسالة عبارة جملة كلام كلمة كلمات صيغة طريقة أسلوب آلية وسيلة نطاق غرض هدف تفاصيل تفصيل ' +
  'يوم موعد تاريخ وقت مدة مهلة فترة أجل حين ترتيب نوع وضوح صريح صريحة واضح واضحة نهائي نهائية حاسم حاسمة قاطع قاطعة مباشر معين معينة رسمي رسمية جديد جديدة حالي حالية لاحق لاحقة سابق سابقة تال تالي تالية كامل كاملة جاهز جاهزة ' +
  'لا لم لن ليس ليست غير سوى إلا دون بدون فقط الآن جدا أكثر أقل كثير قليل نعم';
const PLAIN_VERBS_AR =
  // Promising, deciding, answering.
  'يلتزم/التزم/التزام/ملتزم يتعهد/تعهد/تعهد/متعهد يعد/وعد/وعد يتكفل/تكفل/تكفل/متكفل يتحمل/تحمل/تحمل يتطوع/تطوع/تطوع/متطوع يقبل/قبل/قبول/مقبول يوافق/وافق/موافقة/موافق يتولى/تولى/تولي ' +
  'يتفق/اتفق/اتفاق/متفق يؤكد/أكد/تأكيد/مؤكد يعلن/أعلن/إعلان/معلن يصرح/صرح/تصريح ينص/نص/نص يشير/أشار/إشارة يذكر/ذكر/ذكر/مذكور يوضح/أوضح/توضيح/موضح يحدد/حدد/تحديد/محدد ' +
  'يحسم/حسم/حسم/محسوم يقرر/قرر/قرار/مقرر يتقرر/تقرر/قرار يعتمد/اعتمد/اعتماد/معتمد يختار/اختار/اختيار يطلب/طلب/طلب/مطلوب يسأل/سأل/سؤال يجيب/أجاب/إجابة يرد/رد/رد يستجيب/استجاب/استجابة يقول/قال/قول ' +
  'يخبر/أخبر/إخبار يبلغ/أبلغ/إبلاغ يفيد/أفاد/إفادة يعبر/عبر/تعبير يعني/عنى/معنى يتضمن/تضمن/تضمن يشمل/شمل/شمول يتعلق/تعلق/تعلق/متعلق يخص/خص/خصوص/خاص يدل/دل/دلالة يطرح/طرح/طرح/مطروح يناقش/ناقش/مناقشة ' +
  // Doing a piece of work.
  'يبدأ/بدأ/بدء ينهي/أنهى/إنهاء يكمل/أكمل/إكمال يستكمل/استكمل/استكمال يتم/تم/إتمام ينجز/أنجز/إنجاز ينفذ/نفذ/تنفيذ يقوم/قام/قيام يعمل/عمل/عمل يستخدم/استخدم/استخدام/مستخدم ' +
  'يعطي/أعطى/إعطاء يضع/وضع/وضع يأخذ/أخذ/أخذ يرسل/أرسل/إرسال/مرسل يكتب/كتب/كتابة/مكتوب يعد/أعد/إعداد يصوغ/صاغ/صياغة يجهز/جهز/تجهيز يحضر/حضر/تحضير ينشئ/أنشأ/إنشاء يبني/بنى/بناء يضيف/أضاف/إضافة ' +
  'يقدم/قدم/تقديم يسلم/سلم/تسليم يستلم/استلم/استلام يحفظ/حفظ/حفظ يضبط/ضبط/ضبط يقرأ/قرأ/قراءة يعرض/عرض/عرض يظهر/أظهر/إظهار يشرح/شرح/شرح يوفر/وفر/توفير يجمع/جمع/جمع يطبع/طبع/طباعة ينشر/نشر/نشر ' +
  'يسجل/سجل/تسجيل يتابع/تابع/متابعة يتحقق/تحقق/تحقق يعيد/أعاد/إعادة يشارك/شارك/مشاركة ينسق/نسق/تنسيق يتواصل/تواصل/تواصل يراجع/راجع/مراجعة يعدل/عدل/تعديل يصحح/صحح/تصحيح يصلح/أصلح/إصلاح ' +
  'يعالج/عالج/معالجة يحل/حل/حل يحدث/حدث/تحديث يرفع/رفع/رفع يشغل/شغل/تشغيل يختبر/اختبر/اختبار يفحص/فحص/فحص يثبت/ثبت/تثبيت يبقى/بقي/بقاء يحجز/حجز/حجز يتصل/اتصل/اتصال يترجم/ترجم/ترجمة يرتب/رتب/ترتيب ينظم/نظم/تنظيم يبعث/بعث/بعث';

/** «إزالة الزر القديم» the same, and not «بعد إزالته». */
const TO_DO_AR = 'نقل تغيير استبدال إزالة حذف فتح إغلاق';

/** Those of the Arabic that are people's names too. «متى» is one only where it does not open the question. */
const NAMES_TOO_AR = 'ثاني تسليم اعتماد وعد معين معينة كامل كاملة كاتب نقاش نظام متى سلم يسلم رفعت عدل رسمي رسمية مقبول سابق لاحق مباشر حاسم';

/** A word of a text, folded, and where it stands. A picture says something too: a hospital is one. */
export interface Word {
  text: string;
  /** As it is written. */
  raw: string;
  start: number;
  end: number;
  /** Whether it opens a sentence, where English gives any word a capital. */
  opens: boolean;
}
const WORD = /\p{L}+n['‘’ʼ]t(?!\p{L})|[\p{L}\p{N}][\p{L}\p{N}\p{M}\p{Cf}ـ]*|\p{Extended_Pictographic}/giu;
const OPENS = /(?:^|[.!?؟:…\n]|(?:^|\s)[-–—•*])[\s\p{Pi}\p{Ps}"'«‘’]*$/u;
/** What stands right before a place in a text, the text's own start included. */
const before = (text: string, at: number) => (at > 8 ? 'x' : '') + text.slice(Math.max(0, at - 8), at);
/** What English writes short: "we'll" is "we", not "well"; and "won't" says "not". */
const SHORTENED = /(?<=\p{L})['‘’ʼ](?:s|ll|re|ve|d|m)(?!\p{L})/giu;
const NOT = /^(?:do|does|did|is|are|was|were|has|have|had|wo|would|should|could|must|need|ca)n['‘’ʼ]t$/iu;

const digits = (word: string) => word.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
/** Folded as the search folds, but that «ى» stays itself: «على» is a word everyone uses, and «علي» a man's name. */
const foldWord = (word: string) => digits(fold(word.replace(/ى/g, '\uE000')).replace(/[\p{M}\p{Cf}]/gu, '')).replace(/\uE000/g, 'ى');
/** As it is written, but for the marks above and below the letters and the alef that only ends «يومًا»: so that «آية», «علا» and «جمعة» are nobody's «أية», «على» and «جمع». */
const asWritten = (word: string) => digits(word.normalize('NFC').replace(/\u064Bا|ا\u064B/g, '').replace(/[\p{M}\p{Cf}ـ]/gu, ''));
/** The same with its hamzas left off, as many people type. */
const noHamza = (word: string) => word.replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');

const strict = (list: string) => list.split(' ').map(asWritten);
const NAMES_TOO = new Set([...NAMES_TOO_EN.split(' '), ...strict(NAMES_TOO_AR)]);
const arabic = (words: readonly string[]) => words.flatMap((w) => [w, noHamza(w)]);
const GRAMMAR = new Set([...GRAMMAR_EN.split(' '), ...arabic(strict(GRAMMAR_AR))]);
const PLAIN = new Set([
  ...PLAIN_EN.split(' '),
  ...arabic([
    ...strict(PLAIN_AR),
    ...PLAIN_VERBS_AR.split(' ').flatMap((v) => {
      const [now, then, doing, done] = strict(v.replaceAll('/', ' '));
      // «يُجاب» and «أُجيب» beside «يجيب» and «أجاب», and «توضع» beside «تضع»: the one it is done by is left out.
      const [isDone, wasDone] = [then!.startsWith('و') ? `و${now!.slice(1)}` : now!.slice(1).replace(/[يو](?=\p{L}$)/u, 'ا'), then!.replace(/ا(?=\p{L}$)/u, 'ي')];
      return [...['ي', 'ت', 'سي', 'ست'].flatMap((p) => [p + now!.slice(1), p + isDone]), then!, wasDone, `${then!.replace(/ى$/u, '')}ت`, `${wasDone}ت`, doing!, ...(done ? [done, `${done}ة`] : [])];
    }),
  ]),
]);
const TO_DO = new Set([...TO_DO_EN.split(' '), ...arabic(strict(TO_DO_AR))]);
const GRAMMAR_FOLDED = new Set([...GRAMMAR].map(foldWord));
const PLAIN_FOLDED = new Set([...PLAIN].map(foldWord));

function wordsOf(text: string): Word[] {
  const read = text.replace(SHORTENED, (s) => ' '.repeat(s.length));
  return [...read.matchAll(WORD)].map((m) => ({ text: NOT.test(m[0]) ? 'not' : foldWord(m[0]), raw: m[0], start: m.index, end: m.index + m[0].length, opens: OPENS.test(before(text, m.index)) }));
}

const ARABIC = /^\p{Script=Arabic}+$/u;
const isArabic = (w: Word) => ARABIC.test(w.text);
const hasCapital = (w: Word) => /^\p{Lu}/u.test(w.raw);

/** An English word and what it may be a form of: "tests" is "test", "creating" is "create". A form keeps three letters, and is a whole word: "same" is no "Sam". */
function forms(word: string): string[] {
  const cut = (ending: RegExp, ...put: string[]) => (ending.test(word) ? put.map((p) => word.replace(ending, p)) : []);
  const found = [...cut(/ie[sd]$/u, 'y'), ...cut(/(?<=[^s])s$/u, ''), ...cut(/(?<=e)[sd]$/u, ''), ...cut(/e[sd]$/u, ''), ...cut(/ings?$/u, '', 'e')];
  return [word, ...found, ...found.map((f) => f.replace(/([^aeiou])\1$/u, '$1'))].filter((f) => f === word || f.length >= 3);
}
/** The same for a word two texts are compared by, where the doing may be named: "migration" is "migrate", "deployment" is "deploy", "renewal" is "renew". */
const named = (word: string): string[] =>
  forms(word).flatMap((f) => [
    f, ...[/(?<=...)ment$/u, /(?<=....)ation$/u, /(?<=.....)ion$/u, /(?<=....)al$/u, /(?<=....)ure$/u].filter((e) => e.test(f)).flatMap((e) => [f.replace(e, ''), f.replace(e, 'e')]),
  ]);

/** An Arabic word as it is written, and without a letter joined in front of it: «والقائمة»، «للقائمة» are «القائمة», and «لإسلام» is «إسلام». `left`: the fewest letters it is left with, since «وسام» may be no «سام». */
function whole(word: string, left: number): string[] {
  const found = [word];
  for (const w of [word, word.replace(/^[وف]/u, '')]) {
    if (/^لل/u.test(w)) found.push(w.replace(/^لل/u, 'ال'), w.replace(/^لل/u, 'ل'));
    for (const bare of [w, w.replace(/^[بكل]/u, '')]) if (/^ال\p{L}{2}/u.test(bare) || bare.length >= left) found.push(bare);
  }
  return found;
}

/** An Arabic word as it is, and without what is joined to it: «القائمة»، «قائمتها»، «قائمتكم» and «قوائم» but for the last are «قائمة». */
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
  add(/(?:كما|كم|كن|نا|ك)$/u, '', 4);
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
    // «سآخذ» is of «أخذ», whose alef and that of "I" are written as one.
    const mine = /^س?(ا\p{L}{2})(?:ها|هم|ه)?$/u.exec(bare)?.[1];
    return [now, now?.replace(/(?:ها|هم|ه|وا|ون|ين)$/u, ''), then, mine].flatMap((v) => (v && v.length >= 2 ? [v] : []));
  });
}

/** What an Arabic verb's doing is called, by the forms a verb takes: «رسل» is «إرسال»، «عدل» «تعديل»، «راجع» «مراجعة»، «ستخدم» «استخدام». */
function doings(verb: string): string[] {
  const [a, b, c, d] = [...verb];
  // «أصل» is of «وصل», which its present writes without the first letter.
  if (verb.length === 2) return [verb, `ا${a}${b}ا${b}`, `و${a}و${b}`, `اي${a}ا${b}`];
  if (verb.length === 3) {
    const last = /[ايو]/u.test(c!);
    if (/[ايو]/u.test(b!)) return [`ا${a}ا${c}ه`, `${a}و${c}`, `${a}ي${c}`, `${a}يا${c}ه`, `${a}يا${c}`, `ت${verb.slice(0, 2)}ي${c}`];
    return last
      ? [`ت${a}${b}يه`, `ا${a}${b}اء`, `${a}${b}اء`, `${a}${b}ي`, `${a}${b}ايه`]
      : [`ت${a}${b}ي${c}`, `ت${verb}ه`, `ا${a}${b}ا${c}`, verb, `${verb}ه`, `${a}${b}ا${c}`, `${a}${b}ا${c}ه`, `${a}${b}و${c}`];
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
/** What is said to have been done to a thing, or to be so: «نعتمد» gives «معتمد», and «نكتب» «مكتوب». */
const doneTo = (verb: string): string[] => (verb.length < 3 ? [] : [`م${verb}`, ...(verb.length === 3 ? [`م${verb.slice(0, 2)}و${verb[2]}`] : [])]);

// ---------------------------------------------------------------------------------------------
// A name written in the other alphabet.

/** How each Arabic letter is heard in Latin ones, where people write some of them in two ways. The vowels, and «ع» and the hamza, are not: "Kamal" and "Kamel" are both «كمال» and «كامل». */
const SOUNDS: Record<string, string> = {
  ب: 'b', ت: 't', ط: 't', ث: '[ts]', ج: 'j', ح: 'h', ه: 'h', خ: 'x', د: 'd', ض: '[dz]', ذ: '[dz]', ظ: '[dz]', ر: 'r', ز: 'z', س: 's', ص: 's', ش: 'c', غ: '[gj]', ف: 'f', ق: '[kj]', ك: 'k', ل: 'l', م: 'm', ن: 'n',
};
/** An Arabic word as its Latin spellings are heard: «صلاح» is "Salah", whose last letter is heard in some spellings and not in others. */
function heardAs(word: string): string {
  const letters = [...word].filter((l, i) => l !== word[i - 1]);
  return letters.map((l, i) => (i === 0 && l === 'و' ? 'w' : i === 0 && l === 'ي' ? 'y' : i > 0 && i === letters.length - 1 && /[هح]/u.test(l) ? 'h?' : (SOUNDS[l] ?? ''))).join('');
}
/** A Latin word without its vowels, a "w" and a "y" but the first among them, each sound in one letter. */
const heard = (word: string) =>
  word
    .replace(/kh/g, 'x').replace(/sh|ch/g, '*').replace(/gh/g, '%').replace(/[td]h/g, (s) => s[0]!).replace(/ph|v/g, 'f').replace(/[cq]/g, 'k').replace(/g/g, 'j').replace(/p/g, 'b')
    .replace(/\*/g, 'c').replace(/%/g, 'g').replace(/([a-z])\1/g, '$1').replace(/(?<=.)[wy]/g, '').replace(/[aeiou]/g, '');
/** The Latin spellings an Arabic word may be, with what is joined in front of it or without: «لكمال» is "Kamal" too. */
const spellings = (w: Word): RegExp[] => [...new Set(whole(w.text, 2).map(heardAs))].flatMap((sounds) => (sounds.replace(/\?/g, '') === '' ? [] : [new RegExp(`^${sounds}$`)]));

interface Sounds {
  latin: string[];
  arabic: RegExp[];
}
const soundsOf = (words: readonly Word[]): Sounds => ({ latin: [...new Set(words.filter((w) => !isArabic(w)).map((w) => heard(w.text)))], arabic: words.filter(isArabic).flatMap(spellings) });
/** Whether a word may be one of some names in the other alphabet: "Yousef" is «يوسف», and "Kamal" «كمال». */
const isHeard = (w: Word, names: Sounds): boolean =>
  isArabic(w) ? names.latin.length > 0 && spellings(w).some((name) => names.latin.some((l) => name.test(l))) : names.arabic.some((name) => name.test(heard(w.text)));

// ---------------------------------------------------------------------------------------------
// How nearly a text holds a word.

/** 5: as it is written, its capital included. 4: as it is written. 3: as a name in the other alphabet. 2: in another form. 1: by a guess of what a verb's doing is called. 0: not at all. */
export type Nearness = 0 | 1 | 2 | 3 | 4 | 5;

/** What some texts hold, and the names of the people beside them. */
export class Holding {
  readonly words: Word[];
  /** The people, and the words that may be a name, as they are heard in the other alphabet. */
  private readonly people: Sounds;
  private readonly said: Sounds;
  /** The words as they are written; for another message the shortest too without what is joined in front, since taking a word for its own costs little. */
  private readonly ours = new Map<string, Word[]>();
  private readonly theirs = new Map<string, Word[]>();
  private readonly forms = new Set<string>();
  private readonly guesses = new Set<string>();

  constructor(texts: readonly string[], names: readonly string[] = []) {
    const [said, people] = [texts.flatMap(wordsOf), names.flatMap(wordsOf)];
    this.people = soundsOf(people);
    this.said = soundsOf(said.filter(mayBeName));
    this.words = [...said, ...people];
    for (const w of this.words) {
      for (const [as, left] of [[this.ours, 4], [this.theirs, 3]] as const) for (const k of isArabic(w) ? whole(w.text, left) : [w.text]) as.set(k, [...(as.get(k) ?? []), w]);
      if (!isArabic(w)) for (const f of named(w.text)) this.forms.add(f);
      else {
        for (const bare of [w.text, foldWord(asWritten(w.raw))]) for (const f of joined(bare)) this.forms.add(f);
        for (const v of verbs(w.text)) for (const f of [`+${v}`, ...doings(v), ...doneTo(v)]) this.guesses.add(f);
      }
    }
  }

  private written(w: Word, ours: boolean): Word[] {
    return (isArabic(w) ? whole(w.text, ours ? 4 : 3) : [w.text]).flatMap((k) => (ours ? this.ours : this.theirs).get(k) ?? []);
  }
  private heard(w: Word): boolean {
    return isHeard(w, this.people) || ((isArabic(w) || hasCapital(w)) && isHeard(w, this.said));
  }

  /**
   * How nearly a word of Deputy's is held here. English shows a name by its capital: written with one where nothing
   * calls for it, a word is a name, which `ours`, the card's own messages, hold only with a capital too, while another
   * message may have typed it without. An Arabic verb is matched by its verb, or by what its doing is called; not where
   * its root begins with an alef or has a weak middle, so that «تامر» and «يزيد», who are people, are not «أمر» and «زيد».
   */
  nearness(w: Word, ours: boolean): Nearness {
    const same = this.written(w, ours);
    if (!isArabic(w)) {
      const held = named(w.text).some((f) => this.forms.has(f));
      if (!hasCapital(w)) return held ? 4 : this.heard(w) ? 3 : 0;
      if (same.some(hasCapital)) return 5;
      if (same.length > 0 && !w.opens && !ours) return 4;
      return this.heard(w) ? 3 : held ? 2 : 0;
    }
    if (same.length > 0) return 4;
    if (this.heard(w)) return 3;
    const forms = [w.text, foldWord(asWritten(w.raw))].flatMap(joined);
    if (forms.some((f) => this.forms.has(f))) return 2;
    if (forms.some((f) => this.guesses.has(f))) return 1;
    return /^س?[يت]/u.test(w.text) && verbs(w.text).some((v) => this.guesses.has(`+${v}`) || (/^[^ا](?:[^ايو]|ا\p{L}{2}$)/u.test(v) && doings(v).some((d) => this.forms.has(d)))) ? 1 : 0;
  }

  /** How nearly a plain word of Deputy's is somebody's name here: 0 where it is only the word. */
  namesBy(w: Word): Nearness {
    const same = this.written(w, false);
    if (isArabic(w)) return same.length > 0 ? 4 : NAMES_TOO.has(asWritten(w.raw)) || this.heard(w) ? this.nearness(w, false) : 0;
    if (same.some((s) => hasCapital(s) && (!s.opens || NAMES_TOO.has(w.text)))) return 5;
    return (!w.opens || NAMES_TOO.has(w.text)) && this.heard(w) ? 3 : 0;
  }
}

/** What a word of Deputy's says by itself: nothing, as `grammar` or as `plain` words of work and of promises; or something (`by` null). `name`: it may be somebody's name too. */
function saysOf(w: Word): { by: 'grammar' | 'plain' | null; name: boolean } {
  // A figure is held to the quotes by a check of its own, and one letter says nothing.
  if (/^(?:.|\p{N}+)$/u.test(w.text)) return { by: /\p{Extended_Pictographic}/u.test(w.text) ? null : 'grammar', name: false };
  const of = (words: readonly string[], grammar = GRAMMAR, plain = PLAIN) => (words.some((f) => grammar.has(f)) ? 'grammar' : words.some((f) => plain.has(f)) ? 'plain' : null);
  const written = asWritten(w.raw);
  if (w.opens && TO_DO.has(isArabic(w) ? written : w.text)) return { by: 'plain', name: false };
  if (!isArabic(w)) return { by: of(forms(w.text)), name: hasCapital(w) };
  for (const word of [written, written.replace(/^[وف]?(?:[بك]?ال|لل)/u, '')]) {
    const by = of([word]);
    if (by) return { by, name: NAMES_TOO.has(word) && !(word === asWritten('متى') && w.opens) };
  }
  const by = of([written.replace(/^[وفبلك](?=\p{L}{2})/u, '')]) ?? of(joined(w.text), GRAMMAR_FOLDED, PLAIN_FOLDED);
  return { by, name: true };
}
/** Whether a word somebody wrote may be a name: one that says something, or a plain one that people are called by, which English gives a capital then. */
function mayBeName(w: Word): boolean {
  const { by } = saysOf(w);
  return by === null || (isArabic(w) ? NAMES_TOO.has(asWritten(w.raw)) : hasCapital(w) && (!w.opens || NAMES_TOO.has(w.text)));
}

/** Where a word of Deputy's comes from: the card's own messages or no one's (`own`), another message by its place in the list, or nowhere. */
export type Origin = 'own' | 'nowhere' | { from: number[] };

/** What hangs a reason on something else, or turns it round: after one of these, to the end of its clause, one plain word is news. */
const HANGS = new Set([
  ...'because since after before until while once if unless when whether although though despite instead without not no never nobody'.split(' '),
  ...arabic(strict('لأن لأنه لأنها لأنهم بعد بعدما قبل منذ حتى حين عندما بينما إذا لو سبب بسبب بدل بدلا عوضا نيابة رغم لكن دون بدون غير لا لم لن ليس ليست')),
]);
/** The words of a text that stand in such a clause. */
function hanging(text: string, words: readonly Word[]): Set<Word> {
  const found = new Set<Word>();
  let on = false;
  words.forEach((w, i) => {
    if (i > 0 && /[.!?؟,،;؛:\n]/u.test(text.slice(words[i - 1]!.end, w.start))) on = false;
    if (on) found.add(w);
    on ||= HANGS.has(isArabic(w) ? asWritten(w.raw) : w.text);
  });
  return found;
}

/**
 * Where the words of a text come from. `own`: what the card rests on; `others`: the other messages Deputy was sent;
 * `away`: the names of people it was told of who are not on the card. A word is the card's own when nothing else holds
 * it more nearly. Of the others, those that hold it most nearly are given.
 *
 * **A plain word is Deputy's own only where no other message holds it.** Where one does, and the card's own do not in
 * any form, it is that message's: two such words tell what neither of them does alone, and nobody can say which two.
 * `why`: of Deputy's reason, which is never recorded and would hardly ever be left by that, a plain word is another
 * message's where that message holds two of them, or one that hangs on something else: "because she asked".
 */
export function originsOf(text: string, own: Holding, others: readonly Holding[], away: Holding, why = false): { word: Word; origin: Origin }[] {
  const words = wordsOf(text);
  const hangs = why ? hanging(text, words) : null;
  const lent = (w: Word) => own.nearness(w, true) === 0 && saysOf(w).by === 'plain';
  const tells = others.map((o) => {
    if (!hangs) return true;
    const held = words.filter((w) => lent(w) && o.nearness(w, false) > 0);
    return new Set(held.map((w) => w.text)).size > 1 || held.some((w) => hangs.has(w));
  });
  return words.map((word) => {
    const at = own.nearness(word, true);
    const { by, name } = saysOf(word);
    if (at >= 4 || (by === 'grammar' && !name)) return { word, origin: 'own' };
    // A word that only sounds like another message's is a name of theirs where the card's own message could be misread for it, and else a word that nobody wrote.
    const near = others.map((o, i) => (by === null || (lent(word) && tells[i]) ? o.nearness(word, false) : name ? o.namesBy(word) : 0)).map((n) => (n === 3 && at === 0 && by === null ? 0 : n));
    const most = Math.max(0, ...near);
    if (most > at) return { word, origin: { from: near.flatMap((n, i) => (n === most ? [i] : [])) } };
    const theirs = by === null ? away.nearness(word, false) : name ? away.namesBy(word) : 0;
    return { word, origin: (at > 0 || by !== null) && theirs < 3 ? 'own' : 'nowhere' };
  });
}

/** How many words of a text say something, for the sentence that says most. */
export const tellingWords = (text: string): number => new Set(wordsOf(text).filter((w) => saysOf(w).by === null).map((w) => w.text)).size;

/**
 * Whether a text says something that another does not: a word that tells, a figure, or a plain word that what was `said`
 * holds. "Book the hall" says something beside "Send the plan", and "Share what was asked for" nothing.
 */
export function saysBeside(text: string, other: string, said: string): boolean {
  const [theirs, quoted] = [new Holding([other]), new Holding([said])];
  return wordsOf(text).some((w) => {
    const { by } = saysOf(w);
    return theirs.nearness(w, true) === 0 && (by === null || /^\p{N}+$/u.test(w.text) || (by === 'plain' && quoted.nearness(w, true) > 0));
  });
}

/**
 * The part of a text that some words of Deputy's were taken from, from the first sentence that holds one to the last,
 * and each of those words as the text writes it: without its capital where Deputy wrote it so, since it is then no name.
 * Null when it holds none.
 */
export function partHolding(text: string, words: readonly Word[]): { start: number; end: number; took: string[] } | null {
  const sentences = [...text.matchAll(/\S[^\n]*?(?:[.!?؟…]+(?=\s|$)|(?=\n|$))/gu)].map((s) => ({ start: s.index, end: s.index + s[0].length }));
  const holds = wordsOf(text).map((w) => ({ w, holding: new Holding([w.raw]) }));
  const took = words.flatMap((word) => {
    const near = holds.map(({ w, holding }) => ({ w, n: holding.nearness(word, false) })).sort((a, b) => b.n - a.n || a.w.start - b.w.start)[0];
    return near && near.n > 0 ? [{ ...near.w, raw: isArabic(word) || hasCapital(word) ? near.w.raw : near.w.raw.toLowerCase() }] : [];
  });
  const held = sentences.filter((s) => took.some((w) => w.start >= s.start && w.end <= s.end));
  if (held.length === 0) return null;
  return { start: held[0]!.start, end: held.at(-1)!.end, took: [...new Set(took.map((w) => w.raw))] };
}
