/**
 * A closure pack laid out (docs/closure-and-portfolio.md sections 4.3 and 4.5): its six sections in one
 * language, as the app shows the document, the PDF prints it and the Word file holds it, all from the content
 * alone, so the approved pack reads the same wherever it is opened. Each line takes its direction from its
 * own text; the certificate's words are fixed and our own.
 */
import type { ClosurePackContent } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, messages, packItemShownKind, packItemShownName, packLetterLines, packLifecycle, setApart, type Locale } from '@almodeer/i18n';
import type { ExportBlock, ExportDoc } from '../exports/render';
import { linesInput, linesKey } from './store';

export type PackSectionKey = 'summary' | 'delivered' | 'handed' | 'payments' | 'open' | 'certificate';
const SECTIONS: PackSectionKey[] = ['summary', 'delivered', 'handed', 'payments', 'open', 'certificate'];

/** What a line of the document opens for the managers. */
export type PackRecord = { kind: 'task' | 'outgoing' | 'source' | 'file' | 'plan' | 'task_file' | 'entry' | 'duty'; id: string; sub?: string | null };

export interface PackDocLine {
  id: string;
  /** Its number for Deputy, H1…, when the letter may cite it. */
  ref: string | null;
  text: string;
  /** The record's name the line opens with: the managers' link to the record is on it alone, the rest read as text. */
  lead: string | null;
  record: PackRecord | null;
  /** A manager may remove it from the pack (sections 4 and 5), while a draft. */
  removable: boolean;
  /** Removed by a manager: kept in the history copy, struck through. */
  removedBy: string | null;
  flagged: boolean;
}

export interface PackDocView {
  language: Locale;
  title: string;
  meta: string[];
  /**
   * `takenOut`: the managers took out every line of it, so the party's copy has no such section, heading
   * and all, and only the managers see it, with the lines they took out.
   */
  sections: { key: PackSectionKey; heading: string; lines: PackDocLine[]; empty: string | null; takenOut: boolean }[];
  letter: {
    sentences: { text: string; origin: 'deputy' | 'code' | 'edited' | 'added'; by: string | null; refs: string[] }[];
    kept: number;
    dropped: number;
    handWritten: boolean;
    /** The pack's lines changed since Deputy drafted the letter. */
    stale: boolean;
  };
  certificate: { text: string; answerBy: string; forParty: string; handedFor: string; manager: string | null; fields: string[] };
}

const date = (locale: Locale, d: string) => formatDate(locale, d, 'long');

/** The pack's document in one language. `outside` leaves out what only the managers see: removed lines and who wrote the letter. */
export function layoutPack(content: ClosurePackContent, locale: Locale, opts: { outside: boolean; draft: boolean }): PackDocView {
  const m = messages(locale).closure;
  const w = m.document;
  // As the document shows them; Deputy is given the lines without `shown` (jobs.ts), as its evaluation recorded them.
  const lines = packLetterLines(locale, linesInput(content), { shown: true });
  const byKind = (kind: string) => lines.filter((l) => l.kind === kind);
  const removed = new Map(content.removed.map((r) => [r.id, r.by]));
  const milestoneLines = byKind('milestone');
  const itemLines = byKind('item');
  const paymentLines = byKind('payment');
  const openLines = byKind('open');
  const shownPayments = content.payments.filter((p) => !removed.has(p.id));
  const shownOpen = content.open.filter((l) => !removed.has(l.id));
  const line = (id: string, ref: string | null, text: string, record: PackRecord | null, removable = false, flagged = false, lead: string | null = null): PackDocLine => ({
    id,
    ref,
    text,
    lead: lead && text.startsWith(lead) ? lead : null,
    record: opts.outside ? null : record,
    removable: !opts.outside && opts.draft && removable,
    removedBy: null,
    flagged: !opts.outside && flagged,
  });
  const removedLine = (id: string, text: string, by: string): PackDocLine => ({ id, ref: null, text, lead: null, record: null, removable: false, removedBy: by, flagged: false });

  const delivered = content.milestones.map((ms, i) => line(ms.id, milestoneLines[i]?.ref ?? null, milestoneLines[i]?.text ?? ms.name, { kind: 'task', id: ms.id }, false, false, milestoneLines[i]?.lead ?? null));
  const handed = content.items.map((it, i) => line(it.id, itemLines[i]?.ref ?? null, itemLines[i]?.text ?? it.title, { kind: it.type === 'task_file' ? 'file' : it.type, id: it.id, sub: it.kind }, false, it.flagged, itemLines[i]?.lead ?? null));
  const payments = [
    ...shownPayments.map((p, i) => line(p.id, paymentLines[i]?.ref ?? null, paymentLines[i]?.text ?? '', { kind: 'outgoing', id: p.id, sub: 'payment_request' }, true, false, paymentLines[i]?.lead ?? null)),
    ...(opts.outside ? [] : content.payments.filter((p) => removed.has(p.id)).map((p) => removedLine(p.id, interpolate(w.paymentNumber, { n: formatNumber(locale, p.number) }), removed.get(p.id)!))),
  ];
  const open = [
    ...(shownOpen.length === 0
      ? []
      : shownOpen.map((l, i) =>
          line(l.id, openLines[i]?.ref ?? null, openLines[i]?.text ?? l.text, l.type === 'change' ? { kind: 'outgoing', id: l.id, sub: 'change_request' } : l.type === 'commitment' ? { kind: 'task', id: l.id } : { kind: l.type, id: l.id }, true, l.flagged, openLines[i]?.lead ?? null),
        )),
    ...(opts.outside ? [] : content.open.filter((l) => removed.has(l.id)).map((l) => removedLine(l.id, l.text, removed.get(l.id)!))),
  ];
  // "Nothing is still open" and "No payment request was sent" are said only of the records, never of what was taken out.
  const takenOut = new Set<PackSectionKey>([...(content.payments.length > 0 && shownPayments.length === 0 ? (['payments'] as const) : []), ...(content.open.length > 0 && shownOpen.length === 0 ? (['open'] as const) : [])]);
  const inPack = SECTIONS.filter((key) => !takenOut.has(key));
  const party = content.party.name;
  const apart = (text: string) => (locale === 'ar' ? setApart(text) : text);
  const letter = content.letter[locale] ?? { sentences: [], kept: 0, dropped: 0, handWritten: false, linesKey: null };
  const view: PackDocView = {
    language: locale,
    title: w.heading,
    meta: [
      // Names in another direction are set apart in an Arabic line, each kept whole or in «…».
      interpolate(w.from, { org: apart(content.organisation), party: apart(party) }),
      ...(content.agreement ? [interpolate(w.agreement, { agreement: apart(content.agreement) })] : []),
      // Shown in the glossary's words; H1, which Deputy reads, keeps `numbered` as its evaluation recorded it.
      interpolate(w.packNumbered, { k: formatNumber(locale, content.number), date: date(locale, content.preparedOn) }),
      interpolate(w.preparedBy, { name: apart(content.preparedBy) }),
    ],
    sections: (opts.outside ? inPack : SECTIONS).map((key) => ({
      key,
      // Numbered as the party's copy numbers them; one that is not in it has no number.
      heading: takenOut.has(key) ? w.sections[key] : `${formatNumber(locale, inPack.indexOf(key) + 1)}. ${w.sections[key]}`,
      takenOut: takenOut.has(key),
      lines: key === 'delivered' ? delivered : key === 'handed' ? handed : key === 'payments' ? payments : key === 'open' ? open : [],
      empty:
        key === 'payments' && content.payments.length === 0
          ? interpolate(w.noPayments, { party: apart(party) })
          : key === 'open' && content.open.length === 0
            ? interpolate(w.nothingOpen, { party: apart(party) })
            : key === 'handed' && content.items.length === 0
              ? m.items.empty
              : null,
    })),
    letter: {
      sentences: letter.sentences.map((s) => ({ text: s.text, origin: s.origin, by: opts.outside ? null : s.by, refs: opts.outside ? [] : s.refs })),
      kept: opts.outside ? 0 : letter.kept,
      dropped: opts.outside ? 0 : letter.dropped,
      handWritten: !opts.outside && letter.handWritten,
      stale: !opts.outside && letter.linesKey !== null && letter.linesKey !== linesKey(content, locale),
    },
    certificate: {
      text: interpolate(w.certificate, { party: apart(party) }),
      answerBy: interpolate(w.answerBy, { due: date(locale, content.answerBy) }),
      forParty: interpolate(w.forParty, { party: apart(party) }),
      handedFor: interpolate(w.handedFor, { org: apart(content.organisation) }),
      manager: content.manager,
      fields: [w.exceptions, w.name, w.role, w.signature, w.date],
    },
  };
  return view;
}

/** The pack as a file in one language: PDF or Word, through the exports' own renderer. */
export function packExportDoc(content: ClosurePackContent, locale: Locale): ExportDoc {
  const view = layoutPack(content, locale, { outside: true, draft: false });
  const m = messages(locale);
  const w = m.closure.document;
  const cols = m.closure.package.columns;
  const section = (key: PackSectionKey) => view.sections.find((s) => s.key === key);
  const list = (key: PackSectionKey): ExportBlock[] => {
    const s = section(key);
    if (!s) return [];
    if (s.lines.length === 0) return s.empty ? [{ type: 'paragraph', text: s.empty, sources: null }] : [];
    return [{ type: 'list', items: s.lines.map((l) => ({ text: l.text, sources: null })) }];
  };
  const items: ExportBlock[] =
    content.items.length === 0
      ? [{ type: 'paragraph', text: section('handed')?.empty ?? '', sources: null }]
      : [
          {
            type: 'table',
            header: [cols.number, cols.title, cols.kind, cols.version, cols.lifecycle, cols.date, m.closure.package.columns.path],
            rows: content.items.map((i, n) => [
              formatNumber(locale, n + 1),
              packItemShownName(locale, i),
              packItemShownKind(locale, i),
              i.version && i.versions ? interpolate(m.closure.items.version, { k: formatNumber(locale, i.version), n: formatNumber(locale, i.versions) }) : '',
              packLifecycle(locale, i.lifecycle),
              date(locale, i.datedOn),
              i.file,
            ]),
          },
        ];
  const blocksOf: Record<PackSectionKey, ExportBlock[]> = {
    summary: view.letter.sentences.map((s) => ({ type: 'paragraph' as const, text: s.text, sources: null })),
    delivered: list('delivered'),
    handed: items,
    payments: list('payments'),
    open: list('open'),
    certificate: [
      { type: 'paragraph', text: view.certificate.answerBy, sources: null },
      { type: 'paragraph', text: view.certificate.text, sources: null },
      {
        type: 'signatures',
        parties: [
          { heading: view.certificate.forParty, lines: [w.exceptions, w.name, w.role, w.signature, w.date] },
          { heading: view.certificate.handedFor, lines: [view.certificate.manager ? `${w.name}: ${view.certificate.manager}` : w.name, w.signature, w.date] },
        ],
      },
    ],
  };
  return {
    language: locale,
    title: view.title,
    meta: view.meta,
    sections: view.sections.map((s) => ({ heading: s.heading, blocks: blocksOf[s.key] })),
    footer: m.exports.preparedWith,
    landscape: false,
  };
}
