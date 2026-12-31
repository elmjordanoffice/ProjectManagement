/**
 * A report on its paper (packages/domain/src/reportPaper.ts): its content put in the order its reader needs it and worded once in
 * each of its languages, for the page in the app, the live link, the PDF, the Word file and the slides alike. First what it says,
 * then what we need from whoever reads it, the finish and the cost, the dates, what could go wrong, the rest in the report's own
 * order, and in one line everything that has nothing to say.
 *
 * Each fact stands once: a milestone that the report holds in three of its blocks is one row of the dates. In their first column
 * stands the contract's day and nothing else. What is flagged for the audience and not yet included on purpose keeps a part of its
 * own, so that a draft shows it apart.
 */
import { composedDay, isListBlock, type ContentBlock, type ContentRow, type FigureSource, type ListBlock, type ReportContent } from './content';
import { benefitSaid } from '../benefits/report';
import { deliveredOf, onOnePage, openingOf, roundingApart, roundTo, shownStatus, type PaperCols, type PaperPart, type PaperPiece, type PaperRow, type PaperWords, type ProjectStatus, samePage, type ReportPaper, type ReportPapers } from '@almodeer/domain';
import {
  bothDays,
  datesWhole,
  contractSource,
  currencyName,
  deliveredText,
  eitherOf,
  forecastSentence,
  formatDate,
  formatExactMillions,
  formatForecastRange,
  formatNumber,
  interpolate,
  isolate,
  joinList,
  messages,
  moneyText,
  noBreak,
  onPaperWords,
  pluralise,
  projectStatusWord,
  reasonLines,
  reportPaperWords,
  soBy,
  textDirection,
  waitsForText,
  type Locale,
} from '@almodeer/i18n';
import { fitsOn, ONE_PAGE, ONE_PAGE_ACROSS } from './measure';
import { asSentence, forecastOf, noWorkSaid, own, reasonForWords, reportTitle, Shown, withoutStatus, type LaidBlock, type LaidReport } from './layout';

type Status = Extract<ContentBlock, { key: 'status' }>;
type Budget = Extract<ContentBlock, { key: 'budget' }>;
type Work = Extract<ContentBlock, { key: 'work' }>;

/** The blocks whose rows stand on the one line of dates, the milestones' own first. */
const DATED: readonly ContentBlock['key'][] = ['milestone', 'milestones', 'milestones_expected', 'we_owe', 'coming_up'];
/** What each part comes after; everything else keeps the report's own order. */
const FIRST: readonly ContentBlock['key'][] = ['you_owe', 'needs_from_sponsor'];

const stop = (text: string) => text.replace(/\.(\u2069?)$/, '$1');

/** Words with the figures that stand in them, each found by the text it is shown as. */
function marked(text: string, figures: readonly { key: string; value: string }[]): PaperWords {
  const marks: NonNullable<PaperWords['marks']> = [];
  for (const { key, value } of figures) {
    const start = value ? text.indexOf(value) : -1;
    if (start >= 0 && !marks.some((m) => start < m.end && start + value.length > m.start)) marks.push({ id: key, start, end: start + value.length });
  }
  return marks.length ? { text, marks } : { text };
}

/** An amount from its least to its most, each end a figure of its own; the two may round to one. */
function endsOf(text: string, least: string, most: string): PaperWords {
  const [first, last] = [...text.matchAll(/\d[\d,.]*/g)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  if (!first) return { text };
  return { text, marks: last ? [{ id: least, ...first }, { id: most, ...last }] : [{ id: most, ...first }] };
}

/** The figures that a sentence may hold: its own record's, or, for one about no record, those that belong to none. */
const figuresOf = ({ figures }: Pick<LaidBlock, 'figures'>, id: string | null) => figures.filter((f) => (id ? f.key.includes(id.replaceAll('-', '_')) : !/[0-9a-f]{8}_[0-9a-f]{4}_/.test(f.key)));

/** One language's paper, from its content and what each block says in that language. */
class Paper {
  private readonly t;
  private readonly today: string;
  private readonly shown: Shown;
  private readonly money: { currency: string; digits: number };
  private readonly client: boolean;
  private readonly locale: Locale;

  constructor(
    private readonly content: ReportContent,
    private readonly laid: LaidReport,
    /** Every fact in a place of its own, to be held beside another paper's: the status isn't said by the opening, nor an issue in passing. */
    private readonly factByFact = false,
  ) {
    this.locale = laid.language;
    this.t = onPaperWords(this.locale);
    this.today = composedDay(content);
    const budget = this.block('budget') as Budget | null;
    this.money = budget ? { currency: budget.currency, digits: budget.digits } : { currency: 'SAR', digits: 2 };
    this.shown = new Shown(content, this.locale, this.money);
    this.client = content.audience === 'client';
  }

  private block(key: ContentBlock['key']): ContentBlock | null {
    return this.content.blocks.find((b) => b.key === key) ?? null;
  }

  private laidOf(key: ContentBlock['key']): LaidBlock | null {
    return this.laid.blocks.find((b) => b.key === key) ?? null;
  }

  /** In the draft alone so far: flagged for its readers, and nobody has said that it goes. */
  private held(key: ContentBlock['key']): boolean {
    return !!this.laidOf(key)?.flag && !this.content.includedOnPurpose.includes(key);
  }

  /** A day as the paper writes it: without the year where it is the report's own. */
  private on(iso: string): string {
    return noBreak(formatDate(this.locale, iso, iso.slice(0, 4) === this.today.slice(0, 4) ? 'dayMonth' : 'long'));
  }

  private name(r: Pick<ContentRow, 'name'>): string {
    return own(this.locale, r.name);
  }

  /** A line that ends with what people wrote. Written in the other language, that keeps its own stop, on its side of the words. */
  private ending(written: readonly string[], line: (names: string) => string): string {
    const all = written.map(stop);
    const last = all.at(-1)!;
    const text = line(joinList(this.locale, all.map((w) => own(this.locale, w))));
    const dir = this.locale === 'ar' ? 'rtl' : 'ltr';
    const end = `${own(this.locale, last)}.`;
    return textDirection(last, dir) === dir || !text.endsWith(end) ? text : `${text.slice(0, -end.length)}${isolate(`${last}.`)}`;
  }

  /** Words with the figures of the report that stand in them. */
  private said(text: string, ...figures: (string | undefined)[]): PaperWords {
    return marked(
      text,
      figures.flatMap((key) => {
        const f = key ? this.content.figures[key] : undefined;
        return f && key ? [{ key, value: f.unit === 'date' && typeof f.value === 'string' ? this.on(f.value) : this.shown.text(key) }] : [];
      }),
    );
  }

  private row(from: ContentBlock['key'], r: ContentRow, rest: Partial<PaperRow> & Pick<PaperRow, 'day'>): PaperRow {
    return { dayIs: 'set', name: this.name(r), state: null, end: null, note: null, mark: null, from, id: r.id, ...rest };
  }

  private notes(...parts: (PaperWords | string | null | undefined | false)[]): PaperWords | null {
    const said = parts.filter((p): p is PaperWords | string => !!p).map((p) => (typeof p === 'string' ? { text: p } : p));
    if (said.length === 0) return null;
    let text = '';
    const marks: NonNullable<PaperWords['marks']> = [];
    for (const p of said) {
      const at = text ? text.length + 1 : 0;
      text = text ? `${text} ${p.text}` : p.text;
      for (const m of p.marks ?? []) marks.push({ ...m, start: m.start + at, end: m.end + at });
    }
    return marks.length ? { text, marks } : { text };
  }

  // -------------------------------------------------------------------------------------------
  // The dates
  // -------------------------------------------------------------------------------------------

  /** The contract's day of a row, and both while the contract gives two; null where the contract gives none. */
  private contractDay(r: ContentRow): { words: PaperWords; at: string; clause: string | null; off: string | null } | null {
    const key = r.figures.due ?? r.figures.contract ?? r.figures.on;
    const day = this.shown.date(key);
    if (!key || !day || r.tags.includes('agreed') || r.tags.includes('planned')) return null;
    const other = this.shown.date(r.figures.other);
    const style = { day: (on: string) => this.on(on) };
    const places = [
      { on: day, source: this.shown.clause(key, r.source) },
      ...(other ? [{ on: other, source: this.shown.clause(r.figures.other, r.otherSource) }] : []),
    ]
      .sort((a, b) => (a.on < b.on ? -1 : 1))
      .flatMap((p) => (p.source ? [contractSource(this.locale, p.source)] : []));
    // The clause's own day, where that is a day off, and the working day before it under the name.
    const given = r.off && !other ? r.off.on : day;
    return {
      words: this.said(given === day ? bothDays(this.locale, day, other, style) : this.on(given), key, r.figures.other),
      at: [given, other ?? given].sort()[0]!,
      clause: places.length === 2 && places[0] !== places[1] ? eitherOf(this.locale, places[0]!, places[1]!) : (places[0] ?? null),
      off: r.off && !other ? `${sentenceOf(soBy(this.locale, r.off, (on) => this.on(on)))}.` : null,
    };
  }

  private delivered(r: ContentRow, side: 'we' | 'they'): string | null {
    const on = this.shown.date(r.figures.delivered);
    if (!on || !r.tags.includes('delivered')) return null;
    const dates = this.client && side === 'we' ? [] : [this.shown.date(r.figures.due ?? r.figures.contract), this.shown.date(r.figures.other)].filter((d): d is string => d !== null).sort();
    const to = r.tags.includes('for_client') ? (this.client ? undefined : 'client') : r.tags.includes('for_party') ? 'party' : null;
    return deliveredText(this.locale, deliveredOf({ status: 'not_started', deliveredOn: on, deliveredTo: to, dates })!);
  }

  /** What became of a row by the report's day. */
  private stateOf(r: ContentRow, side: 'we' | 'they'): PaperWords | null {
    const t = this.t.state;
    if (r.figures.done) return this.said(interpolate(t.doneOn, { date: this.on(this.shown.date(r.figures.done)!) }), r.figures.done);
    if (r.tags.includes('done')) return { text: t.done };
    const delivered = this.delivered(r, side);
    if (delivered) return { text: delivered };
    if (r.tags.includes('passed')) return { text: t.notDone };
    return r.tags.includes('late') || r.tags.includes('overdue') ? { text: t.late } : null;
  }

  private dates(blocks: readonly ListBlock[]): Extract<PaperPart, { kind: 'dates' }> {
    const { t } = this;
    const milestones = new Map<string, { from: ContentBlock['key']; row: ContentRow }>();
    const others: { from: ContentBlock['key']; row: ContentRow }[] = [];
    for (const b of blocks) {
      for (const row of b.rows) {
        const first = milestones.get(row.id);
        if (first) {
          // One milestone, one row: when it is expected goes to the row that has its day.
          first.row = { ...first.row, figures: { ...row.figures, ...first.row.figures } };
        } else if (b.key === 'milestone' || b.key === 'milestones' || b.key === 'milestones_expected' || row.tags.includes('milestone')) milestones.set(row.id, { from: b.key, row });
        else others.push({ from: b.key, row });
      }
    }
    const expects = !this.client || blocks.some((b) => b.key === 'milestones_expected');
    const drawn = [...milestones.values()].map((x) => ({ ...x, milestone: true })).concat(others.map((x) => ({ ...x, milestone: false })));
    const rows = drawn
      .map(({ from, row: r, milestone }) => {
        const contract = this.contractDay(r);
        const done = r.tags.includes('done');
        const expected = expects && !done ? this.shown.date(r.figures.expected) : null;
        const pace = expects && !done ? this.shown.date(r.figures.atPace) : null;
        const passed = !this.client && (r.tags.includes('late') || r.tags.includes('overdue'));
        // A day of ours alone is no day of the contract's: it is said under the name.
        const agreed = r.tags.includes('agreed') || r.tags.includes('planned') ? this.shown.date(r.figures.due) : null;
        const row = this.row(from, r, {
          // With no day of the contract's its column stays empty: the day we know stands beside the name, and only a row with none at all says so.
          day: contract?.words ?? { text: done || agreed || expected || pace ? '' : t.day.none },
          dayIs: !contract ? 'none' : passed ? 'passed' : 'set',
          ...(r.tags.includes('next_report') ? { name: t.note.nextReport } : {}),
          state: this.stateOf(r, 'we'),
          end: expects ? (expected ? this.said(this.on(expected), r.figures.expected) : null) : contract?.clause ? { text: contract.clause } : null,
          note: this.notes(
            contract?.off,
            noWorkSaid(this.locale, r),
            agreed && this.said(interpolate(r.tags.includes('agreed') ? t.note.agreed : t.note.planned, { date: this.on(agreed) }), r.figures.due),
            this.client && expects && contract?.clause && interpolate(t.note.clause, { clause: contract.clause }),
            pace && !expected && this.said(interpolate(t.note.pace, { date: this.on(pace) }), r.figures.atPace),
            r.figures.baseline && this.said(interpolate(t.note.baseline, { date: this.on(this.shown.date(r.figures.baseline)!) }), r.figures.baseline),
            r.tags.includes('accepted') && messages(this.locale).reports.lines.accepted,
            r.tags.includes('deemed') && messages(this.locale).reports.lines.deemed,
          ),
          mark: milestone ? (done ? 'done' : 'open') : 'dot',
        });
        // Where the contract gives no day it stands among the others at the day we know of it.
        const at = contract?.at ?? agreed ?? this.shown.date(r.figures.done) ?? expected ?? pace ?? '9999-12-31';
        return { row, at };
      })
      .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    const before = rows.findIndex((r) => r.at > this.today);
    return {
      kind: 'dates',
      blocks: blocks.map((b) => b.key),
      heading: this.client ? t.parts.stands : t.parts.dates,
      lead: this.slide(blocks),
      cols: { day: t.cols.contract, name: t.cols.work, end: expects ? t.cols.plan : t.cols.clause, quiet: false, ...(expects ? {} : { endSays: true }) },
      rows: rows.map((r) => r.row),
      now: { before: before < 0 ? rows.length : before, day: this.on(this.today), words: t.now },
      fold: null,
      more: this.left(blocks),
    };
  }

  /** What a list leaves out, in a sentence for each reason. */
  private left(blocks: readonly ListBlock[]): string | null {
    const m = this.t.more;
    const said = blocks.flatMap((b) => {
      const more = b.more ? [pluralise(this.locale, m.milestones, b.more.count, { date: this.on(b.more.after) })] : [];
      if (!b.upTo) return more;
      const { on, cut } = b.upTo;
      const { later, undated } = b.upTo.besides ?? b.upTo;
      const w = b.key === 'we_owe' ? m.ours : m;
      return [
        ...more,
        ...(cut > 0 ? [pluralise(this.locale, w.cut, cut, { date: this.on(on) })] : []),
        ...(later > 0 ? [pluralise(this.locale, w.later, later, { date: this.on(on) })] : []),
        ...(undated > 0 ? [pluralise(this.locale, w.undated, undated)] : []),
      ];
    });
    return said.length ? said.join(' ') : null;
  }

  // -------------------------------------------------------------------------------------------
  // What we need from whoever reads it
  // -------------------------------------------------------------------------------------------

  private owedToUs(block: ListBlock, laid: LaidBlock): PaperPart {
    const { t } = this;
    return this.table(block, {
      heading: this.client ? t.parts.asks.client : laid.heading,
      cols: { day: t.cols.by, name: t.cols.needed, end: t.cols.clause, quiet: this.client, endSays: true },
      more: this.left([block]),
      rows: block.rows.map((r) => {
        const day = this.shown.date(r.figures.due);
        const agreed = r.tags.includes('agreed');
        // Nothing is needed from them until ours has come, whatever the day first agreed was.
        if (r.tags.includes('after_ours')) {
          return this.row('you_owe', r, {
            day: { text: t.day.none },
            dayIs: 'none',
            note: this.notes(t.note.afterOurs, agreed && day && this.said(interpolate(t.note.agreed, { date: this.on(day) }), r.figures.due)),
          });
        }
        const contract = this.contractDay(r);
        const waits = r.tags.includes('waits') ? waitsForText(this.locale, (r.waitsFor ?? []).map((n) => own(this.locale, n)), r.tags.includes('waits_for_team')) : null;
        const said = contract?.words ?? (day ? this.said(this.on(day), r.figures.due) : null);
        const by = said ? interpolate(t.day.by, { date: said.text }) : t.day.none;
        return this.row('you_owe', r, {
          day: said ? { text: by, ...(said.marks ? { marks: said.marks.map((m) => ({ ...m, start: m.start + by.indexOf(said.text), end: m.end + by.indexOf(said.text) })) } : {}) } : { text: by },
          dayIs: !said ? 'none' : !this.client && (r.tags.includes('late') || r.tags.includes('overdue')) ? 'passed' : 'set',
          state: this.stateOf(r, 'they'),
          end: contract?.clause ? { text: contract.clause } : null,
          note: this.notes(contract?.off, waits && `${waits}.`, agreed && t.note.asAgreed),
        });
      }),
    });
  }

  private neededFromSponsor(block: ListBlock): PaperPart {
    const { t } = this;
    return this.table(block, {
      heading: this.content.audience === 'sponsor' ? t.parts.asks.sponsor : t.parts.asks.ours,
      cols: { day: t.cols.by, name: t.cols.needed, end: t.cols.asked, quiet: true },
      rows: block.rows.map((r) => {
        const day = this.shown.date(r.figures.decideBy);
        const passed = day !== null && day < this.today;
        const asks = t.asks[(r.tags[0] ?? 'decide') as keyof typeof t.asks] ?? t.asks.decide;
        const asked = this.shown.date(r.figures.asked);
        return this.row(block.key, r, {
          day: day ? this.said(interpolate(t.day.by, { date: this.on(day) }), r.figures.decideBy) : { text: t.day.none },
          dayIs: !day ? 'none' : passed ? 'passed' : 'set',
          name: stop(this.name(r)),
          state: passed ? { text: t.state.overdue } : null,
          end: asked ? this.said(`${asks}\n${interpolate(t.askedOn, { date: this.on(asked) })}`, r.figures.asked) : { text: asks },
        });
      }),
    });
  }

  // -------------------------------------------------------------------------------------------
  // The status, the finish and the cost
  // -------------------------------------------------------------------------------------------

  /** Why the status is what it is, inside a sentence: each piece of work past its date on its own. */
  private whys(block: Status): string[] {
    const { why } = this.t.status;
    return block.reasons.flatMap((r): string[] => {
      switch (r.key) {
        case 'contract_date_missed':
        case 'key_date_missed':
          return r.items.map((i) => interpolate(i.source ? why.missed : why.duty, { name: own(this.locale, i.name) }));
        case 'duty_missed':
          return r.items.map((i) => interpolate(why.duty, { name: own(this.locale, i.label) }));
        case 'payment_overdue':
          return [why.payment];
        case 'spent_over_budget':
          return [why.spent];
        case 'likely_after_contract':
          return [why.finish];
        case 'cost_forecast_over':
          return [why.cost];
        case 'owed_work_at_risk':
          return [why.owed];
      }
    });
  }

  private statusWord(block: Status): { word: string; since: string } | null {
    const rule = this.shown.raw(block.figures.word) as ProjectStatus | null;
    const since = this.shown.date(block.figures.since);
    return rule && since ? { word: projectStatusWord(this.locale, shownStatus(rule, block.forecast.case === 'finished')), since: this.on(since) } : null;
  }

  /** Why there is no status yet; null while there is one, and for whoever is told of none. */
  private noStatus(block: Status): string[] | null {
    return this.shown.raw(block.figures.word) === null ? withoutStatus(this.locale, block, forecastOf(block, this.shown), this.content.audience) : null;
  }

  private noteOf(block: Status): string | null {
    const l = messages(this.locale).reports.lines;
    return block.note ? interpolate(l.noteLine, { name: own(this.locale, block.note.by), date: this.on(block.note.on), body: own(this.locale, block.note.body) }) : null;
  }

  private facts(status: Status | null, budget: Budget | null, opened: boolean): PaperPart | null {
    const { t } = this;
    const facts: Extract<PaperPart, { kind: 'facts' }>['facts'] = [];
    if (status) {
      const said = opened ? null : this.statusWord(status);
      if (said) {
        const reasons = status.reasons.flatMap((r) => {
          const { reason, reader } = reasonForWords(r, this.content.audience, status.money);
          return reasonLines(this.locale, reason, reader, { money: status.money });
        });
        facts.push({ label: t.facts.status, value: this.said(interpolate(t.status.since, { status: said.word, date: said.since }), status.figures.word, status.figures.since), note: this.notes(...reasons, this.noteOf(status)), from: 'status' });
      }
      const none = opened ? null : this.noStatus(status);
      if (none) facts.push({ label: t.facts.status, value: { text: t.status.none }, note: this.notes(...none, this.noteOf(status)), from: 'status' });
      const finish = this.finish(status);
      if (finish) facts.push(finish);
    }
    if (budget && budget.case !== 'no_lines') facts.push(this.cost(budget));
    if (facts.length === 0) return null;
    const heading = !status ? t.parts.facts.cost : opened ? (budget && facts.length > 1 ? t.parts.facts.both : t.parts.facts.finish) : budget && facts.length > 2 ? t.parts.facts.all : t.parts.facts.status;
    const blocks = [status, budget].filter((b): b is Status | Budget => b !== null);
    return { kind: 'facts', blocks: blocks.map((b) => b.key), heading, lead: this.slide(blocks), facts };
  }

  /** When it will finish. A client is never told that no work in our plan leads to go-live (E181): they read the contract's date alone. */
  private finish(block: Status): Extract<PaperPart, { kind: 'facts' }>['facts'][number] | null {
    const { t } = this;
    const forecast = forecastOf(block, this.shown);
    const { earliest, likely } = forecast;
    const contract = this.shown.date(block.figures.contractDate);
    if (this.client && forecast.case === 'unlinked') {
      const clause = forecast.contract?.source;
      return contract ? { label: t.facts.contractDate, value: this.said(this.on(contract), block.figures.contractDate), note: this.notes(clause && interpolate(t.note.clause, { clause: contractSource(this.locale, clause) })), from: 'status' } : null;
    }
    const says = contract ? this.said(interpolate(t.facts.contract, { date: this.on(contract) }), block.figures.contractDate) : null;
    if (forecast.case === 'range' && earliest && likely && earliest !== likely && !forecast.delivered) {
      const faster = likely < earliest;
      const [from, to] = faster ? [likely, earliest] : [earliest, likely];
      return { label: t.facts.finish, value: this.said(interpolate(t.facts.range, { from: this.on(from), to: this.on(to) }), block.figures.earliest, block.figures.likely), note: this.notes(says, faster ? t.facts.bothFaster : t.facts.both), from: 'status' };
    }
    const done = forecast.done?.on ?? null;
    const day = done ?? likely ?? earliest;
    return { label: t.facts.finish, value: day ? this.said(this.on(day), done ? undefined : likely ? block.figures.likely : block.figures.earliest) : { text: t.facts.unknown }, note: { text: forecastSentence(this.locale, forecast, this.client ? 'client' : 'other') }, from: 'status' };
  }

  private cost(block: Budget) {
    const { t } = this;
    const money = { currency: block.currency, digits: block.digits };
    const amount = (key: string | undefined) => (key && this.shown.raw(key) !== null ? BigInt(this.shown.raw(key)!) : null);
    const full = (minor: bigint) => moneyText(this.locale, minor, money);
    const f = block.figures;
    const planned = amount(f.total) ?? 0n;
    // Rounded on the paper, an amount still opens as the exact one that it stands for.
    const budgetIs = (budget: string) => marked(interpolate(t.facts.budgetIs, { budget }), f.total ? [{ key: f.total, value: budget }] : []);
    if (block.case === 'no_costs') return { label: t.facts.budget, value: this.said(full(planned), f.total), note: { text: t.facts.none }, from: 'budget' };
    const spent = amount(f.spent) ?? 0n;
    const work = amount(f.workDone) ?? 0n;
    const to = this.shown.date(f.costsTo);
    const spentFor = this.said(
      to ? interpolate(t.facts.spentTo, { date: this.on(to), spent: full(spent), work: full(work) }) : interpolate(t.facts.spent, { spent: full(spent), work: full(work) }),
      f.costsTo,
      f.spent,
      f.workDone,
    );
    const unit = 10n ** BigInt(block.digits);
    const one = this.content.reportKind === 'sponsor_summary';
    // "SAR 1 of work has cost SAR 1.09"; Arabic says «كلّف كل ريال من العمل 1.09 ريال», as the app does (`reportBudget`).
    const each = this.locale === 'ar' ? currencyName('ar', block.currency) : full(unit);
    const rate = !one && work > 0n && spent > 0n ? interpolate(t.facts.rate, { unit: each, cost: full((spent * unit * 2n + work) / (work * 2n)) }) : null;
    const ends = [f.asBudgeted, f.forecast]
      .flatMap((key) => {
        const minor = amount(key);
        return key && minor !== null ? [{ key, minor }] : [];
      })
      .sort((a, b) => (a.minor < b.minor ? -1 : a.minor > b.minor ? 1 : 0));
    if (block.case === 'too_early' || ends.length === 0) return { label: t.facts.cost, value: { text: t.facts.unknown }, note: this.notes(t.facts.tooEarly, budgetIs(full(planned)), spentFor, rate), from: 'budget' };
    const rounding = roundingApart([...ends.map((e) => e.minor), planned], block.digits);
    const range = [roundTo(ends[0]!.minor, rounding), roundTo(ends.at(-1)!.minor, rounding)] as const;
    // The cost and the budget it is held to are said in one unit, so that a budget passed by a little is seen to be passed.
    const beside = rounding.millions === null ? null : formatExactMillions(this.locale, planned, money);
    const value = formatForecastRange(this.locale, range, { millions: beside ? rounding.millions : null, ...money });
    return { label: t.facts.cost, value: endsOf(value, ends[0]!.key, ends.at(-1)!.key), note: this.notes(budgetIs(beside ?? full(planned)), spentFor, rate), from: 'budget' };
  }

  // -------------------------------------------------------------------------------------------
  // Everything else
  // -------------------------------------------------------------------------------------------

  /** A steering committee pack's words for these blocks: several can stand in one part, and nothing is said twice. */
  private slide(blocks: readonly Pick<ContentBlock, 'key'>[]): string | null {
    if (this.content.reportKind !== 'steering_pack') return null;
    const said = this.content.words[this.locale]?.slides.filter((s) => blocks.some((b) => b.key === s.slide)).map((s) => s.text) ?? [];
    return said.length ? [...new Set(said)].join(' ') : null;
  }

  private table(block: Pick<ContentBlock, 'key'>, { heading, cols, rows, more = null, lead = this.slide([block]) }: { heading: string; cols: PaperCols; rows: PaperRow[]; more?: string | null; lead?: string | null }): PaperPart {
    return { kind: 'rows', blocks: [block.key], heading, lead, cols, rows, more };
  }

  private entries(block: ListBlock): PaperPart {
    const { t } = this;
    const rating = (r: ContentRow, prefix: string) => {
      const of = r.tags.find((x) => x.startsWith(prefix))?.slice(prefix.length) as keyof typeof t.ratings | undefined;
      return of ? t.ratings[of] : null;
    };
    const risks = block.key === 'risks';
    const status = this.shown.raw((this.block('status') as Status | null)?.figures.word);
    return this.table(block, {
      heading: !risks ? pluralise(this.locale, t.parts.issues, block.rows.length) : this.client ? pluralise(this.locale, t.parts.risks.client, block.rows.length) : status === null || status === 'on_track' ? t.parts.risks.wrong : t.parts.risks.worse,
      cols: { day: t.cols.review, name: risks ? t.cols.risk : t.cols.issue, end: risks ? t.cols.rating : '', quiet: this.client },
      rows: block.rows.map((r) => {
        const review = this.shown.date(r.figures.review);
        const [likelihood, impact] = [rating(r, 'likelihood_'), rating(r, 'impact_')];
        const rated = likelihood && impact ? { likelihood, impact } : null;
        return this.row(block.key, r, {
          // That nobody has set a day to look at it again is ours to know, and nothing for a client's paper.
          day: review ? this.said(this.on(review), r.figures.review) : { text: this.client ? '' : t.day.noReview },
          dayIs: !review ? 'none' : !this.client && review < this.today ? 'passed' : 'set',
          name: stop(this.name(r)),
          state: !this.client && review && review < this.today ? { text: t.state.overdue } : null,
          end: rated && !this.client ? { text: sentenceOf(interpolate(t.rating.column, rated)) } : null,
          note: this.client ? this.notes(rated && sentenceOf(interpolate(t.rating.said, rated)), review && t.note.review) : null,
        });
      }),
    });
  }

  private work(block: Work): PaperPart[] {
    const { t } = this;
    const count = (key: string | undefined) => Number(this.shown.raw(key) ?? 0);
    const more = (all: number, listed: number) => (all > listed ? pluralise(this.locale, t.more.work, all - listed) : null);
    const lead = this.slide([block]);
    const done = this.table(block, {
      heading: t.parts.workDone,
      lead,
      cols: { day: t.cols.done, name: t.cols.work, end: '', quiet: false },
      rows: block.done.map((r) => {
        const on = this.shown.date(r.figures.finish);
        return this.row('work', r, { day: on ? this.said(this.on(on), r.figures.finish) : { text: t.state.done }, dayIs: on ? 'set' : 'none' });
      }),
      more: more(count(block.figures.done), block.done.length),
    });
    const next = this.table(block, {
      heading: t.parts.workNext,
      lead: block.done.length ? null : lead,
      cols: { day: t.cols.due, name: t.cols.work, end: t.cols.plan, quiet: false },
      rows: block.next.map((r) => {
        const due = this.contractDay(r);
        const expected = this.shown.date(r.figures.expected);
        return this.row('work', r, { day: due?.words ?? { text: t.day.none }, dayIs: due ? 'set' : 'none', end: expected ? this.said(this.on(expected), r.figures.expected) : null, note: this.notes(due?.off) });
      }),
      more: more(count(block.figures.next), block.next.length),
    });
    return [done, next].filter((p) => p.kind === 'rows' && p.rows.length > 0);
  }

  /** A block as the report words it, sentence by sentence, with its drawings and its tables. */
  private pieces(laid: LaidBlock): PaperPart {
    const pieces: PaperPiece[] = [];
    if (laid.tables?.length) {
      for (const x of laid.tables) pieces.push({ kind: 'table', title: x.title, header: x.header, rows: x.rows }, ...(x.total ? [{ kind: 'line' as const, lead: '', words: { text: x.total } }] : []));
    } else {
      for (const l of laid.lines) pieces.push({ kind: 'line', lead: '', words: marked(l.text, figuresOf(laid, l.recordId)), ...(l.recordId ? { from: laid.key, id: l.recordId } : {}) });
    }
    if (laid.empty) pieces.push({ kind: 'line', lead: '', words: { text: laid.empty } });
    for (const chart of [laid.chart, ...(laid.moreCharts ?? [])]) if (chart) pieces.push({ kind: 'chart', chart });
    return { kind: 'pieces', blocks: [laid.key], heading: laid.heading, lead: this.slide([laid]), pieces };
  }

  private part(block: ContentBlock, laid: LaidBlock): PaperPart[] {
    const { t } = this;
    const l = messages(this.locale).reports.lines;
    const dated = (key: string | undefined) => {
      const on = this.shown.date(key);
      return on ? this.said(this.on(on), key) : null;
    };
    if (block.key === 'work') return this.work(block);
    if (block.key === 'changed_since') {
      const said = { milestone_done: t.state.done, milestone_accepted: t.state.accepted, decided: t.state.decided, document_sent: t.state.sent };
      return [
        this.table(block, {
          heading: laid.heading,
          cols: { day: t.cols.day, name: t.cols.what, end: '', quiet: true },
          rows: block.rows.map((r) => this.row('changed_since', r, { day: dated(r.figures.on) ?? { text: t.day.none }, name: stop(this.name(r)), state: { text: said[r.tags[0] as keyof typeof said] ?? said.milestone_done } })),
        }),
      ];
    }
    if (!isListBlock(block)) return [this.pieces(laid)];
    const { heading } = laid;
    switch (block.key) {
      case 'you_owe':
        return [this.owedToUs(block, laid)];
      case 'needs_from_sponsor':
        return [this.neededFromSponsor(block)];
      case 'risks':
      case 'issues':
        return [this.entries(block)];
      case 'decisions':
        return [
          this.table(block, {
            heading,
            cols: { day: t.cols.day, name: t.cols.decision, end: '', quiet: true },
            rows: block.rows.map((r) => {
              const by = this.shown.date(r.figures.decideBy);
              const open = !r.figures.decided;
              return this.row('decisions', r, {
                day: dated(r.figures.decided) ?? (by ? this.said(interpolate(t.day.by, { date: this.on(by) }), r.figures.decideBy) : { text: t.day.none }),
                dayIs: open && !by ? 'none' : open && by! < this.today && !this.client ? 'passed' : 'set',
                name: stop(this.name(r)),
                state: open ? { text: by && by < this.today && !this.client ? t.state.overdue : t.state.toDecide } : null,
                note: this.notes(!open && r.source && this.ending([r.source], (chosen) => interpolate(t.note.chosen, { chosen }))),
              });
            }),
          }),
        ];
      case 'changes':
        return [
          this.table(block, {
            heading,
            cols: { day: t.cols.sent, name: t.cols.change, end: '', quiet: true },
            rows: block.rows.map((r) => {
              const state = (r.tags[0] ?? 'assessing') as keyof typeof l.changeStates;
              return this.row('changes', r, {
                day: dated(r.figures.sent) ?? { text: t.day.notSent },
                dayIs: r.figures.sent ? 'set' : 'none',
                name: stop(interpolate(l.change, { number: formatNumber(this.locale, Number(r.source ?? 0)), name: this.name(r) })),
                state: { text: state === 'sent' ? t.state.sent : stop(l.changeStates[state] ?? l.changeStates.assessing) },
              });
            }),
          }),
        ];
      case 'deliveries':
        return [
          this.table(block, {
            heading,
            cols: { day: t.cols.delivered, name: t.cols.delivery, end: '', quiet: true },
            rows: block.rows.map((r) => {
              const state = (r.tags[0] ?? 'delivered') as keyof typeof l.deliveryStates;
              const answered = this.shown.date(r.figures.accepted);
              return this.row('deliveries', r, { day: dated(r.figures.delivered) ?? { text: t.day.none }, state: this.said(stop(interpolate(l.deliveryStates[state] ?? l.deliveryStates.delivered, { date: answered ? this.on(answered) : '–' })), r.figures.accepted) });
            }),
          }),
        ];
      case 'payments':
      case 'final_payments':
        return [
          this.table(block, {
            heading,
            cols: { day: t.cols.due, name: t.cols.payment, end: t.cols.amount, quiet: false, endSays: true },
            rows: block.rows.map((r) => {
              const overdue = r.tags.includes('overdue');
              const paid = this.shown.date(r.figures.paid);
              const sent = this.shown.date(r.figures.sent);
              return this.row(block.key, r, {
                day: dated(r.figures.due) ?? { text: sent ? t.day.none : t.day.notSent },
                dayIs: !r.figures.due ? 'none' : overdue && !this.client ? 'passed' : 'set',
                state: paid ? this.said(interpolate(t.state.paidOn, { date: this.on(paid) }), r.figures.paid) : overdue ? { text: t.state.overdue } : null,
                end: this.said(this.shown.text(r.figures.amount), r.figures.amount),
                note: this.notes(sent && this.said(interpolate(t.note.sent, { date: this.on(sent) }), r.figures.sent)),
              });
            }),
          }),
        ];
      case 'follow_ups':
        return [
          this.table(block, {
            heading,
            cols: { day: t.cols.plan, name: t.cols.work, end: '', quiet: false },
            rows: block.rows.map((r) => {
              const key = r.figures.expected ?? r.figures.atPace ?? r.figures.finish;
              return this.row('follow_ups', r, { day: dated(key) ?? { text: t.day.none }, dayIs: key ? 'set' : 'none', note: this.notes(!r.figures.expected && r.figures.atPace && interpolate(t.note.pace, { date: this.on(this.shown.date(r.figures.atPace)!) })) });
            }),
          }),
        ];
      case 'lessons':
      case 'benefits':
        return [
          {
            kind: 'pieces',
            blocks: [block.key],
            heading,
            lead: this.slide([block]),
            pieces: block.rows.map((r): PaperPiece => {
              const said = block.key === 'benefits' ? benefitSaid(this.locale, r, (key) => this.shown.raw(key)) : r.nextTime ? asSentence(own(this.locale, r.nextTime)) : '';
              // The two are set side by side as they are, on the sheet and in every file, so the space between them is the words'.
              return { kind: 'line', lead: asSentence(this.name(r)), words: marked(said && ` ${said}`, figuresOf(laid, r.id)), from: block.key, id: r.id };
            }),
          },
        ];
      default:
        return [this.dates([block])];
    }
  }

  // -------------------------------------------------------------------------------------------
  // The whole of it
  // -------------------------------------------------------------------------------------------

  /** What a client's or the team's paper opens with while nobody has written its opening. */
  private openingOfDates(part: Extract<PaperPart, { kind: 'dates' }> | null): string | null {
    const h = this.t.head;
    if (!part) return null;
    const milestones = part.rows.filter((r) => r.mark === 'open' || r.mark === 'done');
    if (milestones.length === 0) return null;
    const passed = part.rows.slice(0, part.now.before).filter((r) => r.mark === 'open' && r.dayIs !== 'none' && (r.state?.text === this.t.state.notDone || r.dayIs === 'passed'));
    if (passed.length) return pluralise(this.locale, h.passed, passed.length, { name: passed[0]!.name, date: passed[0]!.day.text });
    const next = part.rows.find((r) => r.mark === 'open');
    if (!next) return h.allDone;
    return next.dayIs === 'none' ? interpolate(h.nextNoDate, { name: next.name }) : interpolate(h.next, { name: next.name, date: next.day.text });
  }

  private title(): Pick<ReportPaper, 'title' | 'titleOnSlides' | 'to'> {
    const { content, t } = this;
    const heading = this.block('heading') as Extract<ContentBlock, { key: 'heading' }> | null;
    const party = heading?.party ? own(this.locale, heading.party) : null;
    const milestone = content.milestoneTaskId ? (content.blocks.flatMap((b) => (isListBlock(b) ? b.rows : [])).find((r) => r.id === content.milestoneTaskId)?.name ?? null) : null;
    const s = reportPaperWords(this.locale).sheet.for;
    const to = content.audience === 'sponsor' ? s.sponsor : content.audience === 'team' ? s.team : party ? interpolate(s.party, { name: party }) : null;
    // A title somebody gave it stays; the name of its kind is for our own lists, and its reader's paper says whom it is for.
    if (this.laid.title !== reportTitle(this.locale, content.reportKind, content.date, milestone)) return { title: this.laid.title, to };
    if (content.reportKind === 'client_progress' && party) return { title: interpolate(t.title.client, { party }), to: null };
    if (content.reportKind === 'sponsor_summary') {
      const { sponsor } = heading ?? {};
      const called = (as: typeof t.onSlides) => (sponsor ? interpolate(as.sponsor, { name: own(this.locale, sponsor) }) : as.sponsorAlone);
      return { title: called(t.title), titleOnSlides: called(t.onSlides), to: null };
    }
    return { title: this.laid.title, to };
  }

  compose(): ReportPaper {
    const { content, laid, t } = this;
    const nothingToSay = messages(this.locale).reports.report.nothing;
    const one = content.reportKind === 'sponsor_summary';
    const blocks = content.blocks.flatMap((block) => {
      const words = this.laidOf(block.key);
      return block.key === 'heading' || block.key === 'summary' || !words || words.leftOut ? [] : [{ block, laid: words }];
    });
    const silent = blocks.filter((b) => b.laid.empty === nothingToSay && b.laid.lines.length === 0);
    const full = blocks.filter((b) => !silent.includes(b));
    // A page of one day has no period in which anything could have changed.
    const empty = one ? silent.filter((b) => b.block.key !== 'changed_since') : silent;

    // What the paper opens with: its written opening, else the status where its readers get one, else what its dates say.
    const summary = content.words[this.locale]?.summary?.text ?? null;
    const status = (full.find((b) => b.block.key === 'status')?.block as Status | undefined) ?? null;
    const said = !summary && !this.client && status && !this.factByFact ? this.statusWord(status) : null;
    const waiting = !summary && status && !this.factByFact ? this.noStatus(status) : null;
    const parts = new Map<string, PaperPart[]>();
    const put = (key: string, part: PaperPart | PaperPart[] | null) => part && parts.set(key, [part].flat());

    const quiet: ReportPaper['quiet'] = [];
    const inPassing = (b: (typeof full)[number], text: string) => quiet.push({ blocks: [b.block.key], words: { text } });
    // A list with no row, which says only that nobody has confirmed an entry, or what comes after the days it looks at.
    const rowless = full.filter((b) => isListBlock(b.block) && b.block.rows.length === 0);
    const dated = full
      .flatMap((b) => (isListBlock(b.block) && DATED.includes(b.block.key) && !this.held(b.block.key) ? [b.block] : []))
      .sort((a, b) => DATED.indexOf(a.key) - DATED.indexOf(b.key));
    const dates = dated.some((b) => b.rows.length > 0) ? this.dates(dated) : null;
    put('dates', dates);
    const free = (key: 'status' | 'budget') => (this.held(key) ? null : (full.find((b) => b.block.key === key)?.block ?? null));
    const large = [free('status') as Status | null, free('budget') as Budget | null] as const;
    put('facts', this.facts(...large, said !== null || waiting !== null));
    for (const b of full) {
      const { block, laid: words } = b;
      if ((dates && dated.includes(block as ListBlock)) || (large as readonly unknown[]).includes(block)) continue;
      if (rowless.includes(b)) inPassing(b, [...words.lines.map((l) => l.text), words.empty].filter(Boolean).join(' '));
      else if (one && !this.factByFact && block.key === 'issues' && isListBlock(block)) {
        const names = block.rows.map((r) => r.name);
        inPassing(b, this.ending(names, (all) => pluralise(this.locale, t.issue, names.length, { names: all })));
      } else put(block.key, block.key === 'status' ? this.facts(block, null, false) : block.key === 'budget' ? this.facts(null, block, false) : this.part(block, words));
    }
    // What comes next is among the dates already.
    const none = dates ? empty.filter((b) => b.block.key !== 'coming_up') : empty;
    if (none.length) quiet.push({ blocks: none.map((b) => b.block.key), words: { text: interpolate(content.period.from === content.period.to ? t.nothingNow : t.nothing, { parts: joinParts(this.locale, none.map((b) => b.laid.heading)) }) } });

    const order = [...FIRST, 'facts', 'dates', 'risks'];
    const places = [...order, ...[...parts.keys()].filter((k) => !order.includes(k))];

    let head: string | null;
    let sub: string | null = null;
    const points = content.words[this.locale]?.points.map((p) => datesWhole(this.locale, p.text)) ?? [];
    if (summary) ({ head, sub } = openingOf(datesWhole(this.locale, summary)));
    else if (said && status) {
      const [first, ...more] = this.whys(status);
      const finished = status.forecast.case === 'finished';
      head = finished ? forecastSentence(this.locale, forecastOf(status, this.shown), 'other') : first ? interpolate(t.status.sinceWhy, { status: said.word, date: said.since, why: first }) : `${interpolate(t.status.since, { status: said.word, date: said.since })}.`;
      sub = [more.length ? pluralise(this.locale, t.status.more, more.length, { whys: more.join(this.locale === 'ar' ? '؛ ' : '; ') }) : null, this.noteOf(status)].filter(Boolean).join(' ') || null;
    } else if (waiting && status) {
      head = `${t.status.none}.`;
      sub = [...waiting, this.noteOf(status)].filter(Boolean).join(' ') || null;
    } else head = this.openingOfDates(dates);

    return {
      language: this.locale,
      ...this.title(),
      period: one ? interpolate(t.stands, { date: noBreak(formatDate(this.locale, content.period.to, 'long')) }) : laid.period,
      head,
      sub,
      points,
      parts: places.flatMap((k) => parts.get(k) ?? []),
      quiet,
      notes: this.client ? [] : this.ownNotes(),
    };
  }

  /** On our own side's papers: what was changed by hand, with what was computed, and each place the figures come from, once. The sponsor's one page has no room for the second, which a figure opens in the app. */
  private ownNotes(): string[] {
    const files = messages(this.locale).reportFiles;
    const sources = messages(this.locale).reports.sources;
    const figures = this.laid.blocks.filter((b) => !b.leftOut).flatMap((b) => b.figures);
    const edited = new Map(figures.filter((f) => f.edited?.by).map((f) => [f.key, `${asSentence(`${f.label}: ${f.value}`)} ${interpolate(files.editedNote, { name: own(this.locale, f.edited!.by!), value: f.computedText })}`]));
    const from = new Set(figures.flatMap((f) => (f.source ? [sourceName(this.locale, f.source, sources)] : [])).filter((x): x is string => x !== null));
    return [...edited.values(), ...(from.size && this.content.reportKind !== 'sponsor_summary' ? [interpolate(this.t.from, { sources: joinParts(this.locale, [...from]) })] : [])];
  }
}

const sourceName = (locale: Locale, source: FigureSource, sources: Readonly<Record<string, string>>): string | null => {
  const agile = messages(locale).rituals.reports.sources as Readonly<Record<string, string>>;
  return 'savedReportId' in source ? null : (sources[source.measure] ?? agile[source.measure] ?? null);
};

const sentenceOf = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The names of parts in a row, small inside the sentence that they end: "change requests, payments". */
export const joinParts = (locale: Locale, parts: readonly string[]): string => {
  // Parts with a comma of their own are told apart by semicolons.
  const [comma, semicolon] = locale === 'ar' ? ['،', '؛'] : [',', ';'];
  const within = parts.some((p) => p.includes(comma!));
  return parts.map((p) => (locale === 'en' && /^[A-Z][a-z]/.test(p) ? p.charAt(0).toLowerCase() + p.slice(1) : p)).join(`${within ? semicolon : comma} `);
};

/** Everything that a report gives as a fact, as its paper words it: each in a place of its own, and nothing gives way to make it one page. */
export const factsOnPaper = (content: ReportContent, laid: LaidReport): ReportPaper => new Paper(content, laid, true).compose();

/** The report on its paper, in each language it is laid out in. The sponsor's one page is made to be one. */
export function papersOf(content: ReportContent, layouts: readonly LaidReport[]): ReportPapers {
  const whole = layouts.map((laid) => new Paper(content, laid).compose());
  const named = (papers: readonly ReportPaper[]): ReportPapers => Object.fromEntries(papers.map((p) => [p.language, p]));
  if (content.reportKind !== 'sponsor_summary') return named(whole);
  const say = (language: Locale, left: { risks: number; dates: number }) => {
    const { more } = onPaperWords(language);
    return { risks: pluralise(language, more.risks, left.risks), dates: pluralise(language, more.dates, left.dates) };
  };
  const each = onOnePage(whole, { say, fits: (papers) => papers.every((p) => fitsOn([p], ONE_PAGE)) });
  const [en, ar] = onOnePage(whole, { say, fits: (papers) => fitsOn(papers, ONE_PAGE_ACROSS) });
  return { ...named(each), ...(ar && !samePage(en!, each[0]!) ? { both: { en: en!, ar } } : {}) };
}
