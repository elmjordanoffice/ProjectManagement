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

export interface PlanningBrief {
  language: 'en' | 'ar';
  facts: BriefFact[];
  people: BriefPerson[];
  milestones: BriefMilestone[];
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

const norm = (s: string) => s.toLocaleLowerCase().replace(/\s+/g, ' ').trim();

/** Criteria the contract ties to a deliverable by name. Criteria for every deliverable belong in the acceptance section instead. */
function criteriaFor(brief: PlanningBrief, title: string) {
  const t = norm(title);
  return facts(brief, 'acceptance_criterion').filter((c) => {
    const d = c.fields.deliverable ? norm(c.fields.deliverable) : '';
    return d !== '' && (d === t || d.includes(t) || t.includes(d));
  });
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
  const content = emptyPlan(kind, brief.language);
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
