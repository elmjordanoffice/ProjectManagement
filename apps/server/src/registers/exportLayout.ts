/**
 * A register as an export (docs/spaces-and-registers.md section 14): one standard layout for every
 * register. A header with the organisation, the project, the register's name, the date, what it is
 * and how far it may travel; the full table's columns in the register's order; a key to the scales
 * and letters; sources as clause numbers and task names, never quotes; and, in Word and PDF, the
 * register's visual drawn by packages/charts as the app draws it. The rows are what the person
 * exporting may read, read through the same procedures as the app, so nobody exports more than
 * their page shows. Drafts and proposed changes are never exported.
 */
import {
  benefitLinksSvg,
  dateDotsSvg,
  dateWindow,
  lanesSvg,
  partsBarsSvg,
  quarterOf,
  riskMapSvg,
  stakeholderMapSvg,
  stepTracksSvg,
  type SvgVisual,
} from '@almodeer/charts';
import type { WriteSheet, WriteValue } from '@almodeer/documents';
import {
  IMPACT_WORDS,
  LIKELIHOOD_WORDS,
  clausesOf,
  entryNeedsAttention,
  impactWord,
  isIncomplete,
  likelihoodWord,
  logCounts,
  messageCounts,
  regularMessages,
  type Level,
  type RegisterEntryView,
  type RiskPoint,
  type RiskRating,
} from '@almodeer/domain';
import {
  benefitsSentence,
  checksSentence,
  communicationSentence,
  deliverablesSentence,
  formatDate,
  interpolate,
  lessonsSentence,
  logSentence,
  matrixSentence,
  messages,
  nextMessageTitle,
  pluralise,
  raidSentence,
  risksSentence,
  stakeholdersSentence,
  type Locale,
  type Messages,
} from '@almodeer/i18n';
import type { AppRouterOutputs } from '../router';
import type { RegisterExport } from './exportNames';

/** The one rule for which entries need attention (packages/domain registers.ts), under the name the custom reports read it by. */
export { entryNeedsAttention as needsAttention } from '@almodeer/domain';

type Out = AppRouterOutputs;
export type Entries = Out['registers']['entries'];
export type Links = Out['registerPages']['links']['links'];
export type Stakeholders = Out['stakeholders']['list'];
export type Items = Out['communication']['items'];
export type MessageDates = Out['registerPages']['messageDates'];
export type Letters = Out['matrix']['letters'];
export type Checks = Out['quality']['checks'];
export type Deliverables = Out['registerPages']['deliverables'];

/** What a register is drawn from: the procedures the app reads, called as the person exporting. */
export type RegisterData =
  | { kind: 'entries'; entries: Entries; links: Links; clauses: Record<string, string[]>; parties: { id: string; name: string }[] }
  | { kind: 'stakeholders'; list: Stakeholders; items: Items }
  | { kind: 'communication'; items: Items; dates: MessageDates; parties: { id: string; name: string; ourSide: boolean }[]; readsAll: boolean }
  | { kind: 'responsibilities'; letters: Letters; deliverables: Deliverables }
  | { kind: 'quality'; checks: Checks; deliverables: Deliverables };

export interface ExportHeader {
  organisation: string;
  project: { name: string; code: string };
  today: string;
  exportedBy: string;
  /** Only entries safe to share outside: the project manager's choice. */
  externalOnly: boolean;
  /** The entries the person chose, when the file is not the whole register. */
  chosen?: readonly string[] | null;
}

/**
 * A cell as a spreadsheet keeps it: words, a number, a date or a share, which Word and PDF write out in
 * the export's language. Registers hold no amounts of money; those are the budget's exports.
 */
export type Cell = Exclude<WriteValue, { amount: string; digits: number }>;

export interface RegisterLayout {
  title: string;
  /** The lines under the title: organisation, project, the date and what it is, how far it may travel. */
  meta: string[];
  /** The sentence the page opens with, which is the visual's title. */
  sentence: string;
  header: string[];
  rows: Cell[][];
  widths: number[];
  /** Each row's sources, named by clause number or task, with what the row is called. */
  sources: [string, string][];
  key: string[];
  visual: (SvgVisual & { alt: string }) | null;
  /** Many columns: printed across the page. */
  landscape: boolean;
  footer: string;
  /** For the file name: "QPP Risk register 2027-03-10 EN.xlsx". */
  fileName: string;
}

const join = (language: Locale, items: readonly string[]) => items.filter(Boolean).join(language === 'ar' ? '، ' : ', ');
const date = (iso: string | null | undefined): Cell => (iso ? { date: iso } : null);
/** The width of an A4 page's text upright, in pixels at 96 to the inch: the tablet drawing (design-system 14.3). */
const PAGE_WIDTH = 665;

function personName(m: Messages, p: { name: string; onProject: boolean } | null): string {
  if (!p) return '';
  return p.onProject ? p.name : `${p.name} (${m.registerPages.notOnProject})`;
}

function ratingWord(m: Messages, kind: 'likelihood' | 'impact', r: RiskRating | null): string {
  if (r === null) return '';
  if (typeof r === 'string') return m.plans.levels[r];
  return kind === 'likelihood' ? m.registerPages.likelihood[likelihoodWord(r as RiskPoint)] : m.registerPages.impact[impactWord(r as RiskPoint)];
}

function linksOf(links: Links, id: string, pick: (other: Links[number]['to'], relation: string) => boolean): string[] {
  return links.flatMap((l) => {
    if (l.from.id === id && pick(l.to, l.relation)) return [l.to.label ?? ''];
    if (l.to.id === id && pick(l.from, l.relation)) return [l.from.label ?? ''];
    return [];
  });
}

/** Sources by clause number and task, never by quote. */
function entrySources(m: Messages, language: Locale, e: RegisterEntryView, clauses: Record<string, string[]>): string {
  return join(language, [...(clauses[e.id] ?? []).map((c) => interpolate(m.outgoingDoc.clause, { clause: c })), ...e.refs.map((r) => r.label)]);
}

function visual(svg: SvgVisual, alt: string): SvgVisual & { alt: string } {
  return { ...svg, alt };
}

const monthName = (language: Locale) => (day: number) => formatDate(language, new Date(day * 86_400_000), 'month');
const weekName = (language: Locale) => (day: number) => formatDate(language, new Date(day * 86_400_000), 'short');

/** The RAID log's bars: per kind, the part past its date in red, the rest needing attention in amber, the others in ink. */
function raidBars(m: Messages, entries: RegisterEntryView[], kinds: readonly ('risk' | 'assumption' | 'issue' | 'dependency')[]) {
  const r = m.registerPages.raid;
  return kinds.map((kind) => {
    const of = entries.filter((e) => e.kind === kind && e.open);
    const late = of.filter((e) => e.pastItsDate).length;
    const attention = of.filter((e) => !e.pastItsDate && entryNeedsAttention(e)).length;
    const rest = of.length - late - attention;
    return {
      key: kind,
      label: [interpolate(r.bar, { kind: m.registerPages.kindsPlural[kind], count: of.length }), late ? interpolate(r.late, { count: late }) : '', attention ? interpolate(r.attention, { count: attention }) : '']
        .filter(Boolean)
        .join(' · '),
      parts: [
        { key: 'late', count: late, role: 'red' as const },
        { key: 'attention', count: attention, role: 'amber' as const },
        { key: 'rest', count: rest, role: 'ink' as const },
      ],
    };
  });
}

function entriesLayout(register: Extract<RegisterExport, 'risks' | 'raid' | 'issues' | 'assumptions' | 'dependencies' | 'lessons' | 'benefits'>, data: Extract<RegisterData, { kind: 'entries' }>, language: Locale, externalOnly: boolean, chosen: readonly string[] | null) {
  const m = messages(language);
  const p = m.registerPages;
  const c = p.columns;
  const w = { m, locale: language };
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  // Every count and sentence below is of what the file holds, so a file of chosen entries never counts the others.
  const all = data.entries.entries.filter((e) => (!externalOnly || e.sharing === 'external_safe') && (!chosen || chosen.includes(e.id)));
  const today = data.entries.today ?? '';
  const sources = (e: RegisterEntryView) => entrySources(m, language, e, data.clauses);
  const status = (e: RegisterEntryView) => (p.statuses[e.kind] as Record<string, string>)[e.status] ?? e.status;
  const shared = (e: RegisterEntryView) => (e.sharing === 'external_safe' ? p.yes : p.no);
  const label = (e: RegisterEntryView) => e.label ?? '';
  /** An entry's fields by name, read loosely: every kind's keys are present, null when unknown (packages/domain registers.ts). */
  const f = (e: RegisterEntryView) => e.fields as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const tasks = (e: RegisterEntryView, relation: string) => linksOf(data.links, e.id, (o, rel) => o.type === 'plan_task' && rel === relation);
  const sourceRows = (rows: RegisterEntryView[]) => rows.map((e) => [`${label(e)} ${e.title}`.trim(), sources(e)] as [string, string]).filter(([, s]) => s !== '');
  switch (register) {
    case 'risks': {
      const rows = all;
      const attention = rows.filter((e) => e.needsAttention).length;
      const sentence = risksSentence(w, { total: rows.length, attention });
      const fivePoint = rows.filter((e) => typeof f(e).likelihood === 'number' && typeof f(e).impact === 'number');
      return {
        sentence,
        header: [c.number, c.risk, p.fields.cause, p.fields.effect, p.fields.likelihood, p.fields.impact, c.owner, p.fields.response, p.fields.earlySign, c.reviewOn, c.lastReviewed, c.status, c.threatens, c.sources, c.sharing],
        rows: rows.map((e): Cell[] => [
          label(e),
          e.title,
          text(f(e).cause),
          text(f(e).effect),
          ratingWord(m, 'likelihood', f(e).likelihood as RiskRating | null),
          ratingWord(m, 'impact', f(e).impact as RiskRating | null),
          personName(m, e.owner),
          text(f(e).response),
          text(f(e).earlySign),
          date(e.reviewOn),
          date(e.lastReviewedOn),
          status(e),
          join(language, tasks(e, 'threatens')),
          sources(e),
          shared(e),
        ]),
        widths: [7, 40, 26, 26, 14, 12, 20, 34, 26, 12, 12, 10, 28, 24, 10],
        sources: sourceRows(rows),
        key: [m.registerPages.exports.likelihoodKey, m.registerPages.exports.impactKey, p.riskRule],
        visual:
          rows.length === 0
            ? null
            : visual(
                riskMapSvg({
                  risks: fivePoint.map((e) => ({
                    id: e.id,
                    likelihood: f(e).likelihood as number,
                    impact: f(e).impact as number,
                    incomplete: isIncomplete(e),
                    overdue: e.pastItsDate,
                  })),
                  scale: 5,
                  width: PAGE_WIDTH,
                  likelihoodSteps: LIKELIHOOD_WORDS.map((x) => m.registerPages.likelihood[x]),
                  impactSteps: IMPACT_WORDS.map((x) => m.registerPages.impact[x]),
                  words: { likelihood: p.fields.likelihood, impact: p.fields.impact, incomplete: m.visuals.riskMap.incomplete, overdue: m.visuals.riskMap.overdue },
                  title: sentence,
                  dir,
                }),
                `${sentence} ${p.riskRule}`,
              ),
        landscape: true,
      };
    }
    case 'raid':
    case 'issues':
    case 'dependencies': {
      const kinds = register === 'raid' ? (['risk', 'assumption', 'issue', 'dependency'] as const) : register === 'issues' ? (['issue'] as const) : (['dependency'] as const);
      const rows = all.filter((e) => (kinds as readonly string[]).includes(e.kind));
      const open = rows.filter((e) => e.open);
      const sentence =
        register === 'raid'
          ? raidSentence(w, { total: rows.length, attention: open.filter(entryNeedsAttention).length })
          : logSentence(w, register, logCounts(rows, register === 'issues' ? 'issue' : 'dependency', data.entries.today ?? ''));
      const bars = raidBars(m, rows, kinds);
      const pic = rows.length === 0 ? null : visual(partsBarsSvg({ bars, width: PAGE_WIDTH, title: sentence, dir }), `${sentence} ${bars.map((b) => b.label).join('. ')}.`);
      if (register === 'raid') {
        const listed = open;
        return {
          sentence,
          header: [c.number, c.kind, c.title, c.owner, c.status, c.dateThatMatters, c.attention],
          rows: listed.map((e): Cell[] => [label(e), p.kinds[e.kind], e.title, e.kind === 'assumption' ? (e.verifier ? interpolate(p.verifies, { name: personName(m, e.verifier) }) : '') : personName(m, e.owner), status(e), date(e.dueOn), entryNeedsAttention(e) ? p.yes : p.no]),
          widths: [7, 14, 50, 22, 12, 12, 12],
          sources: sourceRows(listed),
          key: [m.registerPages.exports.sourcesKey],
          visual: pic,
          landscape: false,
        };
      }
      if (register === 'issues') {
        return {
          sentence,
          header: [c.number, c.issue, p.fields.issueImpact, p.fields.action, c.owner, c.raisedOn, c.reviewOn, c.status, c.closedOn, c.linked, c.sources, c.sharing],
          rows: rows.map((e): Cell[] => [
            label(e),
            e.title,
            text(f(e).impact),
            text(f(e).action),
            personName(m, e.owner),
            date(e.raisedOn),
            date(e.reviewOn),
            status(e),
            date(e.closedOn),
            join(language, linksOf(data.links, e.id, (o) => o.type === 'plan_task' || (o.type === 'register_entry' && 'kind' in o && o.kind === 'risk'))),
            sources(e),
            shared(e),
          ]),
          widths: [7, 40, 26, 26, 20, 12, 12, 10, 12, 26, 24, 10],
          sources: sourceRows(rows),
          key: [m.registerPages.exports.sourcesKey],
          visual: pic,
          landscape: true,
        };
      }
      const party = (id: unknown) => data.parties.find((x) => x.id === id)?.name ?? '';
      return {
        sentence,
        header: [c.number, c.dependency, c.onWhom, p.fields.direction, c.forTask, p.fields.neededBy, c.status, c.closedOn, c.sources, c.sharing],
        rows: rows.map((e): Cell[] => {
          const on = e.onPerson ? personName(m, e.onPerson) : party(f(e).onPartyId);
          const direction = f(e).direction as 'we_wait' | 'they_wait' | null;
          return [
            label(e),
            text(f(e).needed) || e.title,
            on,
            direction ? p.directions[direction] : '',
            join(language, tasks(e, 'depends_on')),
            date(f(e).neededBy as string | null),
            status(e),
            date(e.closedOn),
            sources(e),
            shared(e),
          ];
        }),
        widths: [7, 40, 24, 18, 26, 12, 10, 12, 24, 10],
        sources: sourceRows(rows),
        key: [m.registerPages.exports.sourcesKey],
        visual: pic,
        landscape: true,
      };
    }
    case 'assumptions': {
      const rows = all.filter((e) => e.kind === 'assumption');
      const sentence = logSentence(w, 'assumptions', logCounts(rows, 'assumption', data.entries.today ?? ''));
      const dated = rows.filter((e) => typeof f(e).confirmBy === 'string');
      const window = dateWindow(dated.map((e) => f(e).confirmBy as string), today);
      return {
        sentence,
        header: [c.number, c.assumption, p.fields.restsOn, p.fields.whoCanConfirm, p.fields.confirmBy, c.restsOnTask, c.status, c.closedOn, c.sources, c.sharing],
        rows: rows.map((e): Cell[] => [
          label(e),
          e.title,
          text(f(e).restsOn),
          personName(m, e.verifier),
          date(f(e).confirmBy as string | null),
          join(language, tasks(e, 'depends_on')),
          status(e),
          date(e.closedOn),
          sources(e),
          shared(e),
        ]),
        widths: [7, 40, 26, 20, 12, 26, 14, 12, 24, 10],
        sources: sourceRows(rows),
        key: [m.registerPages.exports.sourcesKey],
        visual:
          dated.length === 0
            ? null
            : visual(
                dateDotsSvg({
                  marks: dated.map((e) => ({ id: e.id, on: f(e).confirmBy as string, filled: e.status === 'confirmed', late: e.pastItsDate })),
                  from: window.from,
                  to: window.to,
                  today,
                  width: PAGE_WIDTH,
                  month: monthName(language),
                  words: { today: m.visuals.today },
                  title: sentence,
                  dir,
                }),
                sentence,
              ),
        landscape: true,
      };
    }
    case 'lessons': {
      const rows = all.filter((e) => e.kind === 'lesson');
      const latest = rows.map((e) => e.raisedOn).sort().at(-1) ?? null;
      const sentence = lessonsSentence(w, { total: rows.length, latest });
      const window = dateWindow(rows.map((e) => e.raisedOn), today);
      return {
        sentence,
        header: [c.number, p.fields.whatHappened, p.fields.learned, p.fields.nextTime, c.owner, c.status, c.drawnFrom, c.raisedOn, c.sources],
        rows: rows.map((e): Cell[] => [
          label(e),
          text(f(e).whatHappened) || e.title,
          text(f(e).learned),
          text(f(e).nextTime),
          personName(m, e.owner),
          status(e),
          join(language, linksOf(data.links, e.id, (o) => o.type === 'register_entry' || o.type === 'decision')),
          date(e.raisedOn),
          sources(e),
        ]),
        widths: [7, 34, 34, 34, 20, 10, 26, 12, 24],
        sources: sourceRows(rows),
        key: [m.registerPages.exports.sourcesKey],
        visual:
          rows.length === 0
            ? null
            : visual(
                dateDotsSvg({
                  marks: rows.map((e) => ({ id: e.id, on: e.raisedOn, filled: e.status === 'applied', late: false })),
                  from: window.from,
                  to: window.to,
                  today,
                  width: PAGE_WIDTH,
                  month: monthName(language),
                  words: { today: m.visuals.today },
                  title: sentence,
                  dir,
                }),
                sentence,
              ),
        landscape: true,
      };
    }
    case 'benefits': {
      const rows = all.filter((e) => e.kind === 'benefit');
      const restsOn = (e: RegisterEntryView) => linksOf(data.links, e.id, (o, rel) => o.type === 'deliverable' && rel === 'depends_on');
      const deliverables = [...new Set(rows.flatMap(restsOn))];
      const sentence = benefitsSentence(w, { total: rows.length, deliverables: deliverables.length });
      return {
        sentence,
        header: [c.number, c.benefit, p.fields.measure, p.fields.startingValue, p.fields.target, p.fields.targetDate, c.owner, c.restsOnDeliverables, c.status, c.sources],
        rows: rows.map((e): Cell[] => [
          label(e),
          e.title,
          text(f(e).measure),
          text(f(e).startingValue),
          text(f(e).target),
          date(f(e).targetDate as string | null),
          personName(m, e.owner),
          join(language, restsOn(e)),
          status(e),
          sources(e),
        ]),
        widths: [7, 40, 34, 14, 14, 12, 20, 30, 10, 24],
        sources: sourceRows(rows),
        key: [m.registerPages.exports.sourcesKey],
        visual:
          rows.length === 0
            ? null
            : visual(
                benefitLinksSvg({
                  benefits: rows.map((e) => ({ id: e.id, label: e.title, restsOn: restsOn(e) })),
                  deliverables: deliverables.map((d) => ({ key: d, label: d })),
                  width: PAGE_WIDTH,
                  title: benefitsSentence(w, { total: rows.length, deliverables: deliverables.length }, 'title'),
                  dir,
                }),
                sentence,
              ),
        landscape: true,
      };
    }
  }
}

function stakeholdersLayout(data: Extract<RegisterData, { kind: 'stakeholders' }>, language: Locale) {
  const m = messages(language);
  const p = m.registerPages;
  const c = p.columns;
  const w = { m, locale: language };
  const manages = data.list.canManage;
  const rows = data.list.rows;
  const name = (s: Stakeholders['rows'][number]) => (s.person ? personName(m, s.person) : (s.groupName ?? ''));
  const level = (l: Level | null) => (l ? m.plans.levels[l] : '');
  const placed = rows.filter((s) => s.quarter !== null);
  const closely = placed.filter((s) => s.quarter === 'manage_closely');
  const lessEngaged = manages ? closely.filter((s) => s.assessment && s.assessment.engagementNow && s.assessment.engagementWanted && rank(s.assessment.engagementNow) < rank(s.assessment.engagementWanted)).length : null;
  const sentence = stakeholdersSentence(w, { placed: placed.length, closely: closely.map(name), lessEngaged });
  const reach = (s: Stakeholders['rows'][number]) =>
    join(
      language,
      data.items.items.filter((i) => i.audiencePartyId === s.partyId || (s.person && i.named.some((n) => n.id === s.person!.id))).map((i) => i.what),
    );
  const base = [c.person, c.organisation, c.role, c.influence, c.interest, c.quarter, c.relationshipOwner, c.messages];
  const header = manages ? [...base, c.attitude, c.engagementNow, c.engagementWanted, c.needs, c.approach, c.assessed] : base;
  const body = rows.map((s): Cell[] => {
    const shared: Cell[] = [name(s), s.partyName, s.role ?? '', level(s.influence), level(s.interest), s.quarter ? p.stakeholders.quarters[s.quarter] : '', personName(m, s.relationshipOwner), reach(s)];
    if (!manages) return shared;
    const a = s.assessment;
    return [
      ...shared,
      a ? p.stakeholders.attitudes[a.attitude] : '',
      level(a?.engagementNow ?? null),
      level(a?.engagementWanted ?? null),
      a?.needs ?? '',
      a?.approach ?? '',
      a ? interpolate(p.stakeholders.assessedBy, { name: a.assessedBy, date: formatDate(language, a.assessedOn) }) : '',
    ];
  });
  return {
    sentence,
    header,
    rows: body,
    widths: manages ? [24, 22, 22, 10, 10, 18, 20, 30, 12, 12, 12, 30, 30, 20] : [24, 22, 22, 10, 10, 18, 20, 30],
    sources: [] as [string, string][],
    key: [p.exports.levelsKey],
    visual:
      placed.length === 0
        ? null
        : visual(
            stakeholderMapSvg({
              people: placed.map((s) => ({ id: s.id, initials: initials(name(s)), influence: s.influence!, interest: s.interest! })),
              width: PAGE_WIDTH,
              quarters: p.stakeholders.quarters,
              words: { influence: p.stakeholders.influence, interest: p.stakeholders.interest },
              title: sentence,
              dir: language === 'ar' ? 'rtl' : 'ltr',
            }),
            `${sentence} ${placed.map((s) => interpolate(p.stakeholders.person, { name: name(s), quarter: p.stakeholders.quarters[quarterOf(s.influence!, s.interest!)] })).join('; ')}.`,
          ),
    landscape: true,
  };
}

const rank = (l: Level) => ({ low: 0, medium: 1, high: 2 })[l];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length === 0 ? '' : parts.length === 1 ? parts[0]!.slice(0, 2).toUpperCase() : `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function communicationLayout(data: Extract<RegisterData, { kind: 'communication' }>, language: Locale, externalOnly: boolean) {
  const m = messages(language);
  const p = m.registerPages;
  const c = p.columns;
  const w = { m, locale: language };
  const items = data.items.items.filter((i) => !externalOnly || i.sharing === 'external_safe');
  const audience = (i: Items['items'][number]) => i.audiencePartyName ?? i.audienceGroup ?? '';
  const nextOn = (i: Items['items'][number]) => data.dates.dates[i.id]?.nextOn ?? null;
  // The clause of the obligation a message answers, by number only (the managers read it; nobody else gets the obligation).
  const clauseOfItem = (i: Items['items'][number]) => data.dates.obligations.find((o) => o.factId === data.dates.dates[i.id]?.obligationFactId)?.clause ?? null;
  const counts = data.dates.managed ? messageCounts(items, data.dates.dates) : { total: items.length, notices: null, unscheduled: 0 };
  const reached = new Set(items.map((i) => i.audiencePartyId).filter(Boolean));
  // A team member reads only their own messages, so who the plan misses is not theirs to say.
  const unreached = data.readsAll ? data.parties.filter((x) => !x.ourSide && !reached.has(x.id)).map((x) => x.name) : [];
  const sentence = communicationSentence(w, { ...counts, unreached });
  const dated = items.filter((i) => nextOn(i) !== null).sort((a, b) => nextOn(a)!.localeCompare(nextOn(b)!));
  const first = dated[0];
  const title = nextMessageTitle(w, first ? { what: first.what, audience: audience(first), on: nextOn(first)!, kind: first.kind } : null, regularMessages(items));
  const lanes = [...new Set(dated.map(audience))].map((a) => ({ key: a, label: a, marks: dated.filter((i) => audience(i) === a).map((i) => ({ id: i.id, on: nextOn(i)! })) }));
  return {
    // As the page opens: for the managers who hears next, then the count; for anyone else the count alone.
    sentence: data.dates.managed ? `${title} ${sentence}` : sentence,
    header: [c.what, c.audience, c.purpose, c.frequency, c.channel, c.owner, c.messageKind, c.language, c.obligation, c.nextDate, c.sources],
    rows: items.map((i): Cell[] => [
      i.what,
      audience(i),
      i.purpose ?? '',
      i.frequency ?? '',
      i.channel ?? '',
      personName(m, i.owner),
      [i.kind ? p.communication.kinds[i.kind] : '', data.dates.dates[i.id]?.notice ? p.communication.notice : ''].filter(Boolean).join(' · '),
      i.language ? p.communication.languages[i.language] : '',
      i.obligation ?? '',
      date(nextOn(i)),
      clauseOfItem(i) ? interpolate(m.outgoingDoc.clause, { clause: clauseOfItem(i)! }) : '',
    ]),
    widths: [36, 24, 30, 18, 16, 20, 14, 12, 30, 12, 20],
    sources: [] as [string, string][],
    key: [p.exports.sourcesKey],
    visual:
      lanes.length === 0 || !data.dates.today
        ? null
        : visual(
            lanesSvg({
              lanes,
              today: data.dates.today ?? '',
              width: PAGE_WIDTH,
              week: weekName(language),
              words: { today: m.visuals.today },
              title,
              dir: language === 'ar' ? 'rtl' : 'ltr',
            }),
            `${title} ${sentence}`,
          ),
    landscape: true,
  };
}

function responsibilitiesLayout(data: Extract<RegisterData, { kind: 'responsibilities' }>, language: Locale) {
  const m = messages(language);
  const p = m.registerPages;
  const c = p.columns;
  const w = { m, locale: language };
  const letters = data.letters.letters;
  const subjects = new Map<string, { label: string; kind: string }>();
  for (const d of data.deliverables.deliverables) subjects.set(`deliverable:${d.key}`, { label: d.label, kind: 'deliverable' });
  for (const l of letters) if (!subjects.has(l.subjectKey)) subjects.set(l.subjectKey, { label: l.subject, kind: l.subjectKind });
  const rows = [...subjects.entries()].map(([key, s]) => {
    const of = letters.filter((l) => l.subjectKey === key);
    const names = (letter: string) => of.filter((l) => l.letter === letter).map((l) => personName(m, l.person));
    const held = new Set(of.filter((l) => l.letter === 'A' && l.person.onProject).map((l) => l.person.id));
    return { key, label: s.kind === 'deliverable' ? s.label : `${s.label} (${s.kind === 'task' ? p.matrix.task : p.matrix.activity})`, kind: s.kind, a: names('A'), r: names('R'), c: names('C'), i: names('I'), gap: held.size !== 1 };
  });
  const deliverableRows = rows.filter((r) => r.kind === 'deliverable');
  const sentence = matrixSentence(w, { deliverables: deliverableRows.length, gaps: deliverableRows.filter((r) => r.gap).length, started: letters.length > 0 });
  return {
    sentence,
    header: [c.row, c.accountable, c.responsible, c.consulted, c.informed],
    rows: rows.map((r): Cell[] => [r.label, join(language, r.a), join(language, r.r), join(language, r.c), join(language, r.i)]),
    widths: [40, 24, 30, 30, 30],
    sources: [] as [string, string][],
    key: [p.exports.raciKey],
    visual: null,
    landscape: false,
  };
}

function qualityLayout(data: Extract<RegisterData, { kind: 'quality' }>, language: Locale) {
  const m = messages(language);
  const p = m.registerPages;
  const c = p.columns;
  const w = { m, locale: language };
  const checks = data.checks.checks;
  const manages = data.deliverables.managed;
  const ofDeliverable = (key: string) => checks.filter((q) => q.subjectKey === `deliverable:${key}`);
  const steps = (d: Deliverables['deliverables'][number]) => {
    const own = ofDeliverable(d.key);
    const done = own.length > 0 && own.every((q) => q.status === 'passed' || q.status === 'not_applicable');
    return [d.hasCriteria || own.length > 0, done, d.deliveredOn !== null, d.acceptedOn !== null];
  };
  const sentence = manages
    ? deliverablesSentence(w, {
        total: data.deliverables.deliverables.length,
        accepted: data.deliverables.deliverables.filter((d) => d.acceptedOn !== null).length,
        noCriteria: data.deliverables.deliverables.filter((d) => !d.hasCriteria && ofDeliverable(d.key).length === 0).length,
        unlinked: data.deliverables.deliverables.filter((d) => d.taskId === null).length,
        unattached: { count: data.deliverables.unattached.length, clauses: clausesOf(data.deliverables.unattached) },
      })
    : checksSentence(w, { total: checks.length, passed: checks.filter((q) => q.status === 'passed').length });
  const checkRows = checks.map((q): Cell[] => [
    q.subject,
    q.check,
    q.criterion ?? '',
    p.deliverables.checkStatuses[q.status],
    q.evidenceNote ?? '',
    q.checkedBy ?? '',
    date(q.checkedOn),
  ]);
  const deliverableRows = manages
    ? data.deliverables.deliverables.map((d): Cell[] => {
        const own = ofDeliverable(d.key);
        return [
          d.label,
          p.deliverables.checksOf.replace('{passed}', String(own.filter((q) => q.status === 'passed').length)).replace('{total}', String(own.length)),
          date(d.deliveredOn),
          date(d.reviewEnds),
          date(d.acceptedOn),
          d.taskId === null ? p.deliverables.notLinked : d.acceptedOn ? (d.bySilence ? p.deliverables.bySilence : d.acceptedBy ? interpolate(p.deliverables.acceptedBy, { name: d.acceptedBy }) : '') : '',
        ];
      })
    : [];
  return {
    sentence,
    header: manages ? [c.deliverable, c.checks, c.delivered, c.reviewEnds, c.accepted, ''] : [c.deliverable, c.check, c.criterion, c.status, c.evidence, c.checkedBy, c.checkedOn],
    rows: manages ? deliverableRows : checkRows,
    widths: manages ? [36, 20, 14, 14, 14, 30] : [30, 36, 26, 14, 30, 20, 12],
    checks: manages ? { header: [c.deliverable, c.check, c.criterion, c.status, c.evidence, c.checkedBy, c.checkedOn], rows: checkRows } : null,
    sources: [] as [string, string][],
    key: [p.exports.sourcesKey],
    visual:
      manages && data.deliverables.deliverables.length > 0
        ? visual(
            stepTracksSvg({
              tracks: data.deliverables.deliverables.map((d) => ({ key: d.key, label: d.label, done: steps(d) })),
              steps: [p.deliverables.steps.criteria, p.deliverables.steps.checks, p.deliverables.steps.delivered, p.deliverables.steps.accepted],
              width: PAGE_WIDTH,
              title: sentence,
              dir: language === 'ar' ? 'rtl' : 'ltr',
            }),
            sentence,
          )
        : null,
    landscape: false,
  };
}

/** The register's name in the export's language, for its title and file name. */
export function registerName(m: Messages, register: RegisterExport): string {
  return m.registerPages.names[register];
}

/** Lays a register out once for every format: the spreadsheet's sheets and the document's blocks are both read from it. */
export function layoutRegister(register: RegisterExport, data: RegisterData, header: ExportHeader, language: Locale): RegisterLayout & { checks?: { header: string[]; rows: Cell[][] } | null } {
  const m = messages(language);
  const p = m.registerPages;
  const body =
    data.kind === 'entries' && register !== 'stakeholders' && register !== 'communication' && register !== 'responsibilities' && register !== 'quality'
      ? entriesLayout(register, data, language, header.externalOnly, header.chosen ?? null)
      : data.kind === 'stakeholders'
        ? stakeholdersLayout(data, language)
        : data.kind === 'communication'
          ? communicationLayout(data, language, header.externalOnly)
          : data.kind === 'responsibilities'
            ? responsibilitiesLayout(data, language)
            : data.kind === 'quality'
              ? qualityLayout(data, language)
              : null;
  if (!body) throw new Error(`No layout for ${register}`);
  const name = registerName(m, register);
  const managersOnly = data.kind === 'stakeholders' && data.list.canManage;
  const travel = managersOnly ? p.exports.managersOnly : header.externalOnly ? p.exports.safe : p.exports.internal;
  return {
    ...body,
    title: name,
    meta: [
      interpolate(p.exports.organisation, { name: header.organisation }),
      interpolate(p.exports.project, { name: header.project.name }),
      interpolate(p.exports.live, { date: formatDate(language, header.today, 'long') }),
      travel,
      ...(header.chosen && data.kind === 'entries' ? [pluralise(language, p.exports.chosen, body.rows.length)] : []),
    ],
    footer: interpolate(p.exports.exportedBy, { name: header.exportedBy, date: formatDate(language, header.today, 'long') }),
    fileName: `${header.project.code} ${name} ${header.today} ${language.toUpperCase()}`,
  };
}

/** The spreadsheet: the register on its own sheet with a frozen header, the sources on a second, the key and the header lines on a third. */
export function registerSheets(layout: RegisterLayout & { checks?: { header: string[]; rows: Cell[][] } | null }, language: Locale): WriteSheet[] {
  const m = messages(language);
  const rtl = language === 'ar';
  const sheets: WriteSheet[] = [{ name: layout.title, rows: [layout.header, ...layout.rows], widths: layout.widths, rtl }];
  if (layout.checks) sheets.push({ name: m.registerPages.columns.checks, rows: [layout.checks.header, ...layout.checks.rows], widths: [30, 36, 26, 14, 30, 20, 12], rtl });
  sheets.push({ name: m.registerPages.exports.sourcesSheet, rows: [[m.registerPages.columns.title, m.registerPages.columns.sources], ...layout.sources], widths: [50, 50], rtl });
  sheets.push({
    name: m.registerPages.exports.keySheet,
    rows: [[layout.title], ...layout.meta.map((line) => [line]), [layout.sentence], ...layout.key.map((line) => [line]), [layout.footer]],
    widths: [110],
    rtl,
  });
  return sheets;
}

/** A cell as words, for Word and PDF: dates in the export's language. */
export function cellText(language: Locale, cell: Cell): string {
  if (cell === null) return '';
  if (typeof cell === 'string') return cell;
  if (typeof cell === 'number' || typeof cell === 'boolean') return String(cell);
  if ('date' in cell) return formatDate(language, cell.date);
  return `${Math.round(cell.percent * 100)}%`;
}
