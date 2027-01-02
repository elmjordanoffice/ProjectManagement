/**
 * A new project's name, its client and its two days, read out of the contract's own words by code alone
 * (docs/delivery-and-agile.md section 4.2): there within seconds, with Deputy and without. Each is given only where the
 * contract says it in so many words, with the clause it stands in. Whatever is said in two ways, or of a part of the work
 * alone, is left out: a field that is empty is typed in a moment, and one that is wrong may never be noticed. For a name and a client
 * that are left out the contract's own words are offered, and a person picks (`offersInWords`).
 */
import { foldText, sourceSpan, WORD_END, WORD_START } from './textFold';

export interface DetailPassage {
  clause: string | null;
  heading: string | null;
  text: string;
  /** Each day it writes: its sentence in the text, and its own place there. One that can be read two ways has both, and fills in nothing. */
  days: readonly { on: string; or?: string; sentence: readonly [number, number]; at: readonly [number, number] }[];
}

export interface DetailDocument {
  title: string;
  kind: 'contract' | 'annex';
  /** All of it as it is written, one line to a paragraph: its title and its parties stand before the first clause. */
  text: string;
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
const REGISTERED = /,? (?:\(|a (?:company|limited|public|private|joint|government|corporation|partnership|body|closed|saudi)|an? [a-z]+ (?:company|entity|corporation)|whose |having |registered |incorporated |established |organi[sz]ed |represented |with (?:its|commercial|registered|offices?) |holding |located |of p\.?o|trading as |acting (?:by|through) |و?(?:سجل|بموجب سجل|المسجله?|مسجله?|و?يمثلها|و?يمثله|و?مقرها|و?مقره|و?عنوانها|و?عنوانه|شركه سعوديه)(?: |$)).*$/u;
/** Who signs for somebody else isn't the one the work is for, and whom of the two the contract means isn't said by the name alone. */
const FOR_ANOTHER = new RegExp(`${WORD_START}(?:on behalf of|نيابه عن|بالنيابه عن)${WORD_END}`, 'u');
const LONGEST_NAME = 120;
/** "between the Ministry of Health and": a small "the" is the sentence's own, and no part of the name. */
const withoutThe = (text: string, span: { start: number; end: number }) => (text.startsWith('the ', span.start) ? { ...span, start: span.start + 4 } : span);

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
    const lead = /^(?:[ .,:;-]|and |\(?[12][).-] ?|(?:اولا|ثانيا) ?:)*/u.exec(before)![0].length;
    const joined = found.length && /^و(?=\p{L}{2})/u.test(before.slice(lead)) ? 1 : 0;
    const name = before.slice(lead + joined).replace(REGISTERED, '').replace(/[ ,:;-]+$/u, '');
    const start = at + lead + joined;
    at = m.index + m[0].length;
    if (name.length < 2 || FOR_ANOTHER.test(name)) return [];
    const span = withoutThe(text, sourceSpan(folded, start, start + name.length));
    const written = text.slice(span.start, span.end);
    if (written.length > LONGEST_NAME || /[.;]\s/u.test(written) || !/^(?:\p{Lu}|\p{Lo}|\d)/u.test(written)) return [];
    found.push({ called: m[1]!.trim(), name: written, span: [span.start, sourceSpan(folded, m.index, at).end] });
  }
  return found.length === 2 ? found : [];
}

/** So far a contract's opening goes: its title, its number, and whom it is between. */
const OPENING = 3000;
const linesOf = (text: string): string[] => text.slice(0, OPENING).split(/\n+/u).flatMap((line) => line.trim() || []);

/** "Client: Sidra Utilities Company", «الطرف الثاني: جمعية نسيم الخيرية (العميل)»: a side, and who it is. */
const PARTY_LINE = /^([^:]{2,40})\s*:\s*([^:]{2,160})$/u;
/** Words that say something of a party, and are none of its name. */
const SAYS_MORE = new RegExp(`${WORD_START}(?:shall|must|will|may|means|is|are|has|have|that|which|who|on behalf of|هو|هي|يقصد|تعني|يعني|يلتزم|تلتزم|الذي|التي|نيابه عن)${WORD_END}|,(?! ?(?:ltd|llc|l\\.l\\.c|inc|w\\.l\\.l|co|plc)\\.?$)`, 'u');

/** The client, where each side stands on a line of its own with what it is. A side that is only counted is nobody, and so is a client whose supplier isn't named beside it. */
function clientOnItsLine(text: string): { name: string; line: string } | null {
  const clients = new Map<string, { name: string; line: string }>();
  let supplier = false;
  for (const line of linesOf(text)) {
    const said = PARTY_LINE.exec(line);
    if (!said) continue;
    const bracketed = /\(([^()]+)\)/u;
    const roles = [said[1]!.replace(bracketed, ''), bracketed.exec(said[1]!)?.[1], /\(([^()]+)\)[.\s]*$/u.exec(said[2]!)?.[1]].map((role) => foldText(role ?? '').text.replace(/^the /u, '').replace(/["']/gu, '').trim());
    const name = said[2]!.replace(/\s*\(.*$/u, '').replace(/[\s;؛]+$/u, '');
    const written = foldText(name).text;
    if (roles.some((role) => SUPPLIER.test(role))) supplier = true;
    else if (!roles.some((role) => CLIENT.test(role))) continue;
    else if (!/^(?:\p{Lu}|\p{Lo}|\d)/u.test(name) || !/\p{L}{2}/u.test(name) || SAYS_MORE.test(written)) return null;
    else clients.set(written, { name, line });
  }
  return supplier && clients.size === 1 ? [...clients.values()][0]! : null;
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

/** "Project: Branch signage renewal", «اسم المشروع: تطوير مركز الاتصال». */
const NAME_LINE = /^(?:(?:project|contract)(?: (?:name|title))?|(?:name|title) of (?:the )?(?:project|contract)|اسم (?:المشروع|العقد)|عنوان (?:المشروع|العقد)|المشروع)$/u;
/** A number, a day or a sentence: what holds one of these is more than a name. */
const NO_NAME = /[.;]\s|(?:^|\s)(?:No\.?|رقم)\s*\p{N}|\p{N}{1,2}[./-]\p{N}{1,2}[./-]\p{N}{2,4}/iu;
const LONGEST_TITLE = 100;

/** The name that stands beside its label, where the contract gives one and no other. */
function nameOnItsLine(text: string): { name: string; line: string } | null {
  const names = new Map<string, { name: string; line: string }>();
  for (const line of linesOf(text)) {
    const said = /^([^:]{2,40})\s*:\s*(.+)$/u.exec(line);
    if (!said || !NAME_LINE.test(foldText(said[1]!).text.trim())) continue;
    const name = said[2]!.replace(/[\s.:،-]+$/u, '');
    // One word is a code or a kind as often as a name.
    if (name.length > LONGEST_TITLE || !/^(?:\p{Lu}|\p{Lo}|\p{N})/u.test(name) || !/\p{L}\S*\s+\S*\p{L}/u.test(name) || NO_NAME.test(name)) return null;
    names.set(foldText(name).text, { name, line });
  }
  return names.size === 1 ? [...names.values()][0]! : null;
}

/** "Services agreement: Wadi Ghaim refill app": what stands before the colon is the kind of contract, and the rest is what it is for. */
const KIND_THEN = /^(?:[^:]{0,60}(?:agreement|contract)|(?:ال)?(?:عقد|اتفاقية)[^:]{0,60})\s*:\s*(.+)$/iu;
/** The same said in one: "Mobile Application Development Contract", "Consultancy Agreement for a Household Survey", «عقد تطوير تطبيق جوال». */
const KIND_LAST = /^(.+?)\s+(?:agreement|contract)$/iu;
const KIND_FIRST = /^(?:(?:[^:]{1,60}\s)?(?:agreement|contract)\s+for(?:\s+(?:the|an?))?|(?:ال)?(?:عقد|اتفاقية))\s+(.+)$/iu;
/** Words that say how two sides work together and nothing of what for: "Master Services", «تقديم الخدمات الاستشارية». */
const KIND_ONLY = /^(?:(?:the|a|and|of|for|main|master|framework|general|standard|amended|restated|professional|managed|services?|supply|support|maintenance|hosting|software|licen[cs]e|consultancy|consulting|engineering|construction|works?|purchase|lease|rental|outsourcing|partnership|cooperation|sub-?contract|mutual|non-?disclosure|disclosure|confidentiality|level|memorandum|understanding|order|[وب]?(?:ال)?(?:تقديم|توفير|تنفيذ|خدمات|خدمه|مستوي|سريه|تفاهم|استشاريه|اعمال|توريد|شراء|صيانه|تشغيل|ايجار|شراكه|تعاون|اطاري|اطاريه|عام|عامه|مقاوله|الباطن|من))(?: |$))+$/u;

const DATED = /(?:^|\s)(?:dated|بتاريخ)(?:\s|$)/iu;

/** What the contract's title says it is for, where that is more than the kind of contract it is. */
function nameInTitle(text: string): { name: string; line: string } | null {
  const [only, ...more] = titleOf(text);
  if (!only || more.length) return null;
  const name = (KIND_THEN.exec(only.name) ?? KIND_LAST.exec(only.name) ?? KIND_FIRST.exec(only.name))?.[1]?.trim();
  return name && /^(?:\p{Lu}|\p{Lo}|\p{N})/u.test(name) && /\p{L}\S*\s+\S*\p{L}/u.test(name) && !KIND_ONLY.test(foldText(name).text) && !DATED.test(name) ? { name, line: only.line } : null;
}

// -- Its two days. -------------------------------------------------------------------------------------------------

const BY = '(?:no later than|not later than|by|on|before|on or before)(?: the)?';
const WHOLE = '(?:works?|services?|project|scope of work|roll-?out)';
const AR_WHOLE = '(?:هذا|هذه|مده|العقد|الاتفاقيه|الاتفاق|التنفيذ|الاعمال|الخدمات|المشروع|سريان|العمل|بدء|تاريخ|من|في|يوم|اعتبارا|موعد|اقصاه|جميع|كافه)';

/** What a date's name follows where it is the whole contract's: "the start date", and not "phase 1 start date". */
const ITS = `(?:^|[.:;"(] ?|${WORD_START}(?:the|a|its|agreed|contract|agreement|project|services?|works?) )`;
/** A word that makes it of a part, and one that makes it no more than a hope. */
const OF_A_PART = new RegExp(`${WORD_START}(?:phases?|stages?|lots?|batch(?:es)?|tranches?|sections?|parts?|pilots?|trials?|interim|[وف]?(?:ال)?(?:مرحله|مراحل|دفعه|جزء|تجريبي|تجريبيه|مرحليه))${WORD_END}`, 'u');

/** What stands before the day on which the whole of it begins. */
const STARTS = [
  new RegExp(`(?:^|[.:;"] ?)(?:this |the )?(?:agreement|contract|${WHOLE})(?: (?:term|period))? (?:shall |will )?(?:starts?|begins?|commences?|takes? effect|comes? into (?:force|effect)) (?:on|from)(?: the)? ?$`, 'u'),
  new RegExp(`${ITS}(?:commencement|start) date(?: of (?:the |this )?(?:agreement|contract|${WHOLE}))?(?: (?:is|shall be|means)|:)(?: the)? ?$`, 'u'),
  new RegExp(`${WORD_START}[وف]?(?:تبدا|يبدا|تسري|يسري)(?: ${AR_WHOLE})+ ?$`, 'u'),
  new RegExp(`${WORD_START}تاريخ (?:البدء|المباشره|بدء (?:العمل|الاعمال|التنفيذ|العقد|الخدمات|المشروع)) ?(?:هو|في|:)? ?$`, 'u'),
];
/** "10 January 2027 ("the Start Date")". */
const CALLED_START = /^ ?\( ?"(?:the )?(?:start|commencement) date"|^ ?\(? ?"(?:تاريخ (?:البدء|المباشره))"/u;

/** What stands before the day by which the whole of it is done. */
const FINISHES = [
  new RegExp(`${ITS}(?:completion|end|expiry) date(?: of (?:the |this )?(?:agreement|contract|${WHOLE}))?(?: (?:is|shall be|means)|:)(?: the)? ?$`, 'u'),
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
/** What makes a day hang on something else, or takes it back: it is the contract's day only if that comes, or no more. */
const DEPENDS = new RegExp(
  `${WORD_START}(?:whichever|planned|expected|estimated|anticipated|provisional(?:ly)?|tentative(?:ly)?|approximately|deleted?|replace[ds]?|superseded?|amended|instead|no longer|[وف]?(?:ايهما|المتوقع|المتوقعه|المخطط|تقريبا|يحذف|تحذف|حذف|يستبدل|تستبدل|استبدال|بدلا)|if|unless|should the|in case|in the event|subject to|provided that|extend(?:s|ed)?|extensions?|renew(?:s|ed|al)?|options?|[وف]?(?:اذا|ان|لو|في حال|في حاله|ما لم|بشرط|شريطه|يجوز|يمدد|تمدد|تمديد|التمديد|يجدد|تجدد|تجديد|التجديد))${WORD_END}`,
  'u',
);

interface Day {
  /** The day, and the one it may be instead. */
  on: readonly [string] | readonly [string, string];
  kind: DetailDocument['kind'];
  detail: DetailInWords;
  starts: boolean;
  finishes: boolean;
  afterwards: boolean;
}

function dayOf(document: DetailDocument, { clause, text }: DetailPassage, { on, or, sentence, at }: DetailPassage['days'][number]): Day {
  const quote = text.slice(...sentence);
  const before = foldText(text.slice(sentence[0], at[0])).text;
  const after = foldText(text.slice(at[1], sentence[1])).text;
  const whole = foldText(quote).text;
  const sure = !DEPENDS.test(whole) && !OF_A_PART.test(before);
  return {
    on: or ? [on, or] : [on],
    kind: document.kind,
    detail: { value: on, clause, quote, text, document: document.title },
    starts: sure && (CALLED_START.test(after) || STARTS.some((p) => p.test(before))),
    finishes: sure && (CALLED_FINISH.test(after) || FINISHES.some((p) => p.test(before))),
    afterwards: AFTERWARDS.test(whole),
  };
}

/** The one day of them. Where the contract gives two, or one that can be read two ways, there is none. */
const onlyDay = (days: readonly Day[]): Day | null =>
  days[0] && days.every((d) => d.on.length === 1 && d.on[0] === days[0]!.on[0]) ? (days.find((d) => d.kind === 'contract') ?? days[0]) : null;

/** The details of a project that the words of its contract give, `ours` being who starts it: they are never their own client. */
export function detailsInWords(documents: readonly DetailDocument[], ours: string | null = null): DetailsInWords {
  const contracts = documents.filter((d) => d.kind === 'contract');
  const texts = contracts.flatMap((d) => d.passages.map((p) => p.text));
  const opening = contracts.flatMap((document) => {
    const passage = document.passages.slice(0, 8).find((p) => partiesIn(p.text).length === 2);
    if (passage) return [{ document, text: passage.text, clause: passage.clause, parties: partiesIn(passage.text) }];
    // Each party on a line of its own is a clause of its own to the reader, and together they are the opening.
    const parties = partiesIn(document.text.slice(0, OPENING));
    return parties.length === 2 ? [{ document, text: document.text.slice(0, parties[1]!.span[1]).trimEnd(), clause: null, parties }] : [];
  })[0];

  const same = (a: string, b: string) => foldText(a).text === foldText(b).text;
  const called = opening ? clientAmong(opening.parties, texts) : null;
  const clients: DetailInWords[] = [
    ...(called && opening ? [{ value: called.name, clause: opening.clause, quote: opening.text.slice(...called.span), text: opening.text, document: opening.document.title }] : []),
    ...contracts.flatMap((document) => {
      const own = clientOnItsLine(document.text);
      return own ? [{ value: own.name, clause: null, quote: own.line, text: own.line, document: document.title }] : [];
    }),
  ];
  const client = clients[0] && clients.every((c) => same(c.value, clients[0]!.value)) && !(ours && same(clients[0].value, ours)) ? clients[0] : null;
  const names = contracts.flatMap((document): DetailInWords[] => {
    const own = nameOnItsLine(document.text) ?? nameInTitle(document.text);
    return own ? [{ value: own.name, clause: null, quote: own.name, text: own.line, document: document.title }] : [];
  });
  const name = names[0] && names.every((n) => same(n.value, names[0]!.value)) ? names[0] : null;

  const days = documents.flatMap((d) => d.passages.flatMap((p) => p.days.map((day) => dayOf(d, p, day))));
  const work = days.filter((d) => !d.afterwards);
  // The day it was made comes before the work and is none of its days.
  const made = new Set(days.filter((d) => opening?.text.includes(d.detail.text)).flatMap((d) => d.on));
  const start = onlyDay(days.filter((d) => d.starts));
  const finish = onlyDay(work.filter((d) => d.finishes));
  // Nothing of the work falls due before it begins, and nothing after all of it is done. Where something does, the words were of a part.
  const begins = start && work.every((d) => d.on.every((on) => made.has(on) || on >= start.on[0])) ? start : null;
  const ends = finish && work.every((d) => d.on.every((on) => on <= finish.on[0])) && (!begins || finish.on[0] > begins.on[0]) ? finish : null;
  return {
    name,
    client,
    startsOn: begins?.detail ?? null,
    finishesOn: ends?.detail ?? null,
  };
}

// -- What is offered where it doesn't say. -------------------------------------------------------------------------

/** What a person may pick from, copied word for word from the contract, so that nothing in it is a guess. */
export interface OffersInWords {
  /** The lines of its own title. */
  names: DetailInWords[];
  /** Its parties, but for whoever starts the project: two or three, or the one that is left. */
  clients: DetailInWords[];
}

const MOST_NAMES = 2;
const MOST_PARTIES = 3;
/** Where the title is over: a clause, or whom the contract is between. */
const CLAUSE_LINE = /^(?:[(\[]?\p{N}{1,2}[).:\]\s-]|(?:article|clause|section|schedule|annex|appendix)\s|(?:ال)?(?:ماده|بند|ملحق)\s)/u;
const role = (said: string): string => foldText(said).text.replace(/^the /u, '').replace(/["']/gu, '').trim();
const isParty = (said: string): boolean => [role(said), role(said).replace(/s$/u, '')].some((r) => CLIENT.test(r) || SUPPLIER.test(r) || r in COUNTED);
/** "between Khaleej Marina Authority (Customer) and Nabd Controls (Service Provider)": each name ends where its bracket begins. */
const BRACKETED = /([^().;]{3,120}?),? ?\([^()]{1,60}\),? (?:and |و)([^().;]{3,120}?),? ?\(/uy;

/** The lines a contract begins with that can be a name. */
function titleOf(text: string): { name: string; line: string }[] {
  const found: { name: string; line: string }[] = [];
  for (const line of linesOf(text)) {
    const folded = foldText(line).text;
    const label = PARTY_LINE.exec(line)?.[1];
    if (found.length === MOST_NAMES || CLAUSE_LINE.test(folded) || BETWEEN.test(folded) || (label && isParty(label)) || line.length > LONGEST_TITLE || /[.؛;]$/u.test(line)) break;
    const said = /^([^:]{2,40})\s*:\s*(.+)$/u.exec(line);
    const name = (said && NAME_LINE.test(foldText(said[1]!).text.trim()) ? said[2]! : line).replace(/^for (?:the )?/iu, '');
    if (/^(?:\p{Lu}|\p{Lo}|\p{N})/u.test(name) && /\p{L}\S*\s+\S*\p{L}/u.test(name) && !/[,،:]$/u.test(name) && !NO_NAME.test(name)) found.push({ name, line });
  }
  return found;
}

/** Everybody a contract names as a party of it, however it names them. */
function partiesOf(document: DetailDocument): DetailInWords[] {
  const about = { clause: null, document: document.title };
  for (const { clause, text } of [...document.passages.slice(0, 8), { clause: null, text: document.text.slice(0, OPENING) }]) {
    const called = partiesIn(text);
    if (called.length) return called.map((p) => ({ ...about, clause, value: p.name, quote: text.slice(...p.span), text: text.slice(0, called[1]!.span[1]) }));
    const folded = foldText(text);
    const from = BETWEEN.exec(folded.text);
    BRACKETED.lastIndex = from ? from.index + from[0].length : 0;
    const two = from && BRACKETED.exec(folded.text);
    if (!two) continue;
    const second = two.index + two[0].lastIndexOf(two[2]!);
    const at = [sourceSpan(folded, two.index, two.index + two[1]!.length), sourceSpan(folded, second, second + two[2]!.length)];
    return at.map((span) => withoutThe(text, span)).map(({ start, end }) => ({ ...about, clause, value: text.slice(start, end), quote: text.slice(start, end), text: text.slice(0, at[1]!.end) }));
  }
  return linesOf(document.text).flatMap((line) => {
    const [, label, who] = PARTY_LINE.exec(line) ?? [];
    const name = who?.replace(/\s*\(.*$/u, '').replace(/[\s;؛]+$/u, '');
    return label && name && isParty(label.replace(/\s*\(.*$/u, '')) ? [{ ...about, value: name, quote: name, text: line }] : [];
  });
}

/** What the contract's own words offer for a name and a client that they don't say plainly. `ours` is never offered as its own client. */
export function offersInWords(documents: readonly DetailDocument[], ours: string | null = null): OffersInWords {
  const contracts = documents.filter((d) => d.kind === 'contract');
  const once = (all: readonly DetailInWords[]) => [...new Map(all.map((one) => [foldText(one.value).text, one] as const).reverse()).values()].reverse();
  const names = once(contracts.flatMap((document) => titleOf(document.text).map(({ name, line }) => ({ value: name, clause: null, quote: name, text: line, document: document.title }))));
  const parties = once(contracts.flatMap(partiesOf));
  const clients = parties.filter((p) => foldText(p.value).text !== foldText(ours ?? '').text);
  return { names: names.slice(0, MOST_NAMES), clients: parties.length < 2 || clients.length > MOST_PARTIES ? [] : clients };
}
