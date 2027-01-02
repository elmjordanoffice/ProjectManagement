/**
 * A payment request laid out for Word, PDF or copying (docs/living-plans.md 6.2). The document
 * holds citation ids; the quotes are read when it is laid out, under the reader's own access, and a
 * quote the reader may not read shows as its clause number only. Every figure is formatted from the
 * whole minor units code computed, never from a floating-point number.
 */
import type { OutgoingContent } from '@almodeer/domain';
import { clauseNumber, formatDate, formatMoneyMinor, interpolate, intlTag, isolate, messages, pluralise, type Locale } from '@almodeer/i18n';
import type { ExportBlock, ExportDoc } from '../exports/render';

export interface QuoteView {
  /** Null when the reader may not read the passage. */
  quote: string | null;
  clause: string | null;
}

/**
 * What the layout reads of a document: everything but the links to the facts it rests on, whose keys
 * and labels carry the reading's words. Readers who are not managers get the content without them
 * (app.shared_outgoing), so the layout never needs them.
 */
export type LaidOutContent = Omit<OutgoingContent, 'basis' | 'due' | 'event'> & {
  basis: Omit<OutgoingContent['basis'], 'instalment'>;
  due: Omit<OutgoingContent['due'], 'term'>;
  /** What released the instalment, in the contract's words, and its day. What a manager wrote of it is theirs, so no reader's copy can hold it. */
  event: { on: string; what: string } | null;
};

/** The content of a document its managers read, as everyone it goes to reads it. */
export const laidOut = ({ event, ...content }: OutgoingContent): LaidOutContent => ({ ...content, event: event && { on: event.on, what: content.basis.instalment.label } });

export interface OutgoingSource {
  sequence: number;
  title: string;
  status: 'draft' | 'approved' | 'sent' | 'cancelled';
  approvedBy: string | null;
  /** The day of the approval in the project's time zone, as the status timeline shows it. */
  approvedOn: string | null;
  sentOn: string | null;
  invoiceReceivedOn: string | null;
  dueOn: string | null;
  /** Whether the due date falls on a day the project does not work. */
  dueNonWorking: boolean;
  project: { name: string; code: string };
  organisation: string;
  client: string;
  /**
   * The person who sent it, for a reader who may not read its quotes: their copy has the full text.
   * Null for the managers, who read every quote.
   */
  sentBy: string | null;
  content: LaidOutContent;
  quotes: ReadonlyMap<string, QuoteView>;
}

function percent(locale: Locale, value: number): string {
  return new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 4 }).format(value / 100);
}

/** Who a document is from and to, on which project, and how far it has come, which its details end with, for a page that sets them apart from its words. */
export function headOf(src: Pick<OutgoingSource, 'project' | 'organisation' | 'client'>, doc: ExportDoc) {
  return { from: src.organisation, to: src.client, project: src.project.name, status: doc.meta.at(-1)! };
}

function statusLine(src: Pick<OutgoingSource, 'status' | 'approvedBy' | 'approvedOn' | 'sentOn'>, language: Locale): string {
  const m = messages(language).outgoingDoc;
  const date = (iso: string) => formatDate(language, iso, 'long');
  if (src.status === 'sent' && src.sentOn) return interpolate(m.sent, { date: date(src.sentOn) });
  if (src.status === 'approved' && src.approvedOn) return interpolate(m.approved, { name: src.approvedBy ?? '', date: date(src.approvedOn) });
  return m.draft;
}

/** What the request asks, in one sentence: how much, and by when. Its reader needs nothing else to act on it. */
function asked({ content, dueOn, invoiceReceivedOn }: OutgoingSource, language: Locale): string {
  const { sum, by, within, withinWorking } = messages(language).outgoingDoc.ask;
  const amount = formatMoneyMinor(language, content.amountMinor, content.basis.digits, content.basis.currency);
  const how = { sum: interpolate(sum[content.vat.basis], { amount }) };
  if (dueOn && invoiceReceivedOn) return interpolate(by, { ...how, date: formatDate(language, dueOn, 'long') });
  return pluralise(language, content.due.unit === 'working_days' ? withinWorking : within, content.due.days, how);
}

export function layoutOutgoing(src: OutgoingSource, language: Locale): ExportDoc {
  const m = messages(language).outgoingDoc;
  const { content } = src;
  const money = (minor: string) => formatMoneyMinor(language, minor, content.basis.digits, content.basis.currency);
  const date = (iso: string) => formatDate(language, iso, 'long');
  const clauseOf = (id: string | null) => {
    const clause = id && src.quotes.get(id)?.clause;
    return clause ? clauseNumber(clause) : null;
  };
  // A passage without a clause number is named as the contract itself, in words written for that case.
  // The quote keeps its own direction: an English clause in an Arabic request reads in its own order.
  const quoted = (ids: readonly (string | null)[]): ExportBlock[] =>
    ids.filter((id) => id !== null).map((id) => {
      const q = src.quotes.get(id);
      const clause = clauseOf(id);
      const text = q?.quote
        ? clause
          ? interpolate(m.clauseQuote, { clause, quote: isolate(q.quote) })
          : interpolate(m.contractQuote, { quote: isolate(q.quote) })
        : clause
          ? interpolate(m.clause, { clause })
          : m.contract;
      return { type: 'paragraph', text, sources: null };
    });
  // A reader who may not read a quote is told where its full text is.
  const withheld = [...src.quotes.values()].some((q) => q.quote === null);

  const sections: ExportDoc['sections'] = [];
  if (content.event) {
    sections.push({
      key: 'event',
      heading: m.event,
      blocks: [
        { type: 'paragraph', text: content.event.what, sources: null },
        { type: 'note', text: interpolate(m.eventOn, { date: date(content.event.on) }) },
      ],
    });
  } else if (content.acceptance) {
    const a = content.acceptance;
    const silenceClause = clauseOf(a.silenceCitationIds[0] ?? null);
    const how =
      a.status === 'deemed'
        ? silenceClause
          ? interpolate(m.deemed, { date: date(a.on), clause: silenceClause })
          : interpolate(m.deemedNoClause, { date: date(a.on) })
        : a.evidence === 'in_app' && a.answeredBy
          ? interpolate(m.acceptedInApp, { date: date(a.on), name: a.answeredBy })
          : interpolate(m.acceptedWith, { date: date(a.on), evidence: m.evidence[a.evidence] });
    sections.push({
      key: 'milestone',
      heading: m.milestone,
      blocks: [
        ...(content.milestone ? [{ type: 'paragraph' as const, text: content.milestone.label, sources: null }] : []),
        { type: 'paragraph', text: how, sources: null },
        ...(a.status === 'deemed' ? quoted(a.silenceCitationIds) : []),
      ],
    });
  }

  // A fee and an instalment that were typed quote nothing: the amount below says both.
  const basis = quoted([...content.basis.instalmentCitationIds, content.basis.feeCitationId]);
  const sender = withheld && src.sentBy ? [{ type: 'note' as const, text: interpolate(m.fullTextWithSender, { name: src.sentBy }) }] : [];
  if (basis.length) sections.push({ key: 'basis', heading: m.basis, blocks: [...basis, ...sender] });

  const vatClause = clauseOf(content.vat.citationId);
  const vat =
    content.vat.basis === 'excluded'
      ? vatClause
        ? interpolate(m.vatExcluded, { clause: vatClause })
        : m.vatExcludedNoClause
      : content.vat.basis === 'included'
        ? vatClause
          ? interpolate(m.vatIncluded, { clause: vatClause })
          : m.vatIncludedNoClause
        : m.vatNotStated;
  sections.push({
    key: 'amount',
    heading: m.amount,
    blocks: [
      {
        type: 'fields',
        rows: [
          { label: m.totalFee, value: money(content.basis.feeMinor) },
          {
            label: m.instalment,
            value: content.basis.method === 'percentage' && content.basis.percentage !== null ? percent(language, content.basis.percentage) : m.fixedAmount,
          },
          { label: m.amountDue, value: money(content.amountMinor) },
          { label: m.vat, value: vat },
        ],
      },
      ...(content.rounded ? [{ type: 'note' as const, text: m.rounded }] : []),
    ],
  });

  const due = content.due;
  const when: ExportBlock[] = [];
  if (src.dueOn && src.invoiceReceivedOn) {
    when.push({ type: 'paragraph', text: interpolate(src.dueNonWorking ? m.dueByNonWorking : m.dueBy, { date: formatDate(language, src.dueOn, 'full') }), sources: null });
    when.push({ type: 'note', text: interpolate(m.invoiceReceived, { client: src.client, date: date(src.invoiceReceivedOn) }) });
  } else {
    const template = due.unit === 'working_days' ? m.dueAfterReceiptWorking : m.dueAfterReceipt;
    when.push({ type: 'paragraph', text: pluralise(language, template, due.days, { client: src.client }), sources: null });
  }
  sections.push({ key: 'due', heading: m.due, blocks: [...when, ...quoted(due.citationIds), ...(basis.length ? [] : sender)] });

  if (content.note.trim()) sections.push({ key: 'note', heading: m.note, blocks: [{ type: 'paragraph', text: content.note.trim(), sources: null }] });
  sections.push({
    key: 'signature',
    heading: m.signature,
    blocks: [
      { type: 'note', text: m.notTaxInvoice },
      {
        type: 'signatures',
        parties: [{ heading: interpolate(m.signatureFor, { organisation: src.organisation }), lines: [m.signatureName, m.signaturePosition, m.signatureSign, m.signatureDate] }],
      },
    ],
  });

  return {
    language,
    title: interpolate(m.paymentRequest, { number: src.sequence }),
    lead: asked(src, language),
    meta: [
      `${m.project}: ${src.project.name} (${src.project.code})`,
      `${m.from}: ${src.organisation}`,
      `${m.to}: ${src.client}`,
      statusLine(src, language),
    ],
    sections,
    footer: messages(language).exports.preparedWith,
    landscape: false,
  };
}

/** The same document as plain text, for copying into an email the project manager sends themselves. */
export function outgoingText(doc: ExportDoc): string {
  const lines: string[] = [doc.title, ...(doc.lead ? ['', doc.lead, ''] : []), ...doc.meta, ''];
  for (const section of doc.sections) {
    lines.push(section.heading);
    for (const block of section.blocks) {
      switch (block.type) {
        case 'paragraph':
        case 'note':
          lines.push(block.text);
          break;
        case 'list':
          for (const item of block.items) lines.push(`- ${item.text}`);
          break;
        case 'table':
          lines.push(block.header.join(' | '), ...block.rows.map((r) => r.join(' | ')));
          break;
        case 'fields':
          for (const row of block.rows) lines.push(`${row.label}: ${row.value}`);
          break;
        case 'signatures':
          for (const party of block.parties) lines.push(party.heading, ...party.lines.map((line) => `${line}:`));
          break;
        case 'visual':
          lines.push(block.alt);
          break;
      }
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
