/**
 * The closure pack's words (docs/closure-and-portfolio.md sections 3.2, 4 and 14), composed from what
 * packages/domain and the server worked out; nothing here computes a figure. A count that can be nought has a
 * sentence of its own, and in an Arabic line a name keeps its own direction.
 */
import { detachWaw, setApart } from './arabicJoin';
import { clauseLabel } from './clauseLabel';
import { formatDate, formatMoneyMinor, formatNumber, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { moneyText } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).closure;
/** A name or a reason written in either language, kept in its own direction inside an Arabic line: as Deputy's lines read it. */
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
/** The same, as a page shows it: kept whole on one line, or set in «…» when too long to (`setApart`). Never in Deputy's lines. */
const apart = (locale: Locale, text: string) => (locale === 'ar' ? setApart(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

export type ClosurePhrase = keyof ReturnType<typeof words>['phrases'];

/** A counted phrase: items, flags, milestones, openings. English says "no items" for nought; Arabic has its own form. */
export function closurePhrase(locale: Locale, kind: ClosurePhrase, n: number): string {
  if (n === 0 && locale === 'en' && kind === 'items') return words(locale).noItems;
  return pluralise(locale, words(locale).phrases[kind], n);
}

/** What a pack's page says first (section 3.2), by where the pack stands. */
export type PackSentenceInput =
  /** `done`: the milestones done; with no item and none done, nothing is ready to hand over. */
  | { state: 'draft'; party: string; items: number; milestones: number; flags: number; done?: number }
  | { state: 'approved'; approvedOn: string }
  | { state: 'sent'; party: string; sentOn: string; answerBy: string }
  | { state: 'accepted'; on: string; name: string }
  | { state: 'signed'; on: string; copy: boolean }
  | { state: 'returned'; on: string; party: string; reason: string }
  | { state: 'cancelled'; party: string };

export function packSentence(locale: Locale, p: PackSentenceInput): string {
  const w = words(locale).sentence;
  switch (p.state) {
    case 'draft': {
      // A pack with no item is never called ready: it says there is nothing to hand over yet, and how many of its milestones are done.
      if (p.items === 0 && p.done === 0) return pluralise(locale, w.nothingYet, p.milestones);
      if (p.items === 0 && p.done !== undefined) {
        const said = p.done >= p.milestones ? pluralise(locale, w.noItemAllDone, p.milestones) : pluralise(locale, w.noItemYet, p.done, { total: formatNumber(locale, p.milestones) });
        return said;
      }
      const parts = { items: closurePhrase(locale, 'items', p.items), milestones: closurePhrase(locale, 'milestones', p.milestones), party: apart(locale, p.party) };
      const filled = p.flags === 0 ? interpolate(w.draftReady, parts) : interpolate(w.draft, { ...parts, flags: closurePhrase(locale, 'flags', p.flags) });
      // «و» stands apart before a bare name in Latin letters, as joinList writes it.
      const said = locale === 'ar' ? detachWaw(filled) : filled;
      // A sentence that opens with "no items" starts with a capital, as any other.
      return said.charAt(0).toLocaleUpperCase(locale) + said.slice(1);
    }
    case 'approved':
      return interpolate(w.approved, { date: longDate(locale, p.approvedOn) });
    case 'sent':
      return interpolate(w.sent, { party: apart(locale, p.party), date: longDate(locale, p.sentOn), due: longDate(locale, p.answerBy) });
    case 'accepted':
      return interpolate(w.accepted, { date: longDate(locale, p.on), name: apart(locale, p.name) });
    case 'signed':
      return interpolate(p.copy ? w.signed : w.signedNoCopy, { date: longDate(locale, p.on) });
    case 'returned':
      return interpolate(w.returned, { date: longDate(locale, p.on), party: apart(locale, p.party), reason: apart(locale, p.reason) });
    case 'cancelled':
      return interpolate(w.cancelled, { party: apart(locale, p.party) });
  }
}

/** The party's own representative's sentence for a sent pack: who handed it over, and by when to answer. */
export function packToPartySentence(locale: Locale, p: { org: string; sentOn: string; answerBy: string }): string {
  return interpolate(words(locale).sentence.toParty, { org: apart(locale, p.org), date: longDate(locale, p.sentOn), due: longDate(locale, p.answerBy) });
}

/**
 * The packs' list answers what each party receives: "1 closure pack: sent to Qamar Health Cluster, no answer yet."
 * `shared`: the reader is sent only the packs shared with them, so an empty list says that and no more.
 */
export function packsSummary(locale: Locale, packs: readonly { state: keyof ReturnType<typeof words>['list']['states']; party: string }[], shared = false): string {
  const w = words(locale).list;
  if (packs.length === 0) return shared ? w.noneShared : pluralise(locale, w.sentence, 0);
  const states = packs.map((p) => interpolate(w.states[p.state], { party: apart(locale, p.party) }));
  return interpolate(w.summary, { packs: pluralise(locale, w.counted, packs.length), states: states.join(locale === 'ar' ? '؛ ' : '; ') });
}

/** Code's own covering letter (section 11.1), used when Deputy is off and as the pack's first letter. */
export function codeLetter(locale: Locale, p: { party: string; org: string; agreement: string | null; answerBy: string }): string {
  const w = words(locale).letter;
  const params = { party: apart(locale, p.party), org: apart(locale, p.org), date: longDate(locale, p.answerBy) };
  return p.agreement ? interpolate(w.code, { ...params, agreement: apart(locale, p.agreement) }) : interpolate(w.codeNoAgreement, params);
}

/** The archive check's line for a pack sent with no answer (section 4.9). */
export function packAwaitingLine(locale: Locale, p: { number: number; party: string; sentOn: string }): string {
  return interpolate(words(locale).archive.awaiting, { k: formatNumber(locale, p.number), party: apart(locale, p.party), date: longDate(locale, p.sentOn) });
}

/** The refusal when an item changed since approval, naming it (section 4.4): a description's own full stop ends its part. */
export function itemChangedLine(locale: Locale, item: string): string {
  return interpolate(words(locale).errors.itemChanged, { item: apart(locale, item.replace(/[.。]\s*$/, '')) });
}

/** A pack link's line in the history (section 4.6): who made it, when it expires, and how often it was opened. */
export function packLinkLine(locale: Locale, l: { by: string; madeOn: string; expiresOn: string; opens: number; lastOpenedOn: string | null }): string {
  const w = words(locale).link;
  const params = { name: apart(locale, l.by), date: longDate(locale, l.madeOn), expires: longDate(locale, l.expiresOn) };
  if (l.opens === 0 || !l.lastOpenedOn) return interpolate(w.historyUnopened, params);
  return interpolate(w.history, { ...params, opens: closurePhrase(locale, 'opens', l.opens), last: longDate(locale, l.lastOpenedOn) });
}

/** Closing's handover met from a pack: "Closure pack accepted on {date} · {party}" (section 4.8). */
export function handoverMetLine(locale: Locale, h: { on: string; party: string; via: 'app' | 'paper' }): string {
  // «حزمة الإغلاق» is feminine: its verbs agree with it.
  const how = locale === 'ar' ? (h.via === 'app' ? 'قُبلت' : 'وُقِّعت') : h.via === 'app' ? 'accepted' : 'signed';
  return interpolate((locale === 'ar' ? ar : en).readinessReasons.handover_met, { how, date: longDate(locale, h.on), party: apart(locale, h.party) });
}

/** The title of a pack as lists show it: "Closure pack {k} to {party}". */
export function packTitle(locale: Locale, p: { number: number; party: string }): string {
  return interpolate(words(locale).packTitle, { k: formatNumber(locale, p.number), party: apart(locale, p.party) });
}

// ---------------------------------------------------------------------------------------------
// The pack's lines, numbered H1… (section 4.3): the document shows them, and Deputy's letter cites them.

const archiveWords = (locale: Locale) => (locale === 'ar' ? ar : en).archive;
/** A word that opens a label, used inside an English line: in lower case there. */
const inLine = (locale: Locale, s: string) => (locale === 'en' ? s.charAt(0).toLowerCase() + s.slice(1) : s);
/** A title's own full stop, dropped where the title is part of a line. */
const bare = (s: string) => s.replace(/[.。]\s*$/, '');

/** A picked item, as the pack holds it. */
export interface PackItemWords {
  type: 'source' | 'file' | 'plan' | 'outgoing' | 'task_file';
  title: string;
  description: string | null;
  kind: string;
  label: string | null;
  version: number | null;
  versions: number | null;
  lifecycle: string;
  datedOn: string;
}

/** The two plans whose names Deputy reads as they were when its letters were recorded; every page and file uses the plan's one name. */
const RECORDED_PLAN_NAMES: Record<Locale, Record<string, string>> = { en: { charter: 'Project charter' }, ar: { schedule: 'خط أساس الجدول' } };

/** An item's name in the lines Deputy reads. */
const recordedItemName = (locale: Locale, i: Pick<PackItemWords, 'type' | 'title' | 'kind' | 'label'>): string =>
  (i.type === 'plan' ? RECORDED_PLAN_NAMES[locale][i.kind] : undefined) ?? packItemName(locale, i);

/** An item's name: a plan version by its plan's name, a document by its number and title, a file by its title. */
export function packItemName(locale: Locale, i: Pick<PackItemWords, 'type' | 'title' | 'kind' | 'label'>): string {
  const a = archiveWords(locale);
  if (i.type === 'plan') return ((locale === 'ar' ? ar : en).planKinds as Record<string, string>)[i.kind] ?? i.title;
  if (i.type === 'outgoing') {
    const label = interpolate((a.outgoingLabels as Record<string, string>)[i.kind] ?? '{n}', { n: i.label ? formatNumber(locale, Number(i.label)) : '' }).trim();
    return i.title && i.title !== label ? `${label}: ${own(locale, bare(i.title))}` : label;
  }
  return own(locale, bare(i.title));
}

/** An item's kind in words: a file's kind, or what the item is. */
export function packItemKind(locale: Locale, i: Pick<PackItemWords, 'type' | 'kind'>): string {
  const a = archiveWords(locale);
  if (i.type === 'file' || i.type === 'task_file') return (a.fileKinds as Record<string, string>)[i.kind] ?? words(locale).kinds.task_file;
  return words(locale).kinds[i.type];
}

/**
 * An item's name and kind as a page shows them (the link page, "What goes in", the document's lines), where
 * the kind is said beside the name: a report or minutes by its own title alone, not "Report: {title}", and a
 * document sent by its own kind ("Payment request"), not "Document sent". The lines Deputy reads keep
 * the names and kinds its recorded evaluation read.
 */
export function packItemShownName(locale: Locale, i: Pick<PackItemWords, 'type' | 'title' | 'kind' | 'label'>): string {
  const a = archiveWords(locale);
  const label = (a.outgoingLabels as Record<string, string>)[i.kind] ?? '';
  if (i.type === 'outgoing' && i.title && !label.includes('{n}')) return own(locale, bare(i.title));
  const name = packItemName(locale, i);
  // "CR-1" is Latin: left bare, it would set an Arabic line running left to right. It keeps its own direction, and the line keeps the page's.
  return locale === 'ar' ? name.replace(/^[A-Z]+-\d+/, (number) => isolate(number)) : name;
}

export function packItemShownKind(locale: Locale, i: Pick<PackItemWords, 'type' | 'kind'>): string {
  if (i.type === 'outgoing') return (words(locale).kinds.sent as Record<string, string>)[i.kind] ?? words(locale).kinds.outgoing;
  return packItemKind(locale, i);
}

/** An item's lifecycle word, as the lines Deputy reads have it. */
const packLifecycle = (locale: Locale, lifecycle: string) => (archiveWords(locale).lifecycle as Record<string, string>)[lifecycle] ?? lifecycle;

/** What went out was sent, but a report is given: a state goes by the verb of its own button, here as on the report's page. */
export const packItemGiven = (i: Pick<PackItemWords, 'type' | 'kind' | 'lifecycle'>): boolean => i.type === 'outgoing' && i.kind === 'report' && i.lifecycle === 'sent';

/** An item's state in words, as a page or a file shows it. */
export const packItemState = (locale: Locale, i: Pick<PackItemWords, 'type' | 'kind' | 'lifecycle'>): string => (packItemGiven(i) ? (locale === 'ar' ? ar : en).reports.page.statuses.sent : packLifecycle(locale, i.lifecycle));

export interface PackLinesInput {
  organisation: string;
  party: { name: string };
  agreement: string | null;
  number: number;
  preparedOn: string;
  milestones: readonly {
    name: string;
    dueOn: string | null;
    clause: string | null;
    done?: boolean;
    doneOn: string | null;
    acceptance: { how: 'app' | 'deemed' | 'recorded' | 'delivered' | 'none'; on: string | null; by: string | null; clause: string | null };
  }[];
  items: readonly PackItemWords[];
  payments: readonly { number: number; instalment: string; amountMinor: string; digits: number; currency: string; sentOn: string; paidOn: string | null }[];
  open: readonly { type: 'commitment' | 'change' | 'duty' | 'entry'; text: string; on: string | null }[];
}

/** A milestone's acceptance as the pack words it (section 4.3). */
export function packAcceptance(locale: Locale, a: PackLinesInput['milestones'][number]['acceptance']): string {
  const w = words(locale).document.acceptance;
  const date = a.on ? longDate(locale, a.on) : '';
  switch (a.how) {
    case 'app':
      return interpolate(w.app, { date, name: own(locale, a.by ?? '') });
    case 'recorded':
      return interpolate(w.recorded, { date, name: own(locale, a.by ?? '') });
    case 'deemed':
      return interpolate(w.deemed, { date, clause: own(locale, a.clause ?? '') });
    case 'delivered':
      return interpolate(w.delivered, { date });
    case 'none':
      return w.none;
  }
}

/** A milestone's line: its due date and clause, the day it was done, and its acceptance. */
export function packMilestoneLine(locale: Locale, m: PackLinesInput['milestones'][number], shown = false): string {
  const w = words(locale).document;
  // Shown in Arabic, the clause reads in the reader's language, «البند 4.3»; Deputy reads it as its recorded evaluation read it.
  const clause = (c: string) => (shown && locale === 'ar' ? clauseLabel(locale, c) : own(locale, c));
  const parts = [
    m.dueOn ? (m.clause ? interpolate(w.dueUnder, { date: longDate(locale, m.dueOn), clause: clause(m.clause) }) : interpolate(w.due, { date: longDate(locale, m.dueOn) })) : null,
    m.doneOn ? interpolate(w.done, { date: longDate(locale, m.doneOn) }) : m.done ? w.doneNoDate : w.notDone.replace(/[.]$/, ''),
    m.doneOn || m.done || m.acceptance.how !== 'none' ? packAcceptance(locale, m.acceptance).replace(/[.]$/, '') : null,
  ]
    .filter((x): x is string => Boolean(x))
    // A part of the line, not a sentence of its own.
    .map((x) => inLine(locale, x));
  return `${own(locale, m.name)}: ${parts.join(locale === 'ar' ? '؛ ' : '; ')}.`;
}

/** An item's line: its name, kind, lifecycle and date, and its version when it has more than one. `shown`: in a page's words (`packItemShownName`). */
export function packItemLine(locale: Locale, i: PackItemWords, shown = false): string {
  const w = words(locale).document;
  const name = shown ? packItemShownName(locale, i) : recordedItemName(locale, i);
  const kind = shown ? packItemShownKind(locale, i) : packItemKind(locale, i);
  const line = interpolate(w.itemLine, { name, kind: inLine(locale, kind), lifecycle: inLine(locale, shown ? packItemState(locale, i) : packLifecycle(locale, i.lifecycle)), date: longDate(locale, i.datedOn) });
  const version = i.version && i.versions && i.versions > 1 ? `${locale === 'ar' ? '، ' : ', '}${inLine(locale, interpolate(w.itemVersion, { k: formatNumber(locale, i.version), n: formatNumber(locale, i.versions) }))}` : '';
  return `${line}${version}.`;
}

/** A payment request's line: its number, instalment, amount, the day it was sent and whether it was paid. */
export function packPaymentLine(locale: Locale, p: PackLinesInput['payments'][number], shown = false): string {
  const w = words(locale).document;
  // Shown in Arabic, the amount reads as every page writes money, «360,000.00 ريال»; Deputy reads it as its recorded evaluation read it.
  const money = shown && locale === 'ar' ? moneyText(locale, BigInt(p.amountMinor), { currency: p.currency, digits: p.digits }) : formatMoneyMinor(locale, p.amountMinor, p.digits, p.currency);
  const head = interpolate(w.payment, { instalment: `${interpolate(w.paymentNumber, { n: formatNumber(locale, p.number) })}${p.instalment ? ` (${own(locale, p.instalment)})` : ''}`, amount: money, date: longDate(locale, p.sentOn) });
  return `${head}${locale === 'ar' ? '؛ ' : '; '}${inLine(locale, p.paidOn ? `${interpolate(w.paid, { date: longDate(locale, p.paidOn) })}.` : w.notPaid)}`;
}

/** A line still open and handed on. */
export function packOpenLine(locale: Locale, l: PackLinesInput['open'][number]): string {
  const w = words(locale).document.openLine;
  return interpolate(w[l.type], { text: own(locale, l.text), date: l.on ? longDate(locale, l.on) : '' });
}

/** The heading line: who hands over to whom, under what, and the pack's number and date. */
export function packHeadingLine(locale: Locale, p: Pick<PackLinesInput, 'organisation' | 'party' | 'agreement' | 'number' | 'preparedOn'>): string {
  const w = words(locale).document;
  const from = inLine(locale, interpolate(w.from, { org: own(locale, p.organisation), party: own(locale, p.party.name) }));
  const under = p.agreement ? ` ${inLine(locale, interpolate(w.agreement, { agreement: own(locale, p.agreement) }))}` : '';
  return `${w.heading} ${from}${under}${locale === 'ar' ? '؛ ' : '; '}${inLine(locale, interpolate(w.numbered, { k: formatNumber(locale, p.number), date: longDate(locale, p.preparedOn) }))}.`;
}

export interface PackLine {
  ref: string;
  kind: 'heading' | 'milestone' | 'item' | 'payment' | 'open';
  text: string;
  /** A milestone's or an item's name as its line gives it, so the letter's checks read a sentence naming it as about it. */
  name?: string;
  /** A milestone whose line says it was accepted. */
  accepted?: boolean;
  /** A milestone whose line says it was done: it has a done day. */
  done?: boolean;
  /** A milestone whose line says it was delivered, accepted or not. */
  delivered?: boolean;
  /** Shown lines only: the record's name the line opens with, which a page links to its record and leaves the rest as text. */
  lead?: string;
}

/**
 * The pack's lines H1…, in one language, as Deputy reads them. `shown`: as the document shows them, an item
 * named and kinded in a page's words, each line with the name it opens with; Deputy is always given the
 * lines without it, as its recorded evaluation read them.
 */
export function packLetterLines(locale: Locale, p: PackLinesInput, opts: { shown?: boolean } = {}): PackLine[] {
  const shown = opts.shown === true;
  const lead = (text: string) => (shown ? { lead: text } : {});
  const out: Omit<PackLine, 'ref'>[] = [{ kind: 'heading', text: packHeadingLine(locale, p) }];
  for (const m of p.milestones) {
    out.push({
      kind: 'milestone',
      text: packMilestoneLine(locale, m, shown),
      name: m.name,
      accepted: m.acceptance.how === 'app' || m.acceptance.how === 'recorded' || m.acceptance.how === 'deemed',
      done: m.done ?? m.doneOn !== null,
      delivered: m.acceptance.how !== 'none',
      ...lead(own(locale, m.name)),
    });
  }
  for (const i of p.items) out.push({ kind: 'item', text: packItemLine(locale, i, shown), name: (shown ? packItemName : recordedItemName)(locale, i).replace(/[\u2066-\u2069]/g, ''), ...lead(packItemShownName(locale, i)) });
  for (const pay of p.payments) out.push({ kind: 'payment', text: packPaymentLine(locale, pay, shown), ...lead(interpolate(words(locale).document.paymentNumber, { n: formatNumber(locale, pay.number) })) });
  if (p.open.length === 0) out.push({ kind: 'open', text: interpolate(words(locale).document.nothingOpen, { party: own(locale, p.party.name) }) });
  else for (const l of p.open) out.push({ kind: 'open', text: packOpenLine(locale, l), ...lead(own(locale, l.text)) });
  return out.map((l, i) => ({ ref: `H${i + 1}`, ...l }));
}
