/**
 * Where the words of a card come from (docs/conversation.md section 12.2). What Deputy writes on a card, its title,
 * its question, what was chosen and why, may hold two kinds of words and no other: those of the messages the card
 * rests on, which its readers are shown and which take it with them when they go; and the plain words of the lists
 * below, which say nothing of anyone or anything. So no word of a message can stand on a card that does not name it.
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
 * The words Deputy may always write in English: the grammar, the doing of work with nothing said of how it went, and
 * how a promise, a decision, an answer or a day is spoken of. None that says what became of something, or how anyone is.
 */
const PLAIN_EN =
  'a an the this that these those it its itself they them their he him his she her hers who whom whose which what when where why how whether if then than as because since reason ' +
  'at by for from in into of off on onto out over to up with within without via per through after before during between until about around under against toward towards regarding and or nor but not no yes ' +
  'so also too both either each every all any some other others another same own only just very more most less few many much one two three four five six seven eight nine ten once twice first second single ' +
  'now here there again back together instead already yet still such later earlier next new current following previous rather soon ' +
  'be is are was were am been being do does did done doing have has had having will would shall should can could may might must need let get got ' +
  // Doing a piece of work.
  'send sent share write wrote written draft prepare make made create build built add put give gave given take took taken bring brought keep kept set read see seen saw look show shown tell told say ask ' +
  'discuss talk explain finish complete start begin run ran use go come work provide hand find found collect gather list print post present publish report record note follow check arrange organise organize ' +
  'contact try rerun redo deliver delivery deploy deployment push release upload download move change update replace remove review revise edit modify adjust correct fix repair resolve test verify install ' +
  'configure setup schedule book reserve reservation email call message notify inform forward submit design draw translate handle carry perform produce issue open close ready sort ' +
  // Promising, deciding, answering, and what they are of.
  'answer reply respond response agree agreement accept acceptance mention decide decision choose chose chosen choice pick select selection confirm confirmation settle offer promise commit commitment name word ' +
  'undertake undertook undertaking volunteer guarantee pledge assume intend intention plan responsible responsibility owner ownership request approve approval announce announcement declare declaration state statement ' +
  'specify specific define determine conclude conclusion rule happen remain stay describe description indicate express refer relate concern mean include cover apply belong raise reach ' +
  'explicit explicitly clear clearly plain plainly definite definitely firm firmly final finally concrete direct directly formal formally certain exact exactly precise ' +
  'thing piece part item way option alternative question task action activity project system team people person someone everyone anyone nobody colleague manager party side writer author speaker speak spoke ' +
  'day date time deadline due timeframe timeline approach method course order format form kind type step matter subject topic detail scope purpose term sentence text wording';

/** Those of them that are people's names too. Where a capital opens the sentence, nothing shows which was meant. */
const NAMES_TOO_EN = 'will may day hand saw say read post work call promise order rule still close';

/**
 * The same in Arabic, each as it is written and without its article. A verb is given by its present, its past, what
 * its doing is called and what is said to be so, and stands in each of its forms: «يحدد»، «ستحدد»، «حددت».
 */
const PLAIN_AR =
  'في من إلى على عن مع حتى منذ خلال بين بعد قبل عند لدى حول دون بدون ضمن عبر نحو ثم أو أم و أن إن لأن لكن بل كما مثل كي لكي إذا إذن لو لا لم لن ما ليس ليست غير سوى إلا قد لقد سوف هل كيف متى أين لماذا ماذا كم أي أية سبب ' +
  'أن أنه أنها أنهم إنه إنها لأنه لأنها بأن بأنه بأنها هذا هذه ذلك بذلك لذلك تلك هؤلاء الذي التي الذين هو هي هم هن هما به بها فيه فيها منه منها عنه عنها عليه عليها إليه إليها له لها لهم معه معها ' +
  'كل بعض جميع كلا كلتا أحد إحدى آخر أخرى نفس نفسه نفسها ذات أول أولى ثان ثاني ثانية أيضا فقط معا مرة مرتين واحد واحدة اثنان اثنين ثلاثة أربعة خمسة الآن هنا هناك جدا أكثر أقل كثير قليل ' +
  'كان كانت يكون تكون سيكون ستكون يجري تجري جرى يمكن يلزم ينبغي بشكل بصورة وفق وفقا حسب بحسب بناء تجاه بشأن بخصوص لدى فور مباشرة صراحة تحديدا ردا جوابا استجابة بدل بدلا عوضا نيابة ' +
  'جاء جاءت نظر إحضار إيجاد عمل قيام إتمام انتهاء تأكد تحقق إجراء إجراءات خطوة خطوات مهمة مهام مشروع نظام فريق شخص أشخاص زميل زميلة مدير مديرة طرف طرفان طرفين أطراف جهة جهات متحدث متحدثة كاتب كاتبة صاحب صاحبة مسؤول مسؤولة مسؤولية مسئولية ' +
  'شيء أمر مسألة موضوع نقاش قطعة جزء بند خيار خيارات خيارين بديل بدائل قرار سؤال جواب رسالة عبارة جملة كلام كلمة كلمات صيغة طريقة أسلوب آلية وسيلة نطاق غرض هدف تفاصيل تفصيل ' +
  'يوم موعد تاريخ وقت مدة مهلة فترة أجل حين ترتيب نوع وضوح صريح صريحة واضح واضحة نهائي نهائية حاسم حاسمة قاطع قاطعة مباشر معين معينة رسمي رسمية جديد جديدة حالي حالية لاحق لاحقة سابق سابقة تال تالي تالية كامل كاملة جاهز جاهزة مفتوح مفتوحة';
const PLAIN_VERBS_AR =
  // Promising, deciding, answering.
  'يلتزم/التزم/التزام/ملتزم يتعهد/تعهد/تعهد/متعهد يعد/وعد/وعد يتكفل/تكفل/تكفل/متكفل يتحمل/تحمل/تحمل يتطوع/تطوع/تطوع/متطوع يقبل/قبل/قبول/مقبول يوافق/وافق/موافقة/موافق يتولى/تولى/تولي ' +
  'يتفق/اتفق/اتفاق/متفق يؤكد/أكد/تأكيد/مؤكد يعلن/أعلن/إعلان/معلن يصرح/صرح/تصريح ينص/نص/نص يشير/أشار/إشارة يذكر/ذكر/ذكر/مذكور يوضح/أوضح/توضيح/موضح يحدد/حدد/تحديد/محدد ' +
  'يحسم/حسم/حسم/محسوم يقرر/قرر/قرار/مقرر يتقرر/تقرر/قرار يعتمد/اعتمد/اعتماد/معتمد يختار/اختار/اختيار يطلب/طلب/طلب/مطلوب يسأل/سأل/سؤال يجيب/أجاب/إجابة يرد/رد/رد يستجيب/استجاب/استجابة يقول/قال/قول ' +
  'يخبر/أخبر/إخبار يبلغ/أبلغ/إبلاغ يفيد/أفاد/إفادة يعبر/عبر/تعبير يعني/عنى/معنى يتضمن/تضمن/تضمن يشمل/شمل/شمول يتعلق/تعلق/تعلق/متعلق يخص/خص/خصوص/خاص يدل/دل/دلالة يطرح/طرح/طرح/مطروح يناقش/ناقش/مناقشة ' +
  // Doing a piece of work.
  'يبدأ/بدأ/بدء ينهي/أنهى/إنهاء ينتهي/انتهى/انتهاء يكمل/أكمل/إكمال يستكمل/استكمل/استكمال يتم/تم/إتمام ينجز/أنجز/إنجاز ينفذ/نفذ/تنفيذ يقوم/قام/قيام يعمل/عمل/عمل يستخدم/استخدم/استخدام/مستخدم ' +
  'يعطي/أعطى/إعطاء يضع/وضع/وضع يأخذ/أخذ/أخذ يرسل/أرسل/إرسال/مرسل يكتب/كتب/كتابة/مكتوب يعد/أعد/إعداد يصوغ/صاغ/صياغة يجهز/جهز/تجهيز يحضر/حضر/تحضير ينشئ/أنشأ/إنشاء يبني/بنى/بناء يضيف/أضاف/إضافة ' +
  'يقدم/قدم/تقديم يسلم/سلم/تسليم يستلم/استلم/استلام يحفظ/حفظ/حفظ يضبط/ضبط/ضبط يقرأ/قرأ/قراءة يعرض/عرض/عرض يظهر/أظهر/إظهار يشرح/شرح/شرح يوفر/وفر/توفير يجمع/جمع/جمع يطبع/طبع/طباعة ينشر/نشر/نشر ' +
  'يسجل/سجل/تسجيل يتابع/تابع/متابعة يتحقق/تحقق/تحقق يعيد/أعاد/إعادة يشارك/شارك/مشاركة ينسق/نسق/تنسيق يتواصل/تواصل/تواصل يراجع/راجع/مراجعة يعدل/عدل/تعديل يصحح/صحح/تصحيح يصلح/أصلح/إصلاح ' +
  'يعالج/عالج/معالجة يحل/حل/حل يحدث/حدث/تحديث يغير/غير/تغيير يستبدل/استبدل/استبدال يزيل/أزال/إزالة يحذف/حذف/حذف ينقل/نقل/نقل يرفع/رفع/رفع يشغل/شغل/تشغيل يختبر/اختبر/اختبار يفحص/فحص/فحص ' +
  'يثبت/ثبت/تثبيت يبقى/بقي/بقاء يحجز/حجز/حجز يتصل/اتصل/اتصال يترجم/ترجم/ترجمة يرتب/رتب/ترتيب ينظم/نظم/تنظيم يبعث/بعث/بعث';

/** Those of the Arabic that are people's names too. «متى» is one only where it does not open the question. */
const NAMES_TOO_AR = 'ثاني تسليم اعتماد وعد معين كامل كاتب صاحب نقاش نظام متى سلم يسلم رفعت عدل';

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
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\p{Cf}ـ]*|\p{Extended_Pictographic}/gu;
const OPENS = /(?:^|[.!?؟:…\n]|(?:^|\s)[-–—•*])[\s\p{Pi}\p{Ps}"'«‘’]*$/u;
/** What stands right before a place in a text, the text's own start included. */
const before = (text: string, at: number) => (at > 8 ? 'x' : '') + text.slice(Math.max(0, at - 8), at);
/** What English writes short: "don't" is grammar whole, and "we'll" is "we", not "well". */
const SHORTENED = /(?<!\p{L})(?:do|does|did|is|are|was|were|has|have|had|wo|would|should|could|must|need|ca)n['‘’ʼ]t(?!\p{L})|(?<=\p{L})['‘’ʼ](?:s|ll|re|ve|d|m)(?!\p{L})/giu;

const digits = (word: string) => word.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
/** Folded as the search folds, but that «ى» stays itself: «على» is a word everyone uses, and «علي» a man's name. */
const foldWord = (word: string) => digits(fold(word.replace(/ى/g, '\uE000')).replace(/[\p{M}\p{Cf}]/gu, '')).replace(/\uE000/g, 'ى');
/** As it is written, but for the marks above and below the letters and the alef that only ends «يومًا»: so that «آية», «علا» and «جمعة» are nobody's «أية», «على» and «جمع». */
const asWritten = (word: string) => digits(word.normalize('NFC').replace(/\u064Bا|ا\u064B/g, '').replace(/[\p{M}\p{Cf}ـ]/gu, ''));
/** The same with its hamzas left off, as many people type. */
const noHamza = (word: string) => word.replace(/[أإآ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');

const strict = (list: string) => list.split(' ').map(asWritten);
const NAMES_TOO = new Set([...NAMES_TOO_EN.split(' '), ...strict(NAMES_TOO_AR)]);
const PLAIN = new Set([
  ...PLAIN_EN.split(' '),
  ...[
    ...strict(PLAIN_AR),
    ...PLAIN_VERBS_AR.split(' ').flatMap((v) => {
      const [now, then, doing, done] = strict(v.replaceAll('/', ' '));
      return [...['ي', 'ت', 'سي', 'ست'].map((p) => p + now!.slice(1)), then!, `${then!.replace(/ى$/u, '')}ت`, doing!, ...(done ? [done, `${done}ة`] : [])];
    }),
  ].flatMap((w) => [w, noHamza(w)]),
]);
const PLAIN_FOLDED = new Set([...PLAIN].map(foldWord));

function wordsOf(text: string): Word[] {
  const read = text.replace(SHORTENED, (s) => ' '.repeat(s.length));
  return [...read.matchAll(WORD)].map((m) => ({ text: foldWord(m[0]), raw: m[0], start: m.index, end: m.index + m[0].length, opens: OPENS.test(before(text, m.index)) }));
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
/** What is said to have been done to a thing, or to be so: «نعتمد» gives «معتمد», and «نكتب» «مكتوب». */
const doneTo = (verb: string): string[] => (verb.length < 3 ? [] : [`م${verb}`, ...(verb.length === 3 ? [`م${verb.slice(0, 2)}و${verb[2]}`] : [])]);

// ---------------------------------------------------------------------------------------------
// A name written in the other alphabet.

const SOUNDS: Record<string, string> = {
  ب: 'b', ت: 't', ط: 't', ث: 't', ج: 'j', ح: 'h', ه: 'h', خ: 'x', د: 'd', ض: 'd', ذ: 'd', ظ: 'd', ر: 'r', ز: 'z', س: 's', ص: 's', ش: 'c', غ: 'g', ف: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n', و: 'w', ي: 'y',
};
/** The sounds of a name, without its vowels, the same in either alphabet: "Yousef" and «يوسف» are both "ysf". */
function sounds(word: string): string {
  const heard = ARABIC.test(word)
    ? [...word.replace(/ه$/u, '')].map((l) => SOUNDS[l] ?? '').join('')
    : word
        .replace(/kh/g, 'x').replace(/sh|ch/g, '*').replace(/gh/g, '%').replace(/[td]h/g, (s) => s[0]!).replace(/ph|v/g, 'f').replace(/[cq]/g, 'k').replace(/g/g, 'j').replace(/p/g, 'b')
        .replace(/\*/g, 'c').replace(/%/g, 'g').replace(/([a-z])\1/g, '$1').replace(/h$/g, '').replace(/[aeiou]/g, '');
  return heard.replace(/(?<=.)[wy]/g, '');
}
const soundsLike = (a: Word, name: Word) => isArabic(a) !== isArabic(name) && sounds(a.text).length > 0 && sounds(a.text) === sounds(name.text);

// ---------------------------------------------------------------------------------------------
// How nearly a text holds a word.

/** 4: as it is written, its capital included. 3: as it is written. 2: in another form, or a name in the other alphabet. 1: by a guess of what a verb's doing is called. 0: not at all. */
export type Nearness = 0 | 1 | 2 | 3 | 4;

/** What some texts hold, and the names of the people beside them. */
export class Holding {
  readonly words: Word[];
  private readonly names: Word[];
  /** The words as they are written; for another message the shortest too without what is joined in front, since taking a word for its own costs little. */
  private readonly ours = new Map<string, Word[]>();
  private readonly theirs = new Map<string, Word[]>();
  private readonly forms = new Set<string>();
  private readonly guesses = new Set<string>();

  constructor(texts: readonly string[], names: readonly string[] = []) {
    this.names = names.flatMap(wordsOf);
    this.words = [...texts.flatMap(wordsOf), ...this.names];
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

  /**
   * How nearly a word of Deputy's is held here. English shows a name by its capital: written with one where nothing
   * calls for it, a word is a name, which `ours`, the card's own messages, hold only with a capital too, while another
   * message may have typed it without. An Arabic verb is matched by its verb, or by what its doing is called; not where
   * its root begins with an alef or has a weak middle, so that «تامر» and «يزيد», who are people, are not «أمر» and «زيد».
   */
  nearness(w: Word, ours: boolean): Nearness {
    const same = this.written(w, ours);
    if (!isArabic(w)) {
      if (!hasCapital(w)) return named(w.text).some((f) => this.forms.has(f)) ? 3 : this.names.some((n) => soundsLike(w, n)) ? 2 : 0;
      if (same.some(hasCapital)) return 4;
      if (same.length > 0 && !w.opens && !ours) return 3;
      return same.length > 0 || named(w.text).some((f) => this.forms.has(f)) || this.names.some((n) => soundsLike(w, n)) ? 2 : 0;
    }
    if (same.length > 0) return 3;
    const forms = [w.text, foldWord(asWritten(w.raw))].flatMap(joined);
    if (forms.some((f) => this.forms.has(f)) || this.names.some((n) => soundsLike(w, n))) return 2;
    if (forms.some((f) => this.guesses.has(f))) return 1;
    return /^س?[يت]/u.test(w.text) && verbs(w.text).some((v) => this.guesses.has(`+${v}`) || (/^[^ا][^ايو]/u.test(v) && doings(v).some((d) => this.forms.has(d)))) ? 1 : 0;
  }

  /** Whether a plain word of Deputy's may be somebody's name here. */
  namesBy(w: Word): boolean {
    const same = this.written(w, false);
    if (isArabic(w)) return same.length > 0 || (NAMES_TOO.has(asWritten(w.raw)) && this.nearness(w, false) >= 2);
    return hasCapital(w) && same.some((s) => hasCapital(s) && (!s.opens || NAMES_TOO.has(w.text)));
  }
}

/** Whether a word of Deputy's says nothing: `sure`, however anyone else used it; `maybe`, unless another message holds it as it is written, when it may be a name there. */
function plain(w: Word): 'sure' | 'maybe' | null {
  // A figure is held to the quotes by a check of its own, and one letter says nothing.
  if (/^(?:.|\p{N}+)$/u.test(w.text)) return /\p{Extended_Pictographic}/u.test(w.text) ? null : 'sure';
  if (!isArabic(w)) return !forms(w.text).some((f) => PLAIN.has(f)) ? null : hasCapital(w) ? 'maybe' : 'sure';
  const written = asWritten(w.raw);
  const nameToo = (x: string) => NAMES_TOO.has(x) && !(x === asWritten('متى') && w.opens);
  if (PLAIN.has(written)) return nameToo(written) ? 'maybe' : 'sure';
  const bare = written.replace(/^[وف]?(?:[بك]?ال|لل)/u, '');
  if (bare !== written && PLAIN.has(bare)) return nameToo(bare) ? 'maybe' : 'sure';
  return joined(w.text).some((f) => PLAIN_FOLDED.has(f)) ? 'maybe' : null;
}
/** Where a word of Deputy's comes from: the card's own messages or no one's (`own`), another message by its place in the list, or nowhere. */
export type Origin = 'own' | 'nowhere' | { from: number[] };

/**
 * Where the words of a text come from. `own`: what the card rests on; `others`: the other messages Deputy was sent;
 * `away`: the names of people it was told of who are not on the card. A word is the card's own when nothing else holds
 * it more nearly, or when it is plain and no other message holds it as a name. Of the others, those that hold it most
 * nearly are given.
 */
export function originsOf(text: string, own: Holding, others: readonly Holding[], away: Holding): { word: Word; origin: Origin }[] {
  return wordsOf(text).map((word) => {
    const at = own.nearness(word, true);
    const says = plain(word);
    if (at >= 3 || says === 'sure') return { word, origin: 'own' };
    const near = says === 'maybe' ? others.map((o) => (o.namesBy(word) ? 3 : 0)) : others.map((o) => o.nearness(word, false));
    const most = Math.max(0, ...near);
    const name = says === 'maybe' ? away.namesBy(word) : away.nearness(word, false) >= 3;
    if (most > at) return { word, origin: { from: near.flatMap((n, i) => (n === most ? [i] : [])) } };
    return { word, origin: (at > 0 || says === 'maybe') && !name ? 'own' : 'nowhere' };
  });
}

/** How many words of a text say something, for the sentence that says most. */
export const tellingWords = (text: string): number => new Set(wordsOf(text).filter((w) => plain(w) === null).map((w) => w.text)).size;

/**
 * The part of a text that some words of Deputy's were taken from, from the first sentence that holds one to the last,
 * and each of those words as the text writes it. Null when it holds none.
 */
export function partHolding(text: string, words: readonly Word[]): { start: number; end: number; took: string[] } | null {
  const sentences = [...text.matchAll(/\S[^\n]*?(?:[.!?؟…]+(?=\s|$)|(?=\n|$))/gu)].map((s) => ({ start: s.index, end: s.index + s[0].length }));
  const holds = wordsOf(text).map((w) => ({ w, holding: new Holding([w.raw]) }));
  const took = words.flatMap((word) => {
    const near = holds.map(({ w, holding }) => ({ w, n: holding.nearness(word, false) })).sort((a, b) => b.n - a.n || a.w.start - b.w.start)[0];
    return near && near.n > 0 ? [near.w] : [];
  });
  const held = sentences.filter((s) => took.some((w) => w.start >= s.start && w.end <= s.end));
  if (held.length === 0) return null;
  return { start: held[0]!.start, end: held.at(-1)!.end, took: [...new Set(took.map((w) => w.raw))] };
}
