/**
 * A new project's name, its client and its two days, read out of the contract's own words by code alone
 * (docs/delivery-and-agile.md section 4.2): there within seconds, with Deputy and without. Each is given only where the
 * contract says it in so many words, with the clause it stands in. Whatever is said in two ways, or of a part of the work
 * alone, is left out: a field that is empty is typed in a moment, and one that is wrong may never be noticed.
 */
import { foldText, sourceSpan, WORD_END, WORD_START } from './textFold';

export interface DetailPassage {
  clause: string | null;
  heading: string | null;
  text: string;
  /** Each day it writes: its sentence in the text, and its own place there. */
  days: readonly { on: string; sentence: readonly [number, number]; at: readonly [number, number] }[];
}

export interface DetailDocument {
  title: string;
  kind: 'contract' | 'annex';
  passages: readonly DetailPassage[];
}

/** One detail: its value, and the words it is quoted from. `text` is the whole clause. */
export interface DetailInWords {
  value: string;
  clause: string | null;
  quote: string;
  text: string;
  document: string;
}

export interface DetailsInWords {
  name: DetailInWords | null;
  client: DetailInWords | null;
  startsOn: DetailInWords | null;
  finishesOn: DetailInWords | null;
}

// -- Who it is for. ------------------------------------------------------------------------------------------------

/** What a contract calls the side it is done for, and the side that does it, as `foldText` leaves the words. */
const CLIENT = /^(?:client|customer|employer|owner|purchaser|buyer|principal|beneficiary|contracting authority|(?:first party )?\(?client\)?|(?:ال)?(?:عميل|زبون|مالك|مشتري|مستفيد)|(?:صاحب|رب) العمل|الجهه(?: (?:المتعاقده|المستفيده|المالكه|الحكوميه|الطالبه))?)$/u;
const SUPPLIER = /^(?:supplier|(?:service )?provider|(?:main |prime )?contractor|sub-?contractor|consultant|agency|vendor|seller|developer|operator|(?:ال)?(?:مورد|مقاول|متعهد|استشاري|منفذ|بائع|مطور|مشغل|مزود)|(?:مقدم|مزود) (?:الخدمه|الخدمات)|مقاول الباطن|الشركه المنفذه)$/u;
const UNDER = /^(?:sub-?contractor|مقاول الباطن)$/u;
/** Two parties that are only counted: who of them pays the other says whose contract it is. */
const COUNTED: Readonly<Record<string, 0 | 1>> = { 'first party': 0, 'second party': 1, 'party a': 0, 'party b': 1, 'الطرف الاول': 0, 'الطرف الثاني': 1 };
const PAYS = new RegExp(`${WORD_START}(first party|second party|party a|party b) (?:shall|will|must) pay${WORD_END}|${WORD_START}[وف]?(?:يصرف|يدفع|يسدد|تصرف|تدفع|تسدد) (الطرف (?:الاول|الثاني))${WORD_END}`, 'gu');

const BETWEEN = new RegExp(`${WORD_START}(?:between|بين)(?: كل من)?${WORD_END}[ :,]*`, 'u');
/** Where the contract gives a party the name it goes by from there on. */
const CALLED = /[, ]*\(?(?:here(?:in)?after[^"()]{0,50}|(?:and )?(?:referred to|known) as |و?(?:يشار|المشار) الي(?:ه|ها|هما)[^"()]{0,50}|و?(?:يسمي|تسمي)[^"()]{0,40})?\(? ?"(?:the )?([^"()]{2,40})" ?\)?/gu;
/** What follows a party's name and is no part of it: where it is registered, whom it is spoken for by. */
const REGISTERED = /,? (?:\(|a (?:company|limited|public|private|joint|government|corporation|partnership|body|closed|saudi)|an? [a-z]+ (?:company|entity|corporation)|whose |having |registered |incorporated |established |organi[sz]ed |represented |with (?:its|commercial|registered|offices?) |holding |located |of p\.?o|و?(?:سجل|بموجب سجل|المسجله?|مسجله?|و?يمثلها|و?يمثله|و?مقرها|و?مقره|و?عنوانها|و?عنوانه|شركه سعوديه)(?: |$)).*$/u;
const LONGEST_NAME = 120;

/** The two sides a contract is made between, each with what it is called from there on. */
function partiesIn(text: string): { called: string; name: string; span: readonly [number, number] }[] {
  const folded = foldText(text);
  const from = BETWEEN.exec(folded.text);
  if (!from) return [];
  let at = from.index + from[0].length;
  const found: ReturnType<typeof partiesIn> = [];
  CALLED.lastIndex = at;
  for (let m = CALLED.exec(folded.text); m && found.length < 2; m = CALLED.exec(folded.text)) {
    const before = folded.text.slice(at, m.index);
    // «وشركة»: the "and" of Arabic is written on the name itself.
    const lead = /^(?:[ ,:;-]|and |\(?[12][).-] ?|(?:اولا|ثانيا) ?:)*/u.exec(before)![0].length;
    const joined = found.length && /^و(?=\p{L}{2})/u.test(before.slice(lead)) ? 1 : 0;
    const name = before.slice(lead + joined).replace(REGISTERED, '').replace(/[ ,:;-]+$/u, '');
    const start = at + lead + joined;
    at = m.index + m[0].length;
    if (name.length < 2) return [];
    const span = sourceSpan(folded, start, start + name.length);
    const written = text.slice(span.start, span.end);
    if (written.length > LONGEST_NAME || /[.;]\s/u.test(written) || !/^(?:\p{Lu}|\p{Lo}|\d)/u.test(written)) return [];
    found.push({ called: m[1]!.trim(), name: written, span: [span.start, sourceSpan(folded, m.index, at).end] });
  }
  return found.length === 2 ? found : [];
}

function clientAmong(parties: ReturnType<typeof partiesIn>, texts: readonly string[]): (typeof parties)[number] | null {
  const named = parties.filter((p) => CLIENT.test(p.called));
  if (named.length) return named.length === 1 ? named[0]! : null;
  const under = parties.filter((p) => UNDER.test(p.called));
  const does = under.length ? under : parties.filter((p) => SUPPLIER.test(p.called));
  if (does.length === 1) return parties.find((p) => p !== does[0]) ?? null;
  const counted = parties.map((p) => COUNTED[p.called]);
  if (does.length || counted[0] === undefined || counted[1] === undefined || counted[0] === counted[1]) return null;
  const pays = new Set(texts.flatMap((text) => [...foldText(text).text.matchAll(PAYS)].map((m) => COUNTED[(m[1] ?? m[2])!])));
  return pays.size === 1 ? (parties.find((p) => pays.has(COUNTED[p.called])) ?? null) : null;
}

// -- What it is called. --------------------------------------------------------------------------------------------

/** Words of a title that say what kind of contract it is, and nothing of this one. */
const ANY_CONTRACT = /^(?:(?:master|professional|consult(?:ing|ancy)|general|framework|standard|services?|supply|purchase|project|works?|and|&|تقديم|خدمات|عامه|استشاريه|مهنيه|توريد|اعمال|اطاري|موحد)(?: |$))+$/u;
const LONGEST_TITLE = 100;

/** The name a title gives: "Office Fit-Out Works Contract", «عقد تنظيم المؤتمر السنوي». None where it only says that it is a contract. */
function namedByTitle(title: string): string | null {
  const line = title.replace(/\s+/gu, ' ').trim();
  const said =
    /^(?:[^:]*\s)?(?:Agreement|Contract)\s+(?:for|relating to|on)\s+(?:the\s+|an?\s+)?(.+)$/iu.exec(line)?.[1] ??
    /^(.+?)\s+(?:Agreement|Contract)$/iu.exec(line)?.[1] ??
    /^(?:عقد|اتفاقية)\s+(?:تقديم\s+)?(.+)$/u.exec(line)?.[1];
  const name = said?.replace(/[\s.:،-]+$/u, '');
  if (!name || name.length < 4 || name.length > LONGEST_TITLE || /[.;]\s/u.test(name) || ANY_CONTRACT.test(foldText(name).text)) return null;
  // A title all in capitals is no way to write a name, and which of its words keep theirs isn't known.
  if (/\p{Lu}/u.test(name) && !/\p{Ll}/u.test(name)) return null;
  return name;
}

/** What the opening says it is for: "… for the Qamar patient portal." */
function namedByOpening(text: string, from: number): string | null {
  const said = /\bfor the (\p{Lu}[^.,;()]{3,80})\.?\s*$/u.exec(text.slice(from).split(/(?<=\.)\s/u)[0] ?? '')?.[1]?.trim();
  return said && said.split(/\s+/u).length <= 10 ? said : null;
}

// -- Its two days. -------------------------------------------------------------------------------------------------

const BY = '(?:no later than|not later than|by|on|before|on or before)(?: the)?';
const WHOLE = '(?:works?|services?|project|scope of work|roll-?out)';
const AR_WHOLE = '(?:هذا|هذه|مده|العقد|الاتفاقيه|الاتفاق|التنفيذ|الاعمال|الخدمات|المشروع|سريان|العمل|بدء|تاريخ|من|في|يوم|اعتبارا|موعد|اقصاه|جميع|كافه)';

/** What stands before the day on which the whole of it begins. */
const STARTS = [
  new RegExp(`(?:^|[.:;"] ?)(?:this |the )?(?:agreement|contract|${WHOLE})(?: (?:term|period))? (?:shall |will )?(?:start|begin|commence|take effect|come into (?:force|effect))s? (?:on|from)(?: the)? ?$`, 'u'),
  new RegExp(`${WORD_START}(?:commencement|start) date(?: of (?:the |this )?(?:agreement|contract|${WHOLE}))?(?: (?:is|shall be|means)|:)(?: the)? ?$`, 'u'),
  new RegExp(`${WORD_START}[وف]?(?:تبدا|يبدا|تسري|يسري)(?: ${AR_WHOLE})+ ?$`, 'u'),
  new RegExp(`${WORD_START}تاريخ (?:البدء|المباشره|بدء (?:العمل|الاعمال|التنفيذ|العقد|الخدمات|المشروع)) ?(?:هو|في|:)? ?$`, 'u'),
];
/** "10 January 2027 ("the Start Date")". */
const CALLED_START = /^ ?\( ?"(?:the )?(?:start|commencement) date"|^ ?\(? ?"(?:تاريخ (?:البدء|المباشره))"/u;

/** What stands before the day by which the whole of it is done. */
const FINISHES = [
  new RegExp(`${WORD_START}(?:completion|end|expiry) date(?: of (?:the |this )?(?:agreement|contract|${WHOLE}))?(?: (?:is|shall be|means)|:)(?: the)? ?$`, 'u'),
  new RegExp(`${WORD_START}go-?live(?: [a-z]+){0,4}? (?:${BY}) ?$|${WORD_START}go-?live ?:? ?$`, 'u'),
  new RegExp(`${WORD_START}(?:complete|finish|deliver) (?:all |the whole of )?(?:of )?(?:the )?${WHOLE}(?: [a-z-]+){0,5}? ${BY} ?$`, 'u'),
  new RegExp(`${WORD_START}(?:the )?${WHOLE} (?:shall|must|will|is to|are to) be (?:fully )?(?:complete|completed|finished|delivered)(?: in full)? ${BY} ?$`, 'u'),
  new RegExp(`${WORD_START}(?:practical|final|substantial) completion(?: of (?:the )?${WHOLE})?(?:(?: (?:is due|shall (?:take place|be achieved)|shall be))? ${BY}|:)? ?$`, 'u'),
  new RegExp(`(?:^|[.:;"] ?)(?:this |the )?(?:agreement|contract|${WHOLE})(?: (?:term|period))?(?: [^.;]{0,80} and)? (?:shall |will )?(?:ends?|expires?|(?:remains? in force|continues?|runs?) until)(?: on| at| by)?(?: the)? ?$`, 'u'),
  new RegExp(`${WORD_START}(?:the )?(?:portal|platform|system|app|application|website|site|solution|software) (?:shall|will|must|is to) (?:go live|be live|launch|be (?:launched|in (?:service|operation|production)))(?: [a-z]+){0,6}? ${BY} ?$`, 'u'),
  new RegExp(`${WORD_START}[وف]?(?:تنتهي|ينتهي)(?: ${AR_WHOLE})+ ?$`, 'u'),
  new RegExp(`${WORD_START}[وف]?(?:يطلق|تطلق|اطلاق|تشغيل) (?:التطبيق|النظام|المنصه|البوابه|الموقع|البرنامج|المشروع)(?: [^ ,;.]+){0,5}? في موعد اقصاه ?$`, 'u'),
  new RegExp(`${WORD_START}[وف]?(?:ينجز|تنجز|يكتمل|تكتمل|تسلم|يسلم)(?: [^ ,;.]+){0,3}? (?:الاعمال|الخدمات|المشروع|نطاق العمل)(?: [^ ,;.]+){0,4}? (?:في موعد اقصاه|بحلول|قبل|في) ?$`, 'u'),
];
const CALLED_FINISH = /^ ?\( ?"(?:the )?(?:(?:project |contract |practical )?completion|end|expiry) date"|^ ?\(? ?"(?:تاريخ (?:الانتهاء|الانجاز))"/u;
/** What goes on once the work is done, so its days are no later part of it. */
const AFTERWARDS = /warrant|guarante|defect|retention|liabilit|bond|insurance|maintenance period|ضمان|كفاله|العيوب|تامين/u;
/** What makes a day hang on something else: it is the contract's day only if that comes. */
const DEPENDS = new RegExp(`${WORD_START}(?:if|unless|should the|in case|in the event|subject to|provided that|extend(?:s|ed)?|extensions?|renew(?:s|ed|al)?|options?|[وف]?(?:اذا|ان|لو|في حال|في حاله|ما لم|بشرط|شريطه|يجوز|يمدد|تمدد|تمديد|التمديد|يجدد|تجدد|تجديد|التجديد))${WORD_END}`, 'u');

interface Day {
  on: string;
  kind: DetailDocument['kind'];
  detail: DetailInWords;
  starts: boolean;
  finishes: boolean;
  afterwards: boolean;
}

function dayOf(document: DetailDocument, { clause, text }: DetailPassage, { on, sentence, at }: DetailPassage['days'][number]): Day {
  const quote = text.slice(...sentence);
  const before = foldText(text.slice(sentence[0], at[0])).text;
  const after = foldText(text.slice(at[1], sentence[1])).text;
  const whole = foldText(quote).text;
  const sure = !DEPENDS.test(whole);
  return {
    on,
    kind: document.kind,
    detail: { value: on, clause, quote, text, document: document.title },
    starts: sure && (CALLED_START.test(after) || STARTS.some((p) => p.test(before))),
    finishes: sure && (CALLED_FINISH.test(after) || FINISHES.some((p) => p.test(before))),
    afterwards: AFTERWARDS.test(whole),
  };
}

/** The one day of them. Where the contract gives two, neither is taken. */
const onlyDay = (days: readonly Day[]): Day | null => (days[0] && days.every((d) => d.on === days[0]!.on) ? (days.find((d) => d.kind === 'contract') ?? days[0]) : null);

/** The details of a project that the words of its contract give, `ours` being who starts it: they are never their own client. */
export function detailsInWords(documents: readonly DetailDocument[], ours: string | null = null): DetailsInWords {
  const contracts = documents.filter((d) => d.kind === 'contract');
  const texts = contracts.flatMap((d) => d.passages.map((p) => p.text));
  const opening = contracts.flatMap((document) => {
    const passage = document.passages.slice(0, 8).find((p) => partiesIn(p.text).length === 2);
    return passage ? [{ document, passage, parties: partiesIn(passage.text) }] : [];
  })[0];

  const client = opening ? clientAmong(opening.parties, texts) : null;
  const same = (a: string, b: string) => foldText(a).text === foldText(b).text;
  const first = contracts[0];
  const title = first?.passages.slice(0, 3).find((p) => p.heading && namedByTitle(p.heading));
  const forIt = opening ? namedByOpening(opening.passage.text, opening.parties[1]!.span[1]) : null;
  const name: DetailInWords | null =
    forIt && opening
      ? { value: forIt, clause: opening.passage.clause, quote: forIt, text: opening.passage.text, document: opening.document.title }
      : title && first
        ? { value: namedByTitle(title.heading!)!, clause: null, quote: namedByTitle(title.heading!)!, text: title.heading!, document: first.title }
        : null;

  const days = documents.flatMap((d) => d.passages.flatMap((p) => p.days.map((day) => dayOf(d, p, day))));
  const work = days.filter((d) => !d.afterwards);
  // The day it was made comes before the work and is none of its days.
  const made = new Set(days.filter((d) => opening && d.detail.text === opening.passage.text).map((d) => d.on));
  const start = onlyDay(days.filter((d) => d.starts));
  const finish = onlyDay(work.filter((d) => d.finishes));
  // Nothing of the work falls due before it begins, and nothing after all of it is done. Where something does, the words were of a part.
  const begins = start && work.every((d) => made.has(d.on) || d.on >= start.on) ? start : null;
  const ends = finish && work.every((d) => d.on <= finish.on) && (!begins || finish.on > begins.on) ? finish : null;
  return {
    name,
    client:
      client && opening && !(ours && same(client.name, ours))
        ? { value: client.name, clause: opening.passage.clause, quote: opening.passage.text.slice(...client.span), text: opening.passage.text, document: opening.document.title }
        : null,
    startsOn: begins?.detail ?? null,
    finishesOn: ends?.detail ?? null,
  };
}
