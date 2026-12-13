/**
 * The sections of a plan that come straight from what the project already holds: the confirmed
 * facts of the contract, the team list and the Project plan. Nothing here is a judgement, so
 * nothing here needs Deputy: a plan drafted without Deputy still has every one of these sections.
 */
import type { ContractItemKind, ItemFields } from './contract';
import type { PartyKind } from './project';
import type { ProjectRole } from './roles';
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
  /** The task's deadline: in the demo and in drafted plans, the contract's date. */
  deadline: string | null;
  /** When the plan has it now. */
  planned: string;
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
  const deliverableRows = (withAcceptance: boolean) =>
    facts(brief, 'deliverable').map((d) => {
      const criteria = withAcceptance ? criteriaFor(brief, d.fields.title) : [];
      const cells: Record<string, string> = { deliverable: d.fields.title, due: d.fields.dueDate ?? d.fields.dueRule ?? '' };
      if (withAcceptance) cells.acceptance = criteria.map((c) => c.fields.criterion).join('; ');
      return row(newId(), cells, 'contract', [factRef(d), ...criteria.map(factRef)]);
    });

  for (const def of sectionsOf(kind)) {
    const key = def.key;
    if (kind === 'charter' && key === 'deliverables') set(key, { block: 'table', rows: deliverableRows(false) });
    if (kind === 'charter' && key === 'milestones') {
      set(key, {
        block: 'table',
        rows: facts(brief, 'milestone').map((m) => row(newId(), { milestone: m.fields.title, date: m.fields.date ?? m.fields.dateRule ?? '' }, 'contract', [factRef(m)])),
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
          ? brief.milestones.map((m) => row(newId(), { milestone: m.name, contract: m.deadline ?? '', planned: m.planned }, 'plan', []))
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
  const plan = milestones.map((m) => pair(m.deadline ?? '', m.planned)).sort();
  const schedule = rows.map((r) => pair(r.cells.contract ?? '', r.cells.planned ?? '')).sort();
  return plan.length === schedule.length && plan.every((p, i) => p === schedule[i]);
}
