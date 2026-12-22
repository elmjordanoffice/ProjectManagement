/**
 * What around a day says that it is not the one something is to be done by (docs/conversation.md section 6.5): the
 * writer takes it back or needs longer, had only meant it, says it of a condition, or of something else that is on it.
 * For `saidDates.ts`, on folded text (`textFold.ts`). Each is a list, and each rather asks once too often: a day left to
 * the person costs a tap, and one read against what the writer said is recorded with nothing to warn of it.
 */
import { WORD_END, WORD_START } from './textFold';

const any = (...words: string[]) => `(?:${words.join('|')})`;
/** A pattern of whole words. */
const says = (...words: string[]) => new RegExp(WORD_START + any(...words) + WORD_END, 'u');

const COUNT = '(?:an?|one|two|three|four|five|six|seven|ten|\\d{1,2}|(?:a )?few|(?:a )?couple(?: of)?|several|some)';
const SPAN = '(?:(?:working |business )?(?:days?|weeks?|months?|sprints?))';
/** What may stand between who needs time and how much: "I need at least another". */
const ABOUT = '(?:(?:me|us|it|him|her|them|the team|at least|about|only|just|maybe|probably|perhaps|a|an|bit|little|while|much|even|far|lot|good|of|for) )*';
/** What a promise is made of, after "I cannot". "I cannot open the file" takes no day back. */
const KEEPS = '(?:make|manage|do|finish|complete|deliver|send|share|meet|keep|commit|promise|guarantee|have|get|be|happen|work|hit|hold|start|submit|give|prepare)';

const ARABIC_TIME = '(?:وقتا?|زمنا?|مهله|مده|فتره|يوما?|يومين|اياما?|اسبوعا?|اسبوعين|اسابيع|شهرا?|شهرين)';
const ARABIC_NO = '(?:لن|لا|لم|ما|مو|مش|مب|ليس|لست|لسنا|غير)';
/** The verbs a promise is taken back with, after «لن» or «ما», in any person and with the prefixes of speech: «لن أستطيع»، «مش هقدر»، «ما راح ألحق». */
const ARABIC_ABLE = '(?:را?ح )?[هحب]?[انيت]?(?:ستطيع|ستطع|قدر|تمكن|لحق|مكن|سعف|ضمن|عدكم|عدك|كفي|نتهي|كتمل|جهز|كون|نفع|مدي|ناسب|صير|صلح)\\p{L}*';

/** Of a day said before it: it is put off, taken back or doubted, or the writer needs longer. */
export const PUT_OFF = says(
  // Put off: "Update: delayed to next week", «تأجل إلى الأسبوع القادم».
  '(?:postpon|delay|reschedul|deferr)(?:ed|ing)',
  '(?:will|may|might|must|to|would|could|should|\\p{L}*\'ll) (?:postpone|delay|reschedule|defer|slip)',
  '(?<!(?:without|no|any|avoid) )(?:a|another|expect|small|short|slight|further|more) delays?',
  '(?:slipp(?:ed|ing)|slips|push(?:ed|ing)?|bump(?:ed|ing)?|put(?:ting)?|mov(?:e|ed|ing)|shift(?:ed|ing)?) (?:(?:it|this|that|them|things) )?(?:back|off|out|to (?:next|later|another|the (?:next|week|following)|(?:sun|mon|tues|wednes|thurs|fri|satur)day))',
  "(?:push|mov|postpon|delay|shift)(?:e|ed|ing)? (?:it|this|that|them)(?= ?(?:[.,;!)]|$))|(?:is|\\p{L}+'s) off(?= ?(?:now|[.,;!)]|$))|or not(?= ?(?:[.,;!?)]|$))|unfortunately|sadly|(?:i'm|i am) afraid|للاسف",
  'on hold|call(?:ed)? off|cancell?ed|behind schedule|running (?:\\p{L}+ )?(?:late|behind)|(?:will|\\p{L}*\'ll|may|might|could|would|going to) (?:be|run) (?:\\p{L}+ )?late',
  '(?:maybe|perhaps|possibly|probably|even|bit|little|be|much|somewhat|make it|weeks?|days?) later|(?<!(?:no|not) )later than',
  '[وف]?[سهح]?[اينت]?تاجل(?:ت|وا|نا)?|اتاجل(?:ت)?|[وفبل]?(?:ال)?تاجيل\\p{L}*|(?:ال)?مؤجله?|[وف]?[سهح]?[اينت]?ؤجل\\p{L}*|[وف]?[سهح]?(?:[اينت]اجل\\p{L}*|اجل(?:ت|نا|ه|ها|وا)\\p{L}*)',
  `(?<!${any(ARABIC_NO, 'بدون', 'دون', 'بلا', 'اي')} )(?:[وف]?[سهح]?[اينت]?تاخر(?:ت|نا|وا)?|(?:ال)?تاخير)`,
  '(?:ساكون|سنكون|سيكون|ستكون|را?ح اكون|هكون|حكون) متاخر\\p{L}*',
  '(?:تم )?(?:ال)?(?:غاء|الغاء)|[وف]?الغ(?:ي(?:ت|نا|ناه)?|وا)|(?:ال)?تمديد|[وف]?مدد(?:نا|ت|وا)?|لا تنتظر\\p{L}*|ملغيه?|ملغاه',
  '(?:او|ربما|ممكن|يمكن|قد) (?:\\p{L}+ )?(?:لاحقا|بعدين|متاخرا?|بعده|بعدها)',
  // More time: "I need another week", «أحتاج وقتًا أطول».
  '(?:more|extra|additional) time|not (?:have )?enough time',
  `(?:need|needs|want|wants|require|requires|give) ${ABOUT}(?:longer|(?:${COUNT} |another |more |extra |other )+${SPAN}|${SPAN}|time)`,
  `(?:will|may|might|could|would|\\p{L}*'ll|going to) (?:\\p{L}+ )?take ${ABOUT}(?:longer|(?:${COUNT} |another |more |extra |other )*${SPAN}|time)`,
  '(?:bit|little|while|much|even|far|lot|slightly|somewhat|takes?|be) longer|longer than',
  '(?:give (?:me|us)|need|have) (?:\\p{L}+ )?(?:until|till)|the week after',
  `another (?:${COUNT} )?(?:more )?(?:${SPAN}|weekend|fortnight|few|couple)`,
  `(?:[وف]?[سهحب]?[انيت]?حتاج|محتاج|[وف]?[سيت]?لزم|[اني]?بغ[ياه]|عا(?:يز|وز)|بد|امهل|اعط|خل[يو])\\p{L}* (?:\\p{L}+ ){0,2}${ARABIC_TIME}`,
  '(?:وقتا?|زمنا?|مده|مهله|فتره) (?:اطول|اكثر|اكبر|اضافيه?|اخري?|زياده|كمان)|(?:ال)?مزيدا? من (?:ال)?وقت|(?:كمان|بعد) (?:اسبوع|يوم|شهر)(?:ين)? (?:ثاني|كمان)',
  '(?:اسبوع|يوم|شهر)(?:ا|ين)? (?:اخر(?:ين)?|ثانيا?|اضافي\\p{L}*|زياده|كمان)|(?:كم|كمان) (?:اسبوع|يوم|شهر)(?:ين)?',
  // Taken back: "No, forget it", «غيرت رأيي».
  '(?:forget (?:it|that|this|about)|never ?mind|(?:ignore|disregard|scrap|strike|cancel) (?:that|this|it|the above|my (?:last|previous))|second thoughts?|change of plans?|changed my mind|my (?:mistake|bad|error)|typo|(?:i|we) (?:was|were) (?:wrong|too)|misspoke|wrong (?:day|date|week)|take (?:that|it|this) back)',
  '(?:plans?|date|day|deadline|schedule|timeline|things|that|it|this) (?:(?:has|have|had|is|was) )?(?:been )?(?:changed|moved|shifted|slipped|slipping)',
  '(?:انس|انسي|انسوا|انسو|تجاهل|تجاهلي|تجاهلوا)|[وف]?ا?تغير(?:ت)?|[وف]?غير(?:ت|نا)|تغيير (?:في )?(?:ال)?(?:موعد|خطه|جدول|تاريخ)|اخطات|غلطت|(?:غلط|خطا) (?:مني|في)',
  '(?:edit|edited|update|updated|correction|تعديل|تحديث|تصحيح|مستجد) ?[:-](?=.)',
  // Doubted, or not to be done: "I cannot make it", «لن أستطيع».
  `(?:can(?:no|')?t|can not|(?:won't|wont|(?:will|may|might) not) be able to|(?:am |are |'m |'re )?(?:not able|unable) to|(?:could|might)(?:n't| not)|may not|not going to|never going to)(?: (?:actually|really|quite|even|possibly|now|be able to))*(?: ${KEEPS}| (?:it|that)|(?= ?(?:[.,;:!?)]|$)))`,
  `(?:won't|wont|will not) (?:make|happen|work|manage|finish|fit|get|have (?:it|them|the)|be (?:ready|done|finished|able|possible|there|in time|on time|sent|complete)|(?=[.,;:!?)]|$))`,
  `(?:i|we) (?:won't|wont|will not)(?= ?(?:[.,;:!?)]|$))`,
  "no longer|exten(?:ded|sions?)|overpromised|something (?:came|has come) up|(?:has to|have to|can|must|let's) wait|need to check",
  'not (?:possible|realistic|feasible|likely|enough|any ?more|by then|then|sure|certain|before)|(?:im|un)(?:possible|realistic|likely)|too (?:soon|early|tight|optimistic|ambitious)|unsure|doubt(?:ful)?|(?:don\'t|do not) think so',
  '(?:is|be|\'s|looks|seems|sounds|works) (?:\\p{L}+ )?(?:better|safer|easier|best|more (?:realistic|likely))|instead',
  `${ARABIC_NO} (?:\\p{L}+ )?${ARABIC_ABLE}|ماقدر\\p{L}*|م\\p{L}{0,2}(?:قدر|لحق)\\p{L}{0,3}ش`,
  `${ARABIC_NO} (?:متاكد\\p{L}*|ممكنا?|اكيد|واثق\\p{L}*|اظن|اعتقد|اتوقع|اعد|نظن|نعتقد|نعد|قبل)|[وف]?(?:اشك|نشك)|مستحيل|(?:الموعد|الوقت) (?:صعب|ضيق|قريب|مبكر)|(?:ال)?(?:انسب|افضل|احسن)|بدلا من`,
);

/** The next sentence says no to it, or only that it is hard: "No, the vendor is late.", «لا، المورد متأخر.»، «صعب». */
export const SAYS_NO = new RegExp(`^[ ,(]*(?:(?:no|nope|nah|لا)(?= ?(?:[.,;:!-]|$))|(?:صعب|صعبه|hard|difficult|tough|tight)(?=[ .!]*$|[ ,]))`, 'u');

/** Nouns and names that open as a verb of speech does: «هيكل»، «حتى»، «هناء». */
const NO_VERB = '(?!ندس|يكل|يئ|يب|ناك|نان|ناء|ناد|نين|نيف|نيه|نيئ|يوان|ياه|يام|يدر|يوي|يث|ينما|تي|تما(?!\\p{L}))';
/** "Will" as it is joined to a verb in speech, by the letter that says who: «هيوصل»، «حنرسل». */
const spokenWill = (who: string) => `[هح]${NO_VERB}[${who}]\\p{L}{2,}`;
/** The verbs of speech whose first letter alone does not tell them from a noun: «بخلصه»، «هبعته»، «حسلم». */
const spokenVerb = (who: string) => `[هحب][${who}]?(?:خلص|سلم|بعت|بعث|رسل|كمل|جهز|عمل|شوف|كتب|راجع|رفع|حضر|قدم|تصل|كلم|قابل|زور|روح|وصل|حول|عدل|نهي|عطي|رد|طبع|نشر|حجز|رتب|بدا|فتح|شغل|سافر|رجع|جيب|حط|سوي|شارك|عرض|ناقش|طلق|تابع|نزل|طلع|قول|جرب|ختبر|عتمد|وافي|زود|قفل)(?:ه|ها|هم|ك|كم|لك|لكم|و|وا)?(?!\\p{L})`;
export const SPOKEN_WILL = spokenWill('نيت');
export const SPOKEN_VERB = `(?:${SPOKEN_WILL}|${spokenVerb('انيت')})`;
/** A verb of what is to come, in writing and in speech: «سأرسل»، «راح أرسل»، «هيوصل». */
const ARABIC_WILL = `(?:س[انيت]\\p{L}{2,}|سوف|را?ح [انيت]\\p{L}{2,}|${SPOKEN_WILL})`;
/** Who and what the promise that comes next opens with. */
const I_WILL = "(?:(?:i|we|you|he|she|it|they) (?:will|can|shall|must|have to|need to|am going to|are going to)|\\p{L}+'ll|let me|let's|please)";

/**
 * A day someone had meant and no longer does: "I was going to send it on Thursday", «كنت سأرسله يوم الخميس». Not "I
 * promised to send it on Thursday", which still stands, nor "I was hoping you could send it", which asks for it.
 */
const MEANT = new RegExp(
  `${WORD_START}(?:` +
    [
      "(?:originally|initially|في (?:الاصل|البدايه))(?!\\p{L})",
      "(?:was|were) to(?!\\p{L})|(?:i|we|he|she|they)(?: would|'d) (?!like|love|prefer|rather|appreciate|need|suggest|say|expect|aim|be (?:happy|glad|able))\\p{L}+",
      "(?:was|were|wasn't|weren't|been) (?:\\p{L}+ )?(?:going|planning|hoping|aiming|expecting|intending|trying|meant|supposed|due|scheduled|planned|expected|about|ready|set|thinking)(?!\\p{L})(?! (?:that |if )?(?:you|someone|anyone))",
      "(?<!(?:is|are|be|am|been|\\p{L}'(?:s|re|m)) (?:\\p{L}+ly )?)(?:hoped|planned|intended|wanted|meant|expected|aimed|tried|needed|used|had) to(?!\\p{L})|(?:hoped|planned|aimed) (?:for|on|that|i|we|it)(?!\\p{L})|thought (?:that )?(?:i|we|it)(?!\\p{L})",
      "(?:would|should|could|might)(?: have|'ve) (?:been|sent|done|gone|had|made|got|kept|met|told|taken|given|\\p{L}{2,}(?:ed|en))(?!\\p{L})",
      '[وف]?(?:كنت|كنا)(?!\\p{L})',
      `[وف]?(?:كان|كانت|كانوا) (?:\\p{L}+ ){0,2}(?:من )?(?:(?:ال)?(?:مفروض|مفترض|مقرر|مخطط|متوقع|ناوي\\p{L}*)|يجب|ينبغي|لازم|[وف]?${ARABIC_WILL})(?!\\p{L})`,
      '[وف]?(?:ارد|نوي|تمني|تمنين|خطط|حاول|امل|كد|فكر|توقع|ظنن|ظن|حسب)(?:ت|نا)(?!\\p{L})',
    ].join('|') +
    ')',
  'gu',
);
/** Where what had been meant is over, and something is promised after it: "I hoped to send it sooner, but I will send it by Thursday". */
const NOW_WILL = new RegExp(
  `(?:[,;:.-]|${WORD_START}(?:but|and|so|then|now|which|instead|yet|لكن|ولكن|لكني|لكننا|بل|لذا|لذلك|ثم))(?!\\p{L}).*?${WORD_START}(?:will|\\p{L}+'ll|shall|can|let me|let's|please|[وف]?${ARABIC_WILL})${WORD_END}|${WORD_START}[وف]${ARABIC_WILL}${WORD_END}`,
  'u',
);
export function wasOnlyMeant(before: string): boolean {
  const last = [...before.matchAll(MEANT)].at(-1);
  return last !== undefined && !NOW_WILL.test(before.slice(last.index + last[0].length));
}

/** What opens a clause whose day is not the promise's own: a condition, a reason or a time. */
const SUBORDINATE = new RegExp(
  `${WORD_START}(?:if|when|whenever|unless|once|until|till|in case|provided|providing|assuming|as (?:long|soon) as|as(?= (?:the|we|they|he|she|i|our|my) )|because|since|given that|although|though|while|whether|before(?! (?:noon|midday|lunch|breakfast|work|the end|the close|close|end|\\d|(?:the )?(?:sun|mon|tues|wednes|thurs|fri|satur)day))|[وف]?(?:قبلما|بعدما|(?:قبل|بعد) (?:ما|ان)|اذا|لو|ان لم|في حال|حالما|عندما|لما|حين|حينما|متي ما|طالما|ما لم|ريثما|لان\\p{L}{0,3}|بما ان|كلما|بشرط)|(?<=(?:^|[,;]) ?)ان(?! شاء))${WORD_END}`,
  'gu',
);
/** Said in passing, or out of politeness, and no condition: "if possible", «لو سمحت». */
const IN_PASSING = /^ (?:(?:you|we|i) can$|(?:possible|you please|you don't mind|needed|necessary|so|not|all goes well|at all possible|امكن|ممكن|سمح\p{L}*|تكرم\p{L}*|لزم|تيسر|شاء الله)(?!\p{L}))/u;
/** What asks for the thing and is no condition: "Let me know if you can send it by Thursday". */
const ASKS_WHETHER = /(?<!\p{L})(?:(?:let (?:me|us) know|(?:can|could) you (?:tell|say|check|confirm)(?: me| us)?|wondering|asking) $)/u;
/** The clause's own first words, whose "will" is not the promise: "because I will be away". */
const ITS_OWN = new RegExp(`^ (?:${I_WILL}|\\p{L}+ (?:will|can)|${ARABIC_WILL})${WORD_END}`, 'u');
const THEN_WILL = new RegExp(`${WORD_START}(?:${I_WILL}|then|[وف]?${ARABIC_WILL})${WORD_END}`, 'u');
/** Whether the words before a day end inside such a clause: "If the vendor replies by", «إذا رد المورد يوم». */
export function endsInAClause(before: string): boolean {
  const last = [...before.matchAll(SUBORDINATE)].at(-1);
  if (!last) return false;
  const rest = before.slice(last.index + last[0].length).trimEnd();
  if (rest === '' || /[,;:]/.test(rest) || IN_PASSING.test(rest)) return false;
  if (ASKS_WHETHER.test(before.slice(0, last.index)) && /^ (?:you|we|someone|anyone)(?!\p{L})/u.test(rest)) return false;
  return !THEN_WILL.test(rest.replace(ITS_OWN, ''));
}

/** That something is to be done, by whoever is to do it. "The review is on Thursday" says when something is, and promises nothing. */
const PROMISES = new RegExp(
  `${WORD_START}(?:will|\\p{L}+'ll|shall|can|could|must|should|(?:going|have|has|need|needs|want|like|plan|hope|promise|promised|aim|ready|ought|try) to|let me|let's|please|gonna|[وف]?${ARABIC_WILL}|يجب|ينبغي|لازم|يرجي|الرجاء|ممكن|[وف]?(?:ان|كي|لكي) [انيت]\\p{L}{2,})(?!\\p{L})`,
  'u',
);
const promises = (text: string): boolean => PROMISES.test(text);
/** The writer's own: "I will send it", «سأرسله». "Hana will" is hers. */
const I_PROMISE = new RegExp(`${WORD_START}(?:(?:i|we)(?:'ll| will| shall|'m going to| am going to|'re going to| are going to)|[وف]?س[ان]\\p{L}{2,}|سوف [ان]\\p{L}+|را?ح [ان]\\p{L}{2,}|[وف]?(?:${spokenWill('ن')}|${spokenVerb('ان')}))(?!\\p{L})`, 'u');
export const promisesOwn = (text: string): boolean => I_PROMISE.test(text);
/** The same, or put to the reader: "You will have it", "Can you send it", «سيصلكم». */
const TO_READER = says("you(?:'ll| will| can)", '(?:can|could|will|would) you', 'please', "let me|let's", '[وف]?[سهح][يت]\\p{L}+ك(?:م)?', '(?:ممكن|هل يمكن|تقدر\\p{L}*|يرجي|الرجاء|يجب|ينبغي|لازم)', 'must|should|(?:has|have|need|needs) to');
export const promisesHere = (text: string): boolean => promisesOwn(text) || TO_READER.test(text);

/** Something that people attend, which a day beside it is the day of. */
const EVENT = '(?:meetings?|calls?|sessions?|workshops?|reviews?|demos?|visits?|interviews?|appointments?|events?|presentations?|launch|go-live|audit|exam|conference|training|kick-?off|hearing)';
const ARABIC_EVENT = '(?:اجتماع|جلسه|لقاء|ورشه|مراجعه|عرض|زياره|مقابله|موعد|حفل|حفله|ندوه|مؤتمر|اطلاق|تدقيق|اختبار|تدريب|مكالمه|رحله|عمليه)';
/** A day that is on the calendar, and no promise: "I have a dentist appointment on", «عندي موعد طبيب يوم». */
const ON_THE_CALENDAR = new RegExp(
  `(?:^|[ ,;:])(?:(?:i|we|he|she|they|you)(?: have| has|'ve)(?: got)?(?! (?:to|it|them)(?!\\p{L}))|there(?: is| are|'s)|(?:i am|\\p{L}+ (?:is|are)|\\p{L}+'(?:m|re|s)) (?=(?:at|in|with|away|off|out|busy|free|abroad|visiting|meeting|attending|seeing|travelling|traveling|presenting)(?!\\p{L}))|[وف]?(?:عندي|عندنا|عنده|عندها|عندهم|لدي|لدينا|لديه|لديها|لديهم|معي|هناك|في (?=${ARABIC_EVENT}(?!\\p{L})))) ?(?=\\p{L})[^,;:]*$`,
  'u',
);
/** One an event that the promise is for, or tells of, is on: "I will prepare the slides for the meeting on", «سأجهز العرض للاجتماع يوم». */
const OF_AN_EVENT = new RegExp(
  `(?:${WORD_START}(?:for|from|of|before|after|about|until|since) (?:(?:the|our|my|your|his|her|their|this|that|an?) )?(?:\\p{L}+ ){0,2}${EVENT}|${WORD_START}[وف]?(?:لل|(?:ل|من|عن|قبل|بعد|بخصوص) ?(?:ال)?)${ARABIC_EVENT}(?: ال\\p{L}+)?) ?$`,
  'u',
);
/** What a thing is for, and not when it is to be done: "the figures for Thursday", «نتائج الاختبار ليوم الخميس». "Planned for Thursday" says when. */
const FOR_THE_DAY = new RegExp(`${WORD_START}(?<!(?:scheduled|planned|set|booked|due|fixed|agreed|aim|aiming|plan|target|targeting|it|them|down|ready|time|launch|meet|available) )for (?:the )?$|${WORD_START}(?<!(?:مقرره?|مجدوله?|محدده?|جاهزه?|مخططه?|موعد|متاحه?) )[وف]?ليوم $`, 'u');
/** What is done after the day, or before it, and not on it: "I will send it after that", «سأرسله بعده». */
const BESIDE_IT = says("(?:right |straight |just |soon |shortly )?(?:after|before|following) (?:that|it|this|then|which)", 'afterwards?', '(?:the )?(?:day|week|morning) after', 'the (?:next|following) (?:day|morning|week)', '[وف]?(?:بعد|قبل)(?:ه|ها|هما)', '[وف]?(?:بعد|قبل|عقب) (?:ذلك|هذا|هذه|كذا|كده|هيك)', '[وف]?بعدين', '(?:في )?اليوم التالي');
/** What a day that opens a sentence is the day of, before what is promised: "On Thursday I have an appointment, …". */
const OPENS_WITH = /^ (?:(?:i|we|he|she|they|there|the|my|our|his|her)(?!\p{L})|(?:عند|لد[يى]|هناك|في|موعد|رحل|اجتماع|نجتمع|نزور|يزور)\p{L}* |ال\p{L}+$)/u;
/** Where what the day's own clause says is over, and the next thing said begins. */
const NEXT_CLAUSE = /[,;:]| (?:and|so|but|then|و(?=[سهحر])|لكن|ولكن|ثم|لذا|لذلك)/u;

/**
 * Whether the day of a sentence is that of something else than what the sentence promises: an appointment, a visit, an
 * event the promise is for. `deadline`: it is said with "by" or "before", which something is to be done by.
 */
export function isAnothers(before: string, after: string, deadline: boolean): boolean {
  if (!deadline && (OF_AN_EVENT.test(before) || FOR_THE_DAY.test(before))) return true;
  const calendar = ON_THE_CALENDAR.exec(before);
  if (!deadline && calendar && !promises(calendar[0])) return true;
  const at = after.search(NEXT_CLAUSE);
  const [own, next] = at < 0 ? [after, ''] : [after.slice(0, at), after.slice(at)];
  if (!promisesOwn(next)) return false;
  if (BESIDE_IT.test(next)) return !(deadline && promisesHere(before));
  return !deadline && (/\p{L}/u.test(before) || OPENS_WITH.test(own)) && !promisesHere(before + own);
}
export const isBesideIt = (text: string): boolean => BESIDE_IT.test(text) && promises(text);

/** What is done with the thing itself, in a promise that says "it": "send it", «سأرسله». */
const DOES_IT = new RegExp(`${WORD_START}(?:(\\p{L}+) (?:it|them|that|this)|[وف]?(?:س|[هحب])?[انيت]?(\\p{Script=Arabic}{3,}?)(?:ه|ها|هم))${WORD_END}`, 'gu');
/** Said of any promise: "I will do it next week", «خليها الأسبوع الجاي». */
const ANY_PROMISE = new Set('do have finish get make deliver complete start خلي خلص نهي عمل سوي كمل'.split(' '));
/** Whether a sentence speaks again of what another promised: the same is done with it, by the same verb, or it is only "done". */
export const saysAgain = (text: string, promised: string): boolean =>
  [...text.matchAll(DOES_IT)].some(([, verb, stem]) => {
    const does = (verb ?? stem)!;
    return ANY_PROMISE.has(does) || (verb !== undefined ? new RegExp(`${WORD_START}${verb}${WORD_END}`, 'u') : new RegExp(stem!, 'u')).test(promised);
  });

/** What an answer, or a later word of the same person, says when it is to be later than a day that was asked for: "Yes, once the vendor replies", «نعم، بعد المراجعة». */
export const LATER_ON = new RegExp(
  `(?<!${WORD_START}(?:know|tell you|tell them|tell her|tell him|update you|confirm|ping you|write|say|see|ask) )${WORD_START}(?:once|when|as soon as|after|until|till|unless)(?! (?:possible|lunch|noon|work|all)${WORD_END})${WORD_END}|${WORD_START}(?:later(?! today)|not before|afterwards?|[وف]?بعد(?! (?:اذن|امر))(?= \\p{L})|[وف]?بعدين|لاحقا|عندما|لما|حالما|ريثما|بمجرد)${WORD_END}`,
  'u',
);
