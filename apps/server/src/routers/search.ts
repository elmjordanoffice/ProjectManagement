/**
 * The command palette's search (UX-17): tasks and milestones by name or row number, commitments by
 * who owes them or whom they are owed to, meeting briefs, risks in the risk register and contract
 * passages. Everything is read under the caller's row-level security, so nobody finds anything they
 * could not open: a team member finds no brief, a client finds only the commitments on their own
 * page, and an observer finds no task.
 *
 * Each kind of result has its own provider, run in the order the palette shows its groups. A later
 * kind (project memory, in Phase 3b) is one more provider in PROVIDERS and one more group in the
 * app's palette (apps/app/src/shell/paletteGroups.ts).
 */
import { sql, type Tx } from '@almodeer/db';
import {
  matchRank,
  parsePlanContent,
  rowNumberIn,
  textMatches,
  type Confidence,
  type MeetingWith,
} from '@almodeer/domain';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { loadCommitments, projectToday, type CommitmentsData } from '../commitments/load';

export const SEARCH_KINDS = ['task', 'commitment', 'brief', 'risk', 'passage'] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

/** Kinds the palette may ask for in full, when what was typed names the kind ("risks", "briefs"). */
const BROWSABLE = ['brief', 'risk'] as const;

/** At most this many results of each kind, so one kind never pushes the others out of view. */
const LIMIT: Record<SearchKind, number> = { task: 8, commitment: 5, brief: 5, risk: 5, passage: 8 };

export type SearchHit =
  | {
      kind: 'task';
      id: string;
      row: number;
      name: string;
      milestone: boolean;
      summary: boolean;
      done: boolean;
      /** The top-level phase it sits in, when it is not one itself. */
      phase: string | null;
      owners: string[];
    }
  | {
      kind: 'commitment';
      /** The task it is. */
      id: string;
      name: string;
      due: string | null;
      kept: boolean;
      overdue: boolean;
      owners: string[];
      /** The party outside the team it is owed to, if any. */
      owedTo: string | null;
      /** The caller sees the plan: the commitment opens as a task. Otherwise it is on their Commitments page. */
      opensTask: boolean;
    }
  | { kind: 'brief'; id: string; meetsOn: string; with: MeetingWith; partyName: string | null; title: string | null; past: boolean }
  | { kind: 'risk'; id: string; risk: string; owner: string; sign: string; draft: boolean }
  | { kind: 'passage'; id: string; documentId: string; documentTitle: string; clauseRef: string | null; text: string };

interface Search {
  tx: Tx;
  projectId: string;
  /** The project's date, where the project is (the plan's "today"). */
  today: () => Promise<string | null>;
  query: string;
  row: number | null;
  /** Words long enough to compare with text: a single letter would match nearly everything. */
  words: boolean;
  browse: ReadonlySet<SearchKind>;
  /** The plan with its commitments, read once and shared by the providers that need it. */
  plan: () => Promise<CommitmentsData | null>;
  /** Tasks already found by name or row, which the commitments leave out. */
  seen: Set<string>;
}

type Provider = (s: Search) => Promise<SearchHit[]>;

const tasks: Provider = async (s) => {
  if (!s.words && s.row === null) return [];
  const data = await s.plan();
  if (!data) return [];
  const { snapshot } = data;
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  const topOf = (id: string) => {
    let task = byId.get(id);
    while (task?.parentId) task = byId.get(task.parentId);
    return task;
  };
  const found = snapshot.tasks
    .filter((x) => x.row === s.row || (s.words && textMatches(s.query, x.name)))
    .sort((a, b) => Number(b.row === s.row) - Number(a.row === s.row) || matchRank(s.query, a.name) - matchRank(s.query, b.name) || a.row - b.row)
    .slice(0, LIMIT.task);
  return found.map((x) => {
    s.seen.add(x.id);
    const top = topOf(x.id);
    return {
      kind: 'task' as const,
      id: x.id,
      row: x.row,
      name: x.name,
      milestone: x.milestone,
      summary: x.summary,
      done: x.status === 'done',
      phase: top && top.id !== x.id ? top.name : null,
      owners: x.assignees.map((a) => people.get(a.personId) ?? '').filter(Boolean),
    };
  });
};

/** Whose commitments, and whom they are owed to: "Salma" finds what Salma Rahman owes, "Qamar" what is owed to the client. */
const commitments: Provider = async (s) => {
  if (!s.words) return [];
  const data = await s.plan();
  if (data) {
    const people = new Map(data.snapshot.people.map((p) => [p.id, p.name]));
    const parties = new Map(data.snapshot.parties.map((p) => [p.id, p.name]));
    return data.commitments
      .filter((c) => !s.seen.has(c.taskId))
      .map((c) => ({ c, owners: c.owners.map((o) => people.get(o.personId) ?? '').filter(Boolean), owedTo: c.owedToPartyId ? (parties.get(c.owedToPartyId) ?? null) : null }))
      .filter(({ owners, owedTo }) => textMatches(s.query, ...owners, owedTo))
      // Open work first, then the soonest due.
      .sort((a, b) => Number(a.c.kept) - Number(b.c.kept) || a.c.due.localeCompare(b.c.due) || a.c.row - b.c.row)
      .slice(0, LIMIT.commitment)
      .map(({ c, owners, owedTo }) => ({
        kind: 'commitment' as const,
        id: c.taskId,
        name: c.name,
        due: c.due,
        kept: c.kept,
        overdue: c.overdue,
        owners,
        owedTo,
        opensTask: true,
      }));
  }
  // A client's or vendor's representative: the commitments between their side and ours, as their page shows them.
  const today = await s.today();
  const rows = (
    await s.tx.execute<{
      task_id: string;
      name: string;
      due: string | null;
      status: 'not_started' | 'in_progress' | 'done';
      owners: { name: string; confidence: Confidence | null }[];
    }>(sql`select task_id, name, due::text, status, owners from app.my_party_commitments(${s.projectId})`)
  ).rows;
  return rows
    .map((r) => ({ r, owners: r.owners.map((o) => o.name) }))
    .filter(({ r, owners }) => textMatches(s.query, r.name, ...owners))
    .sort((a, b) => Number(a.r.status === 'done') - Number(b.r.status === 'done') || (a.r.due ?? '9999').localeCompare(b.r.due ?? '9999'))
    .slice(0, LIMIT.commitment)
    .map(({ r, owners }) => ({
      kind: 'commitment' as const,
      id: r.task_id,
      name: r.name,
      due: r.due,
      kept: r.status === 'done',
      overdue: r.status !== 'done' && !!r.due && !!today && r.due < today,
      owners,
      owedTo: null,
      opensTask: false,
    }));
};

/** Meeting briefs, for the manager and co-manager: row-level security shows them to nobody else. */
const briefs: Provider = async (s) => {
  const all = s.browse.has('brief');
  if (!s.words && !all) return [];
  const today = (await s.today()) ?? '';
  const rows = (
    await s.tx.execute<{ id: string; meets_on: string; with_kind: MeetingWith; party_name: string | null; title: string | null }>(
      sql`select b.id, b.meets_on::text, b.with_kind, pa.name as party_name, b.title
          from meeting_brief b left join party pa on pa.id = b.party_id
          where b.project_id = ${s.projectId} order by b.meets_on, b.created_at`,
    )
  ).rows;
  const hits = rows
    .filter((r) => all || textMatches(s.query, r.title, r.party_name))
    .map((r) => ({ kind: 'brief' as const, id: r.id, meetsOn: r.meets_on, with: r.with_kind, partyName: r.party_name, title: r.title, past: r.meets_on < today }));
  // Coming meetings first, the soonest at the top; then past ones, the latest first.
  return [...hits.filter((h) => !h.past), ...hits.filter((h) => h.past).reverse()].slice(0, LIMIT.brief);
};

/**
 * Risks in the risk register: for the manager and co-manager the version they are working on, which
 * may be a draft, and for everyone else who reads plans the approved version only, as Charter and
 * plans shows them (row-level security on plan versions decides the same).
 */
const risks: Provider = async (s) => {
  const all = s.browse.has('risk');
  if (!s.words && !all) return [];
  const version = (
    await s.tx.execute<{ content: unknown; status: string }>(
      sql`select v.content, v.status::text from plan_document d
          join plan_version v on v.id = case when app.manages_project(d.project_id) then d.current_version_id else d.approved_version_id end
          where d.project_id = ${s.projectId} and d.kind = 'risks'`,
    )
  ).rows[0];
  if (!version) return [];
  const register = parsePlanContent('risks', version.content).sections.register;
  if (register?.block !== 'table') return [];
  return register.rows
    .map((row) => ({
      id: row.id,
      risk: (row.cells.risk ?? '').trim(),
      owner: (row.cells.owner ?? '').trim(),
      sign: (row.cells.trigger ?? '').trim(),
      response: (row.cells.response ?? '').trim(),
    }))
    .filter((r) => r.risk !== '' && (all || textMatches(s.query, r.risk, r.owner, r.sign, r.response)))
    .slice(0, LIMIT.risk)
    .map((r) => ({ kind: 'risk' as const, id: r.id, risk: r.risk, owner: r.owner, sign: r.sign, draft: version.status === 'draft' }));
};

/** Contract passages by words they contain. Row-level security limits them to documents the caller may read. */
const passages: Provider = async (s) => {
  if (!s.words) return [];
  const pattern = `%${s.query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await s.tx.execute<{ id: string; document_id: string; title: string; clause_ref: string | null; text: string }>(
    sql`select p.id, p.document_id, d.title, p.clause_ref, p.text from passage p
        join source_document d on d.id = p.document_id
        where d.project_id = ${s.projectId} and (p.text ilike ${pattern} or p.clause_ref ilike ${pattern})
        order by d.created_at, p.ordinal limit ${LIMIT.passage}`,
  );
  return rows.rows.map((r) => ({ kind: 'passage' as const, id: r.id, documentId: r.document_id, documentTitle: r.title, clauseRef: r.clause_ref, text: r.text }));
};

/** In the order the palette shows them. Tasks come before commitments, which leave out the tasks already found. */
const PROVIDERS: readonly Provider[] = [tasks, commitments, briefs, risks, passages];

export const searchRouter = router({
  find: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        query: z.string().trim().max(100),
        /** Kinds to list whatever was typed, because the words typed name them. */
        browse: z.array(z.enum(BROWSABLE)).max(BROWSABLE.length).default([]),
      }),
    )
    .query(({ ctx, input }) =>
      ctx.run(async (tx) => {
        let plan: Promise<CommitmentsData | null> | null = null;
        const s: Search = {
          tx,
          projectId: input.projectId,
          today: () => projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY),
          query: input.query,
          row: rowNumberIn(input.query),
          words: input.query.length >= 2,
          browse: new Set(input.browse),
          // Null for anyone who does not see the plan (row-level security decides): they find no task.
          plan: () => (plan ??= loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY)),
          seen: new Set(),
        };
        // One connection answers one query at a time, so the providers run in turn.
        const hits: SearchHit[] = [];
        for (const provider of PROVIDERS) hits.push(...(await provider(s)));
        return { hits };
      }),
    ),
});
