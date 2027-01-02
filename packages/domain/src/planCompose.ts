/**
 * The sections of a plan that come straight from what the project already holds: the confirmed
 * facts of the contract, the team list and the Project plan. Nothing here is a judgement, so
 * nothing here needs Deputy: a plan drafted without Deputy still has every one of these sections.
 */
import { isIsoDate, type ContractItemKind, type ItemFields } from './contract';
import { dayOffOf, type DayOff } from './dayOff';
import type { PartyKind } from './project';
import type { ProjectRole } from './roles';
import { daysLate } from './trouble';
import type { WorkCalendar } from './workCalendar';
import { emptyPlan, sectionsOf, type ListItem, type MatrixSection, type PlanContent, type PlanKind, type PlanRef, type TableRow } from './plans';

export interface BriefFact {
  id: string;
  kind: ContractItemKind;
  fields: ItemFields;
  /** Where it was read, such as "Clause 4.3" or "Annex B, clause 2". */
  label: string;
}

export interface BriefPerson {
  id: string;
  name: string;
  organisation: string;
  partyKind: PartyKind;
  roleTitle: string | null;
  projectRole: ProjectRole | null;
}

export interface BriefMilestone {
  name: string;
  /** The day its task is due in the Project plan, which lateness is counted from. */
  deadline: string | null;
  /**
   * The day the contract gives for it, or null where it gives none (`contractDays`): the due date where the task names the clause
   * that sets it, and the clause's own day where the due date is the working day before a day off.
   */
  contract: string | null;
  /** Where the contract gives it, such as "Clause 4.3". */
  source: string | null;
  /** The second date the contract gives for it, and where, until the two are settled; null otherwise. */
  other: { date: string; source: string | null } | null;
  /** When the plan has it now. */
  planned: string;
  done: boolean;
  /** The day of its delivery that stands, while it waits for its party (`isDelivered` in trouble.ts): it is not late then. */
  deliveredOn?: string | null;
}

/**
 * A release as the plan set gives it (docs/delivery-and-agile.md section 17.8), its words already in
 * the plan's language: its name, the milestone it delivers with its due date, its planned date, the
 * sprints it is planned across and its scope.
 */
export interface BriefRelease {
  name: string;
  milestone: string;
  /** The milestone's due date, as the contract gives it; empty when it delivers none. */
  due: string;
  planned: string;
  sprints: string;
  scope: string;
}

export interface PlanningBrief {
  language: 'en' | 'ar';
  facts: BriefFact[];
  people: BriefPerson[];
  milestones: BriefMilestone[];
  /** On a project whose work runs in sprints, its releases in order; absent on every other project. */
  releases?: BriefRelease[];
}

/** The few words composed cells need, in the plan's language. */
export interface ComposeWords {
  percent: (value: number) => string;
  amount: (value: number, currency: string | null) => string;
  daysToPay: (days: number) => string;
  role: (role: ProjectRole) => string;
}

const factRef = (f: BriefFact): PlanRef => ({ kind: 'fact', id: f.id, label: f.label });

function row(id: string, cells: Record<string, string>, origin: TableRow['origin'], refs: PlanRef[]): TableRow {
  return { id, cells, origin, refs, why: null, check: null };
}

function item(id: string, text: string, refs: PlanRef[]): ListItem {
  return { id, text, origin: 'contract', refs, why: null, check: null };
}

const facts = <K extends ContractItemKind>(brief: PlanningBrief, kind: K) => brief.facts.filter((f): f is BriefFact & { fields: ItemFields<K> } => f.kind === kind);

/** A name as criteria are matched to deliverables: case and spacing ignored. */
export const normName = (s: string) => s.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
const norm = normName;

/** What a milestone or a deliverable is called without the contract's number for it: "M4 Release for testing" is the release for testing. */
export const unnumbered = (s: string) => norm(s.trim().replace(/^M\d+[\s:.–-]+/i, ''));

const wordsOf = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * `inner` is part of `outer`: written inside it, or with all its words found in it in the same order.
 * The second catches a shortened name, so "Mobile app guide" counts as part of "Mobile app user guide"
 * and not only "Mobile app" as part of it.
 */
function within(inner: string, outer: string): boolean {
  if (outer.includes(inner)) return true;
  const want = wordsOf(inner);
  let at = 0;
  for (const word of wordsOf(outer)) if (word === want[at]) at++;
  return want.length > 0 && at === want.length;
}

/** `inner` is part of `outer` and not the whole of it. */
const strictlyWithin = (inner: string, outer: string) => inner !== outer && within(inner, outer);

/**
 * The deliverable name a criterion belongs to, among the deliverables' names, or null when it is not
 * clear. A name given exactly wins. Otherwise a name that contains the criterion's, or is contained
 * in it, is a candidate, and a candidate is dropped when another lies between it and the criterion's
 * name ("Mobile app" gives way to "Mobile app user guide" for a criterion on "the mobile app user
 * guide v2"). A criterion still matching two names is left out, so the deliverable shows no
 * acceptance and the check asks for it, rather than showing terms the contract gave another one.
 */
export function deliverableOfCriterion(named: string, titles: readonly string[]): string | null {
  const d = norm(named);
  if (d === '') return null;
  const names = [...new Set(titles.map(norm))];
  if (names.includes(d)) return d;
  const candidates = names.filter((t) => within(d, t) || within(t, d));
  const closest = candidates.filter((t) => !candidates.some((o) => (strictlyWithin(t, o) && within(o, d)) || (strictlyWithin(o, t) && within(d, o))));
  return closest.length === 1 ? closest[0]! : null;
}

/**
 * The day the contract gives for each of the Project plan's milestones: the one its task has from the contract (`given`), or else the
 * one confirmed milestone of the contract by its name ("M1 Project kick-off" is the project kick-off). A due date that somebody
 * wrote without a clause isn't the contract's.
 */
export function contractDays(milestones: readonly { name: string; given: string | null }[], confirmed: readonly { title: string; date: string | null }[]): (string | null)[] {
  const names = milestones.map((m) => m.name);
  const byName = new Map<string, Set<string>>();
  for (const { title, date } of confirmed) {
    const name = date && deliverableOfCriterion(title, names);
    if (name) byName.set(name, (byName.get(name) ?? new Set()).add(date));
  }
  return milestones.map(({ name, given }) => {
    const days = [...(byName.get(norm(name)) ?? [])];
    return given ?? (days.length === 1 ? days[0]! : null);
  });
}

/**
 * Criteria the contract ties to a deliverable by name, each given to one deliverable only. Criteria
 * for every deliverable belong in the acceptance section instead.
 */
function criteriaFor(brief: PlanningBrief, title: string) {
  const titles = facts(brief, 'deliverable').map((d) => d.fields.title);
  const t = norm(title);
  return facts(brief, 'acceptance_criterion').filter((c) => c.fields.deliverable !== null && deliverableOfCriterion(c.fields.deliverable, titles) === t);
}

/** A person's job title and project role, without saying the same thing twice ("Project manager · Project manager"). */
function roleLine(p: BriefPerson, words: ComposeWords): string {
  const role = p.projectRole ? words.role(p.projectRole) : null;
  const repeats = role !== null && p.roleTitle !== null && norm(role) === norm(p.roleTitle);
  return [p.roleTitle, repeats ? null : role].filter(Boolean).join(' · ');
}

/** People who lead or decide: everyone with a project role other than team member or observer. */
const LEADING: readonly ProjectRole[] = ['manager', 'co_manager', 'sponsor', 'client_rep', 'vendor_rep'];

/** A plan with every section that comes from the project's own records filled in, and the rest left for Deputy. */
export function composePlan(kind: PlanKind, brief: PlanningBrief, words: ComposeWords, newId: () => string): PlanContent {
  const content = emptyPlan(kind, brief.language, brief.releases !== undefined);
  const set = (key: string, value: PlanContent['sections'][string]) => {
    content.sections[key] = value;
  };
  /**
   * The day that holds for what the contract gives one: the Project plan's milestone of that name has it once an open point was settled or a
   * change was agreed, and then the contract's other day goes. While the contract still gives two, each row keeps its own.
   */
  const holds = (name: string, date: string | null): string | null => {
    if (!date) return null;
    const [m, ...more] = brief.milestones.filter((x) => unnumbered(x.name) === unnumbered(name));
    return m && !more.length && !m.other && m.contract ? m.contract : date;
  };
  const deliverableRows = (withAcceptance: boolean) =>
    facts(brief, 'deliverable').map((d) => {
      const criteria = withAcceptance ? criteriaFor(brief, d.fields.title) : [];
      const cells: Record<string, string> = { deliverable: d.fields.title, due: holds(d.fields.title, d.fields.dueDate) ?? d.fields.dueRule ?? '' };
      if (withAcceptance) cells.acceptance = criteria.map((c) => c.fields.criterion).join(brief.language === 'ar' ? '؛ ' : '; ');
      return row(newId(), cells, 'contract', [factRef(d), ...criteria.map(factRef)]);
    });

  for (const def of sectionsOf(kind)) {
    const key = def.key;
    if (kind === 'charter' && key === 'deliverables') set(key, { block: 'table', rows: deliverableRows(false) });
    if (kind === 'charter' && key === 'milestones') {
      set(key, {
        block: 'table',
        rows: facts(brief, 'milestone').map((m) => row(newId(), { milestone: m.fields.title, date: holds(m.fields.title, m.fields.date) ?? m.fields.dateRule ?? '' }, 'contract', [factRef(m)])),
      });
    }
    if (kind === 'charter' && key === 'payments') {
      set(key, {
        block: 'table',
        rows: facts(brief, 'payment_term').map((p) => {
          const f = p.fields;
          const value = f.percentage !== null ? words.percent(f.percentage) : f.amount !== null ? words.amount(f.amount, f.currency) : null;
          const days = f.daysToPay !== null ? words.daysToPay(f.daysToPay) : null;
          return row(newId(), { trigger: f.trigger, share: [value, days].filter(Boolean).join(' · ') }, 'contract', [factRef(p)]);
        }),
      });
    }
    if (kind === 'charter' && key === 'people') {
      set(key, {
        block: 'table',
        rows: brief.people
          .filter((p) => p.projectRole !== null && LEADING.includes(p.projectRole))
          .map((p) => row(p.id, { name: p.name, organisation: p.organisation, role: roleLine(p, words) }, 'team', [])),
      });
    }
    if (kind === 'scope' && (key === 'included' || key === 'excluded')) {
      const boundary = key === 'included' ? 'included' : 'excluded';
      set(key, { block: 'list', items: facts(brief, 'scope').filter((s) => s.fields.boundary === boundary).map((s) => item(newId(), s.fields.statement, [factRef(s)])) });
    }
    if (kind === 'scope' && key === 'deliverables') set(key, { block: 'table', rows: deliverableRows(true) });
    if (kind === 'schedule' && key === 'milestones') {
      const rows =
        brief.milestones.length > 0
          ? brief.milestones.map((m) => row(newId(), { milestone: m.name, contract: m.contract ?? '', planned: m.planned }, 'plan', []))
          : facts(brief, 'milestone').map((m) => row(newId(), { milestone: m.fields.title, contract: m.fields.date ?? m.fields.dateRule ?? '', planned: '' }, 'contract', [factRef(m)]));
      set(key, { block: 'table', rows });
    }
    if (kind === 'schedule' && key === 'releases' && brief.releases) {
      set(key, {
        block: 'table',
        rows: brief.releases.map((r) => row(newId(), { release: r.name, milestone: r.milestone, due: r.due, planned: r.planned, sprints: r.sprints, scope: r.scope }, 'plan', [])),
      });
    }
    if (kind === 'stakeholders' && key === 'register') {
      set(key, {
        block: 'table',
        rows: brief.people.map((p) => row(p.id, { name: p.name, organisation: p.organisation, role: roleLine(p, words), needs: '', influence: '', engagement: '' }, 'team', [])),
      });
    }
    if (kind === 'responsibilities' && key === 'matrix') {
      const matrix: MatrixSection = {
        block: 'matrix',
        columns: brief.people.map((p) => ({ id: p.id, name: p.name, personId: p.id })),
        rows: facts(brief, 'deliverable').map((d) => ({ id: newId(), activity: d.fields.title, cells: {}, origin: 'contract' as const, refs: [factRef(d)], why: null, check: null })),
      };
      set(key, matrix);
    }
  }
  return content;
}

interface MarkPlace {
  section: string;
  /** The row and the column whose date it is about. */
  entryId: string;
  column: string;
  /** The milestone, as the Project plan names it. */
  name: string;
}

/**
 * What the project's records say today of a date a plan gives, which the plan's own cell does not:
 * the contract gives a second date and neither is settled; the date has passed and the milestone is
 * not done; or the contract's day (`due`) is a day off, so that the work is due by the working day before it. Never kept in the plan's content: a draft shows it in its row, on the page and in a file,
 * and an approved version stays as it was approved, with the note beside it on the page.
 */
export type PlanDateMark = MarkPlace &
  (
    | { kind: 'two_dates'; due: string; source: string | null; other: { date: string; source: string | null } }
    | { kind: 'late'; due: string; days: number }
    | { kind: 'day_off'; due: string; off: DayOff }
  );

/**
 * A regular message whose rhythm the contract gives in more than one way while the question is open: every
 * way it gives, in its own words, and where. The managers' only, as the reading's issues are.
 */
export interface PlanRhythmMark {
  kind: 'open_rhythm';
  section: 'plan';
  entryId: string;
  column: 'frequency';
  /** The message, as the plan names it. */
  name: string;
  rhythms: { rhythm: string; source: string | null }[];
}

export type PlanMark = PlanDateMark | PlanRhythmMark;

/** The tables that give a milestone's contract date: the column that names it, and the one that dates it. */
const DATED_TABLES: Partial<Record<PlanKind, readonly { section: string; name: string; date: string }[]>> = {
  charter: [
    { section: 'deliverables', name: 'deliverable', date: 'due' },
    { section: 'milestones', name: 'milestone', date: 'date' },
  ],
  scope: [{ section: 'deliverables', name: 'deliverable', date: 'due' }],
  schedule: [
    { section: 'milestones', name: 'milestone', date: 'contract' },
    { section: 'releases', name: 'milestone', date: 'due' },
  ],
};

/**
 * The marks on a plan's dates, row by row. A row belongs to the Project plan's milestone that carries
 * its date and whose name it holds ("M4 Release for user acceptance testing" is the testing release);
 * a row that matches none, or whose date the manager wrote themselves, is only told of a day off. Late is the
 * one test of `trouble.ts`, on the schedule's milestones, which say where the project stands.
 */
export function planDateMarks(kind: PlanKind, content: PlanContent, milestones: readonly BriefMilestone[], today: string, calendar: WorkCalendar): PlanDateMark[] {
  const marks: PlanDateMark[] = [];
  for (const table of DATED_TABLES[kind] ?? []) {
    const section = content.sections[table.section];
    if (section?.block !== 'table') continue;
    for (const r of section.rows) {
      const date = (r.cells[table.date] ?? '').trim();
      const dated = milestones.filter((m) => m.deadline !== null && date !== '' && (m.deadline === date || m.contract === date || m.other?.date === date));
      const named = deliverableOfCriterion(r.cells[table.name] ?? '', dated.map((m) => m.name));
      const m = dated.find((x) => norm(x.name) === named);
      // A version that was given the working day before the contract's day is told the contract's.
      const given = m?.contract && m.deadline === date ? m.contract : date;
      const off = isIsoDate(given) && !m?.other ? dayOffOf(given, calendar) : null;
      if (off) marks.push({ kind: 'day_off', section: table.section, entryId: r.id, column: table.date, name: m?.name ?? (r.cells[table.name] ?? '').trim(), due: given, off });
      if (!m) continue;
      const [first, second] = [{ date: m.deadline!, source: m.source }, ...(m.other ? [m.other] : [])].sort((a, b) => a.date.localeCompare(b.date));
      const place = { section: table.section, entryId: r.id, column: table.date, name: m.name };
      if (second) marks.push({ kind: 'two_dates', ...place, due: first!.date, source: first!.source, other: second });
      const days = daysLate({ status: m.done ? 'done' : 'not_started', due: first!.date, deliveredOn: m.deliveredOn }, today);
      if (kind === 'schedule' && table.section === 'milestones' && days > 0) marks.push({ kind: 'late', ...place, due: first!.date, days });
    }
  }
  return marks;
}

/**
 * Whether a schedule's milestones give the Project plan's dates as they are now: the same contract
 * and planned dates, milestone for milestone. Approving the schedule saves a baseline of the
 * Project plan, so a schedule that disagreed with it would be approved showing one set of dates
 * while later slips were measured against another. Names are not compared, since the manager may
 * word a milestone differently in the schedule.
 */
export function scheduleMatchesPlan(content: PlanContent, milestones: readonly BriefMilestone[]): boolean {
  const section = content.sections.milestones;
  const rows = section?.block === 'table' ? section.rows : [];
  // With no milestones in the Project plan, a planned date in the schedule would be one the baseline does not hold.
  if (milestones.length === 0) return rows.every((r) => (r.cells.planned ?? '').trim() === '');
  const pair = (contract: string, planned: string) => JSON.stringify([contract.trim(), planned.trim()]);
  const plan = milestones.map((m) => pair(m.contract ?? '', m.planned)).sort();
  const schedule = rows.map((r) => pair(r.cells.contract ?? '', r.cells.planned ?? '')).sort();
  return plan.length === schedule.length && plan.every((p, i) => p === schedule[i]);
}
