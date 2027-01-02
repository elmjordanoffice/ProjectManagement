/**
 * The budget, the decision log and the change log as files (docs/spaces-and-registers.md section 14):
 * Excel with one sheet per table, a frozen heading row, dates as dates and money as numbers in the
 * currency's format, and a sheet of sources; Word and PDF with the standard header (organisation,
 * project, register, the date, what it is and "Internal"), the register's visual drawn by
 * packages/charts, the full table's columns, a key, and a footer naming who exported it. Sources are
 * clause numbers and task names, never quotes, so a file carries no contract text. Each person
 * exports what they may read; drafts are never exported.
 */
import {
  budgetForecastSvg,
  CHANGE_PART_ROLE,
  dateLineSvg,
  layoutDateLine,
  layoutLineBars,
  layoutPartsBar,
  lineBarsSvg,
  partsBarSvg,
  type Dir,
} from '@almodeer/charts';
import { changeParts, decisionCounts, decisionMarks, sponsorAsked, minorToDecimal, type ChangeStatus } from '@almodeer/domain';
import type { WriteSheet, WriteValue } from '@almodeer/documents';
import { budgetSentence as budgetWords, changeSentence as changeWords, clauseNumber, codeOptionText, decisionQuestion, decisionSentence, formatDate, formatMoneyMinor, interpolate, messages, type Locale } from '@almodeer/i18n';
import type { ExportDoc } from '../exports/render';
import type { BudgetPage } from '../budget/load';
import type { ChangeLogItem } from '../decisions/changes';
import type { DecisionListItem, OptionView } from '../decisions/load';
import type { MoneyRegister } from './links';

/** The width a visual is drawn at on an A4 page: the tablet drawing (docs/design-system.md section 14.3). */
const PAGE_WIDTH = 640;

export interface ExportHeader {
  organisation: string;
  project: { name: string; code: string };
  today: string;
  exportedBy: string;
}

export interface RegisterFile {
  doc: ExportDoc;
  sheets: WriteSheet[];
  /** "QPP Budget 2027-03-10 EN" before its extension. */
  name: string;
}

const dirOf = (language: Locale): Dir => (language === 'ar' ? 'rtl' : 'ltr');

function header(h: ExportHeader, register: MoneyRegister, language: Locale): { title: string; meta: string[]; footer: string; name: string } {
  const m = messages(language);
  const e = m.money.exports;
  const title = e.names[register];
  return {
    title,
    meta: [
      `${e.organisation}: ${h.organisation}`,
      `${m.exports.project}: ${h.project.name} (${h.project.code})`,
      interpolate(e.live, { date: formatDate(language, h.today, 'long') }),
      register === 'decisions' ? e.internal : e.internalManagers,
    ],
    footer: `${interpolate(e.exportedBy, { name: h.exportedBy })} · ${m.exports.preparedWith}`,
    name: `${h.project.code} ${e.fileNames[register]} ${h.today} ${language.toUpperCase()}`,
  };
}

const date = (iso: string | null): WriteValue => (iso ? { date: iso } : null);

// ---------------------------------------------------------------------------------------------
// The budget
// ---------------------------------------------------------------------------------------------

export function budgetFile(page: BudgetPage, h: ExportHeader, language: Locale): RegisterFile {
  const m = messages(language);
  const b = m.money.budget;
  const e = m.money.exports;
  const head = header(h, 'budget', language);
  const money = (minor: string, column: readonly string[] = []) => formatMoneyMinor(language, minor, page.digits, page.currency, column);
  // Every sum of a table shows its minor digits where one of them has some, so that its columns read alike and add up.
  const [inLines, inCosts] = [page.lines.flatMap((l) => [l.plannedMinor, l.spentMinor, l.earnedMinor]), page.costs.map((c) => c.amountMinor)];
  const amount = (minor: string): WriteValue => ({ amount: minorToDecimal(BigInt(minor), page.digits), digits: page.digits });
  const lineName = new Map(page.lines.map((l) => [l.id, l.name]));
  const sentence = budgetSentence(language, page);
  const dir = dirOf(language);

  // Budget against work done from the layout Plan → Budget draws (layoutBudgetChart), in the page's
  // words. BudgetPage carries no forecast to completion (the page reads it apart), so none is drawn.
  const chart = budgetForecastSvg({
    plannedMinor: page.plannedMinor,
    spentMinor: page.spentMinor,
    earnedMinor: page.earnedMinor,
    forecastMinor: null,
    width: PAGE_WIDTH,
    words: {
      spent: interpolate(b.spentLabel, { amount: money(page.spentMinor) }),
      earned: interpolate(b.earnedLabel, { amount: money(page.earnedMinor) }),
      budget: interpolate(b.budgetLabel, { amount: money(page.plannedMinor) }),
      forecast: null,
      over: BigInt(page.spentMinor) > BigInt(page.plannedMinor) ? interpolate(b.overBy, { amount: money((BigInt(page.spentMinor) - BigInt(page.plannedMinor)).toString()) }) : null,
    },
    title: sentence,
    dir,
  });
  const lineBars = layoutLineBars({
    lines: page.lines.map((l) => ({ id: l.id, plannedMinor: BigInt(l.plannedMinor), spentMinor: BigInt(l.spentMinor), earnedMinor: BigInt(l.earnedMinor) })),
    width: PAGE_WIDTH,
    thickness: 12,
    dir,
  });
  const lineSvg = lineBarsSvg(
    lineBars,
    page.lines.map((l) => ({ name: l.name, value: interpolate(b.ofBudget, { spent: money(l.spentMinor), budget: money(l.plannedMinor) }), over: BigInt(l.overMinor) > 0n ? interpolate(b.over, { amount: money(l.overMinor) }) : null })),
    b.linesTitle,
    dir,
  );
  const linesHeight = Number(/height="([\d.]+)"/.exec(lineSvg)?.[1] ?? 120);

  const lineRows = page.lines.map((l) => [
    l.name,
    l.category ?? '',
    l.role ?? '',
    money(l.plannedMinor, inLines),
    money(l.spentMinor, inLines),
    money((BigInt(l.plannedMinor) - BigInt(l.spentMinor)).toString(), inLines),
    money(l.earnedMinor, inLines),
    l.countsRest ? b.countsRest : (l.taskName ?? ''),
  ]);
  const costSource = (c: BudgetPage['costs'][number]) => (c.source === 'import' ? interpolate(b.fromImport, { file: c.importName ?? '' }) : interpolate(b.typedBy, { name: c.typedBy ?? '' }));
  const costRows = page.costs.map((c) => [formatDate(language, c.incurredOn, 'medium'), lineName.get(c.lineId) ?? '', c.description, money(c.amountMinor, inCosts), c.reference ?? '', costSource(c)]);
  const lineHeader = [b.columns.name, b.columns.category, b.columns.role, b.columns.budget, b.columns.spent, b.columns.left, b.columns.earned, b.columns.counts];
  const costHeader = [b.columns.incurredOn, b.columns.line, b.columns.description, b.columns.amount, b.columns.reference, b.columns.source];
  const doc: ExportDoc = {
    language,
    title: head.title,
    meta: head.meta,
    sections: [
      {
        heading: e.summary,
        blocks: [
          { type: 'paragraph', text: sentence, sources: null },
          { type: 'visual', svg: chart.svg, alt: sentence, width: chart.width, height: chart.height },
          { type: 'note', text: b.workDoneRule },
        ],
      },
      {
        heading: b.views.lines,
        blocks: [
          ...(page.lines.length > 0 ? [{ type: 'visual' as const, svg: lineSvg, alt: b.linesTitle, width: PAGE_WIDTH, height: linesHeight }] : []),
          { type: 'table', header: lineHeader, rows: lineRows },
        ],
      },
      { heading: b.views.costs, blocks: [{ type: 'note', text: b.noPerson }, { type: 'table', header: costHeader, rows: costRows }] },
    ],
    footer: head.footer,
    landscape: false,
  };
  const rtl = language === 'ar';
  const sheets: WriteSheet[] = [
    {
      name: b.views.lines,
      rtl,
      widths: [28, 16, 18, 16, 16, 16, 16, 34],
      rows: [
        lineHeader,
        ...page.lines.map((l) => [
          l.name,
          l.category ?? '',
          l.role ?? '',
          amount(l.plannedMinor),
          amount(l.spentMinor),
          amount((BigInt(l.plannedMinor) - BigInt(l.spentMinor)).toString()),
          amount(l.earnedMinor),
          l.countsRest ? b.countsRest : (l.taskName ?? ''),
        ]),
      ],
    },
    {
      name: b.views.costs,
      rtl,
      widths: [14, 26, 40, 16, 16, 34],
      rows: [costHeader, ...page.costs.map((c) => [date(c.incurredOn), lineName.get(c.lineId) ?? '', c.description, amount(c.amountMinor), c.reference ?? '', costSource(c)])],
    },
    {
      name: e.sources,
      rtl,
      widths: [36, 14, 14, 26, 22],
      rows: [
        [b.columns.file, b.columns.rowsRead, b.columns.rowsKept, b.columns.importedBy, b.columns.importedOn],
        ...page.imports.map((i) => [i.fileName, i.rowsRead, i.rowsKept, i.importedBy, date(i.importedOn)]),
      ],
    },
  ];
  return { doc, sheets, name: head.name };
}

// ---------------------------------------------------------------------------------------------
// The decision log
// ---------------------------------------------------------------------------------------------

function optionWords(language: Locale, o: OptionView | null): string {
  if (!o) return '';
  return (o.coded && codeOptionText(language, o.id, o.words)?.label) || o.label;
}

/** A clause cited by an option reads as the clause it is; anything else by its label. */
function citeWords(language: Locale, c: { kind: string; label: string }): string {
  return c.kind === 'clause' ? interpolate(messages(language).money.decisions.clauseCite, { clause: clauseNumber(c.label) }) : c.label;
}

export function decisionsFile(decisions: readonly (DecisionListItem & { allOptions: OptionView[]; replacesQuestion: string | null })[], today: string, h: ExportHeader, language: Locale): RegisterFile {
  const m = messages(language);
  const d = m.money.decisions;
  const e = m.money.exports;
  const head = header(h, 'decisions', language);
  const dir = dirOf(language);
  const day = (iso: string | null) => (iso ? formatDate(language, iso, 'medium') : '');
  // A file is read by whoever it is given to, so each decision is said to wait for its person by name or role, never for "you".
  const asked = sponsorAsked(decisions);
  const sentence = decisionSentence(language, decisionCounts(decisions, today), { decides: false, sponsor: asked && { ...asked, me: false } }, decisions.length);
  const marks = decisionMarks(decisions, today);
  const line = layoutDateLine({ marks: marks.map((k) => ({ id: k.id, on: k.on, filled: k.decided, late: k.late })), today, width: PAGE_WIDTH, dir });
  const svg = dateLineSvg(line, { today: d.today, late: d.late, ticks: line.ticks.map((t) => formatDate(language, new Date(t.day * 86_400_000).toISOString().slice(0, 10), 'month')), title: sentence }, dir);
  const svgHeight = Number(/height="([\d.]+)"/.exec(svg)?.[1] ?? 80);
  const columns = [d.columns.question, d.columns.kind, d.columns.raisedOn, d.columns.decideBy, d.columns.status, d.columns.options, d.columns.chosen, d.columns.reason, d.columns.agreedWith, d.columns.decided, d.columns.lookBack, d.columns.outcome, d.columns.replaces];
  const cells = (x: (typeof decisions)[number]) => [
    decisionQuestion(language, x),
    d.kinds[x.kind],
    day(x.raisedOn),
    day(x.decideBy),
    d.statuses[x.status],
    x.allOptions.map((o) => optionWords(language, o)).join(language === 'ar' ? '؛ ' : '; '),
    optionWords(language, x.chosen),
    x.reason ?? '',
    x.agreed.map((p) => p.name).join(language === 'ar' ? '، ' : ', '),
    x.decidedOn ? `${x.decidedBy ?? ''} · ${day(x.decidedOn)}` : '',
    day(x.lookBackOn),
    x.outcome ? `${d.outcomes[x.outcome]}${x.outcomeNote ? ` · ${x.outcomeNote}` : ''}` : '',
    x.replacesQuestion ?? '',
  ];
  const doc: ExportDoc = {
    language,
    title: head.title,
    meta: head.meta,
    sections: [
      { heading: e.summary, blocks: [{ type: 'paragraph', text: sentence, sources: null }, ...(marks.length > 0 ? [{ type: 'visual' as const, svg, alt: sentence, width: PAGE_WIDTH, height: svgHeight }] : [])] },
      { heading: d.logTitle, blocks: [{ type: 'table', header: columns, rows: decisions.map(cells) }] },
      { heading: e.key, blocks: [{ type: 'note', text: d.key }] },
    ],
    footer: head.footer,
    landscape: true,
  };
  const sources = decisions.flatMap((x) => x.allOptions.flatMap((o) => (o.cites ?? []).map((c) => [decisionQuestion(language, x), optionWords(language, o), citeWords(language, c)])));
  const sheets: WriteSheet[] = [
    {
      name: d.logTitle,
      rtl: language === 'ar',
      widths: [40, 12, 14, 14, 12, 44, 30, 44, 24, 26, 14, 30, 30],
      rows: [
        columns,
        ...decisions.map((x) => {
          const c = cells(x);
          return [c[0]!, c[1]!, date(x.raisedOn), date(x.decideBy), c[4]!, c[5]!, c[6]!, c[7]!, c[8]!, c[9]!, date(x.lookBackOn), c[11]!, c[12]!];
        }),
      ],
    },
    { name: e.sources, rtl: language === 'ar', widths: [40, 30, 40], rows: [[d.columns.question, d.columns.option, e.source], ...sources] },
  ];
  return { doc, sheets, name: head.name };
}

// ---------------------------------------------------------------------------------------------
// The change log
// ---------------------------------------------------------------------------------------------

export function changesFile(log: readonly ChangeLogItem[], h: ExportHeader, language: Locale): RegisterFile {
  const m = messages(language);
  const c = m.money.changes;
  const e = m.money.exports;
  const head = header(h, 'changes', language);
  const dir = dirOf(language);
  const day = (iso: string | null) => (iso ? formatDate(language, iso, 'medium') : '');
  const sentence = changeSentence(language, log.map((l) => l.status));
  const parts = changeParts(log.map((l) => l.status));
  const bar = layoutPartsBar({ parts: parts.map((p) => ({ key: p.status, count: p.count, role: CHANGE_PART_ROLE[p.status] })), width: PAGE_WIDTH, thickness: 16, dir });
  const words = Object.fromEntries(parts.map((p) => [p.status, `${c.statuses[p.status]} ${p.count}`])) as Record<ChangeStatus, string>;
  const svg = partsBarSvg(bar, words, sentence, dir);
  const columns = [c.columns.number, c.columns.origin, c.columns.request, c.columns.from, c.columns.receivedOn, c.columns.assessBy, c.columns.status, c.columns.decision, c.columns.document, c.columns.effects];
  const assess = (x: ChangeLogItem) => (x.assessBy ? `${day(x.assessBy)}${x.assessRule ? ` · ${x.assessRule.clause ? interpolate(c.clause, { clause: clauseNumber(x.assessRule.clause) }) : x.assessRule.label}` : ` · ${c.enteredByManager}`}` : c.noRule);
  const decision = (x: ChangeLogItem) => {
    if (!x.decision || x.decision.status === 'open') return '';
    const label = x.decision.chosen ? (m.money.options as Record<string, { label: string }>)[x.decision.chosen]?.label ?? x.decision.chosen : '';
    return `${label}${x.decision.reason ? `: ${x.decision.reason}` : ''}`;
  };
  const document = (x: ChangeLogItem) => (x.document ? `${interpolate(m.money.changeDoc.title, { number: x.number })} · ${c.documentStatuses[x.document.outcome ?? x.document.status]}` : '');
  const effects = (x: ChangeLogItem) =>
    x.document ? [x.document.effects.scope && `${m.money.changeDoc.effectScope}: ${x.document.effects.scope}`, x.document.effects.dates && `${m.money.changeDoc.effectDates}: ${x.document.effects.dates}`, x.document.effects.fee && `${m.money.changeDoc.effectFee}: ${x.document.effects.fee}`].filter(Boolean).join(' · ') : '';
  const cells = (x: ChangeLogItem) => [x.label, c.origins[x.origin], x.request, x.from?.name ?? '', day(x.receivedOn), assess(x), c.statuses[x.status], decision(x), document(x), effects(x)];
  const doc: ExportDoc = {
    language,
    title: head.title,
    meta: head.meta,
    sections: [
      { heading: e.summary, blocks: [{ type: 'paragraph', text: sentence, sources: null }, ...(log.length > 0 ? [{ type: 'visual' as const, svg, alt: sentence, width: PAGE_WIDTH, height: 42 }] : [])] },
      { heading: c.logTitle, blocks: [{ type: 'table', header: columns, rows: log.map(cells) }] },
    ],
    footer: head.footer,
    landscape: true,
  };
  const sheets: WriteSheet[] = [
    {
      name: c.logTitle,
      rtl: language === 'ar',
      widths: [8, 12, 50, 22, 14, 26, 18, 44, 26, 44],
      rows: [columns, ...log.map((x) => { const r = cells(x); return [r[0]!, r[1]!, r[2]!, r[3]!, date(x.receivedOn), r[5]!, r[6]!, r[7]!, r[8]!, r[9]!]; })],
    },
    {
      name: e.sources,
      rtl: language === 'ar',
      widths: [8, 30, 14],
      rows: [[c.columns.number, c.columns.rule, c.columns.clause], ...log.filter((x) => x.assessRule).map((x) => [x.label, x.assessRule!.label, x.assessRule!.clause ? clauseNumber(x.assessRule!.clause) : ''])],
    },
  ];
  return { doc, sheets, name: head.name };
}

/** The budget's sentence for a page of the budget. */
export function budgetSentence(language: Locale, page: Pick<BudgetPage, 'currency' | 'digits' | 'plannedMinor' | 'spentMinor' | 'earnedMinor' | 'lines'>): string {
  return budgetWords(language, { ...page, lines: page.lines.length });
}

/** The change log's sentence from its requests' statuses. */
export function changeSentence(language: Locale, statuses: readonly ChangeStatus[]): string {
  return changeWords(language, changeParts(statuses));
}

export { decisionSentence };
