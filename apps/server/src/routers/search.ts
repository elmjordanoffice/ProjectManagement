/**
 * The command palette's search (UX-17) and project memory (docs/spaces-and-registers.md section 11):
 * tasks and milestones by name or row number, commitments by who owes them or whom they are owed to,
 * meeting briefs, the risk register, contract passages, and through app.search_memory the other
 * register entries, decisions, stakeholders, change requests, the reading's issues, task comments and
 * documents sent. Everything is read under the caller's row-level security, so nobody finds anything
 * they could not open: a team member finds no brief and only the entries they own or are named in, a
 * client finds only the commitments on their own page, and an observer finds no task.
 *
 * The project conversation's messages (docs/conversation.md section 7.1) stand beside the results, not
 * among them: found by their words or a file's name by the people who read their channel, ten at most, each
 * opening at its message. No filter, order or group here is by the person who wrote one.
 *
 * Each kind of result has its own provider, run in the order the palette shows its groups, and each
 * is one group in the app's palette (apps/app/src/shell/paletteGroups.ts).
 */
import { sql, type Tx } from '@almodeer/db';
import {
  changeLabel,
  entryLabel,
  entryWords,
  matchRank,
  phrasesOf,
  rowNumberIn,
  snippetAround,
  snippetOf,
  textMatches,
  type DayOff,
  type MeetingWith,
  type RegisterKind,
  type WrittenWords,
} from '@almodeer/domain';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { loadCommitments, projectToday, type CommitmentsData } from '../commitments/load';
import { partyCommitments, withDaysOff, workingDays } from '../commitments/party';
import { termFields, type TermFields } from '../knowledge/terms';

export const SEARCH_KINDS = ['task', 'commitment', 'brief', 'risk', 'entry', 'decision', 'stakeholder', 'request', 'issue', 'comment', 'document', 'passage'] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

/** Kinds the palette may ask for in full, when what was typed names the kind ("risks", "briefs"). */
const BROWSABLE = ['brief', 'risk'] as const;

/**
 * At most this many results of each kind, so one kind never pushes the others out of view. Memory's
 * kinds come ten at a time: the palette shows five to a group and the rest under "Show more".
 */
const LIMIT: Record<SearchKind, number> = { task: 8, commitment: 5, brief: 5, risk: 10, entry: 10, decision: 10, stakeholder: 10, request: 10, issue: 10, comment: 10, document: 10, passage: 10 };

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
      /** The contract's second date while neither is settled. */
      otherDue: string | null;
      /** The contract's own day, where that is a day off and `due` the working day before it, for whoever can read its clause. */
      off?: DayOff;
      /** On a representative's page: the date is the one first agreed, not the contract's (`partyDate`). */
      agreed: boolean;
      kept: boolean;
      /** The day it was done; null while it is open and when no day is recorded. */
      doneOn: string | null;
      overdue: boolean;
      owners: string[];
      /** The party outside the team it is owed to, if any. */
      owedTo: string | null;
      /** The caller sees the plan: the commitment opens as a task. Otherwise it is on their Commitments page. */
      opensTask: boolean;
    }
  | { kind: 'brief'; id: string; meetsOn: string; with: MeetingWith; partyName: string | null; title: string | null; past: boolean }
  | { kind: 'risk'; id: string; label: string | null; risk: string; owner: string; sign: string; draft: boolean }
  | { kind: 'entry'; id: string; entryKind: RegisterKind; label: string | null; title: string; snippet: string; /** The field the snippet is from, when it is not the description or the note. */ field: string | null; draft: boolean }
  | { kind: 'decision'; id: string; question: string; decisionKind: string; snippet: string; decided: boolean }
  | { kind: 'stakeholder'; id: string; name: string; party: string; role: string | null; draft: boolean }
  | { kind: 'request'; id: string; label: string; snippet: string }
  | { kind: 'issue'; id: string; title: string; snippet: string }
  | { kind: 'comment'; id: string; taskId: string; task: string; snippet: string; on: string }
  | { kind: 'document'; id: string; title: string; snippet: string; sent: boolean; report: boolean; pack: boolean }
  | { kind: 'passage'; id: string; documentId: string; documentTitle: string; clauseRef: string | null; text: string };

/** A message of the project conversation, found by its words or by the name of a file it carries. */
export interface MessageHit {
  id: string;
  channelId: string;
  /** Who said it, to be shown and never searched by. */
  by: string;
  on: string;
  snippet: string;
  /** The file it was found by, when its words do not hold what was typed. */
  file: string | null;
}

/** One result of project memory (app.search_memory), found as the caller: a record, or a message of the conversation. */
type MessageRow = Omit<MemoryRow, 'kind'> & { kind: 'message' };
type MemoryRow = {
  kind: 'passage' | 'comment' | 'finding' | 'decision' | 'change_request' | 'outgoing' | 'entry' | 'stakeholder';
  id: string;
  ref_id: string | null;
  title: string;
  body: string | null;
  label: string | null;
  state: string | null;
  sub: string | null;
};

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
  /** Project memory for what was typed, read once and shared by the providers that need it. */
  memory: () => Promise<(MemoryRow | MessageRow)[]>;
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
        otherDue: c.otherDue,
        ...(c.off ? { off: c.off } : {}),
        agreed: false,
        kept: c.kept,
        doneOn: c.doneOn,
        ...(c.delivered ? { delivered: { ...c.delivered, answerBy: null } } : {}),
        overdue: c.overdue,
        owners,
        owedTo,
        opensTask: true,
      }));
  }
  // A client's or vendor's representative: the commitments between their side and ours, as their page shows them, with nobody of ours named.
  const today = await s.today();
  if (!today) return [];
  const { rows } = await partyCommitments(s.tx, s.projectId, today);
  return rows
    .map((r) => ({ r, owners: r.relation === 'owes' ? r.owners.map((o) => o.name) : [] }))
    .filter(({ r, owners }) => textMatches(s.query, r.name, ...owners))
    .sort((a, b) => Number(a.r.kept) - Number(b.r.kept) || (a.r.due ?? '9999').localeCompare(b.r.due ?? '9999'))
    .slice(0, LIMIT.commitment)
    .map(({ r, owners }) => ({
      kind: 'commitment' as const,
      id: r.taskId,
      name: r.name,
      due: r.due,
      otherDue: r.otherDue,
      agreed: r.agreed,
      kept: r.kept,
      doneOn: r.doneOn,
      ...(r.delivered ? { delivered: r.delivered } : {}),
      overdue: r.relation === 'owes' && r.overdue,
      owners,
      owedTo: null,
      opensTask: false,
    }));
};

/** A commitment that a representative found: it stands on their own page, and not on the plan. */
const onTheirPage = (h: SearchHit): h is Extract<SearchHit, { kind: 'commitment' }> => h.kind === 'commitment' && !h.opensTask;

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
 * Risks in the live risk register (docs/spaces-and-registers.md section 13): the confirmed risks the
 * reader may read, and for the managers the drafts waiting for them, marked as drafts. Row-level
 * security decides who reads which: a team member the risks they own or are named in, the sponsor
 * every confirmed one, and nobody else any.
 */
const risks: Provider = async (s) => {
  const all = s.browse.has('risk');
  if (!s.words && !all) return [];
  const ids = all ? null : (await s.memory()).filter((r) => r.kind === 'entry' && r.sub === 'risk').map((r) => r.id);
  if (ids !== null && ids.length === 0) return [];
  const rows = (
    await s.tx.execute<{ id: string; number: number | null; title: string; owner: string | null; early_sign: string | null; state: string }>(
      sql`select e.id, e.number, e.title, pe.name as owner, e.fields->>'earlySign' as early_sign, e.state
          from register_entry e left join person pe on pe.id = e.owner_person_id
          where e.project_id = ${s.projectId} and e.kind = 'risk' and e.state <> 'set_aside'
            ${ids === null ? sql`` : sql`and e.id = any(${sql.param(ids)}::uuid[])`}
          order by e.state = 'draft', e.number nulls last, e.created_at`,
    )
  ).rows;
  const order = ids === null ? null : new Map(ids.map((id, i) => [id, i]));
  return rows
    .sort((a, b) => (order ? order.get(a.id)! - order.get(b.id)! : 0))
    .slice(0, LIMIT.risk)
    .map((r) => ({
      kind: 'risk' as const,
      id: r.id,
      label: entryLabel('risk', r.number),
      risk: r.title,
      owner: r.owner ?? '',
      sign: r.early_sign ?? '',
      draft: r.state === 'draft',
    }));
};

/** What memory found of one kind, in its order. */
const memoryOf = async (s: Search, kind: MemoryRow['kind']) => (s.words ? (await s.memory()).filter((r): r is MemoryRow => r.kind === kind) : []);

/** At most this many messages, like each of memory's kinds. */
const MESSAGES = 10;

const messageHit = (r: Omit<MessageRow, 'kind'>, query: string): MessageHit => ({
  id: r.id,
  channelId: r.ref_id ?? '',
  by: r.label ?? '',
  on: r.sub ?? '',
  snippet: snippetAround(r.body ?? '', query),
  file: r.title || null,
});

/** The words of the records found, by id: what a result shows of an entry or a document, since what is searched holds their keys, dates and ids too. */
type Written = ReadonlyMap<string, WrittenWords[]>;

/** Reads, as the caller, the words of the entries and documents among what was found. */
async function writtenIn(tx: Tx, rows: readonly { kind: string; id: string; project_id: string | null }[]): Promise<Written> {
  const written = new Map<string, WrittenWords[]>();
  const ids = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.id);
  const entries = ids('entry');
  if (entries.length > 0) {
    const read = await tx.execute<{ id: string; kind: RegisterKind; description: string | null; note: string | null; fields: Record<string, unknown> }>(
      sql`select id, kind, description, note, fields from register_entry where id = any(${sql.param(entries)}::uuid[])`,
    );
    for (const e of read.rows) written.set(e.id, entryWords(e));
  }
  const documents = ids('outgoing');
  if (documents.length > 0) {
    const projects = [...new Set(rows.flatMap((r) => (r.kind === 'outgoing' && r.project_id ? [r.project_id] : [])))];
    // The managers read every document; anyone else what was shared with them, as they read it.
    const read = await tx.execute<{ id: string; content: unknown }>(
      sql`select id, content from outgoing where id = any(${sql.param(documents)}::uuid[])
          union all
          select s.id, s.content from unnest(${sql.param(projects)}::uuid[]) p, app.shared_outgoing(p) s
          where not app.manages_project(p) and s.id = any(${sql.param(documents)}::uuid[])`,
    );
    for (const d of read.rows) written.set(d.id, phrasesOf(d.content).map((text) => ({ field: null, text })));
  }
  return written;
}

/**
 * How each kind of project memory becomes a result. The project's search and the search across all
 * a person's projects share them, so a result reads the same in both.
 */
const FROM_MEMORY: { [K in MemoryRow['kind']]: (r: MemoryRow, query: string, written: Written) => SearchHit } = {
  entry: (r, query, written) => {
    const kind = r.sub as RegisterKind;
    const words = written.get(r.id) ?? [];
    // Found by its title alone, it shows how its description or its note begins.
    const shown = snippetOf(words, query) ?? words.find((w) => w.field === null);
    return {
      kind: 'entry',
      id: r.id,
      entryKind: kind,
      label: entryLabel(kind, r.label === null ? null : Number(r.label)),
      title: r.title,
      snippet: shown ? snippetAround(shown.text, query) : '',
      field: shown?.field ?? null,
      draft: r.state === 'draft',
    };
  },
  // A slip's question is stored as its task's name and worded by the reader's language (decisionQuestion), so its kind goes with it.
  decision: (r, query) => ({ kind: 'decision', id: r.id, question: r.title, decisionKind: r.sub ?? 'general', snippet: snippetAround(r.body ?? '', query), decided: r.state === 'decided' }),
  stakeholder: (r) => ({ kind: 'stakeholder', id: r.id, name: r.title, party: r.label ?? '', role: r.body, draft: r.state === 'draft' }),
  change_request: (r, query) => ({ kind: 'request', id: r.id, label: changeLabel(Number(r.label)), snippet: snippetAround(r.body ?? '', query) }),
  finding: (r, query) => ({ kind: 'issue', id: r.id, title: r.title, snippet: snippetAround(r.body ?? '', query) }),
  comment: (r, query) => ({ kind: 'comment', id: r.id, taskId: r.ref_id ?? '', task: r.title, snippet: snippetAround(r.body ?? '', query), on: r.sub ?? '' }),
  outgoing: (r, query, written) => ({
    kind: 'document',
    id: r.id,
    title: r.title,
    snippet: snippetOf(written.get(r.id) ?? [], query)?.text ?? '',
    sent: r.state === 'sent',
    report: r.sub === 'report',
    pack: r.sub === 'closure_pack',
  }),
  passage: (r) => ({ kind: 'passage', id: r.id, documentId: r.ref_id ?? '', documentTitle: r.title, clauseRef: r.label, text: r.body ?? '' }),
};

/**
 * A report joins project memory once it is marked sent (docs/reports-and-sponsor.md section 12.10): a draft is still the managers'
 * work in Report → Reports. A closure pack likewise once sent (docs/closure-and-portfolio.md section 4.7): until then it is the
 * managers' work under Closing.
 */
const sentOrNotReport = (r: MemoryRow) => r.kind !== 'outgoing' || (r.sub !== 'report' && r.sub !== 'closure_pack') || r.state === 'sent';

/** What memory found of one kind, as results, in its order, at most `most`. */
const memoryHits = async (s: Search, kind: MemoryRow['kind'], most: number, keep: (r: MemoryRow) => boolean = () => true) => {
  const found = (await memoryOf(s, kind)).filter(keep).slice(0, most);
  const written = await writtenIn(s.tx, found.map((r) => ({ ...r, project_id: s.projectId })));
  return found.map((r) => FROM_MEMORY[kind](r, s.query, written));
};

/** The other register entries: assumptions, issues, dependencies, lessons and benefits. */
const entries: Provider = async (s) => memoryHits(s, 'entry', LIMIT.entry, (r) => r.sub !== 'risk');

const decisions: Provider = async (s) => memoryHits(s, 'decision', LIMIT.decision);

/** Stakeholders: the managers' rows, and for the sponsor the shared rows; nobody else finds any. */
const stakeholders: Provider = async (s) => memoryHits(s, 'stakeholder', LIMIT.stakeholder);

const requests: Provider = async (s) => memoryHits(s, 'change_request', LIMIT.request);

/** Issues from the contract reading, for the managers. */
const issues: Provider = async (s) => memoryHits(s, 'finding', LIMIT.issue);

const comments: Provider = async (s) => memoryHits(s, 'comment', LIMIT.comment);

/** Documents that leave the project: every one for the managers, those sent and shared with them for anyone else. */
const documents: Provider = async (s) => memoryHits(s, 'outgoing', LIMIT.document, sentOrNotReport);

/**
 * Contract passages by words they contain, and by the words project memory finds once folded and
 * stemmed (an Arabic word typed without its hamza finds it). Row-level security limits them to
 * documents the caller may read.
 */
const passages: Provider = async (s) => {
  if (!s.words) return [];
  const pattern = `%${s.query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const found = (
    await s.tx.execute<{ id: string; document_id: string; title: string; clause_ref: string | null; text: string }>(
      sql`select p.id, p.document_id, d.title, p.clause_ref, p.text from passage p
          join source_document d on d.id = p.document_id
          where d.project_id = ${s.projectId} and (p.text ilike ${pattern} or p.clause_ref ilike ${pattern})
          order by d.created_at, p.ordinal limit ${LIMIT.passage}`,
    )
  ).rows.map((r) => ({ kind: 'passage' as const, id: r.id, documentId: r.document_id, documentTitle: r.title, clauseRef: r.clause_ref, text: r.text }));
  const seen = new Set(found.map((p) => p.id));
  for (const r of await memoryOf(s, 'passage')) {
    if (found.length >= LIMIT.passage) break;
    if (seen.has(r.id)) continue;
    found.push({ kind: 'passage' as const, id: r.id, documentId: r.ref_id ?? '', documentTitle: r.title, clauseRef: r.label, text: r.body ?? '' });
  }
  return found;
};

/** The most results the search across all a person's projects returns; the palette shows five to a group with "Show more". */
export const EVERYWHERE_LIMIT = 50;

/** A result of the search across all a person's projects: project memory, or for the organisation's leaders a name or title. */
export type EverywhereResult =
  | SearchHit
  | { kind: 'project'; id: string; name: string; code: string }
  | { kind: 'title'; id: string; title: string; documentKind: string }
  /** The organisation's copy of another project's lesson, with no owner and no person named. */
  | { kind: 'orgLesson'; id: string; title: string; snippet: string; recordedOn: string | null }
  | { kind: 'library'; id: string; title: string; libraryKind: string; /** A term's own names, in both languages. */ fields: TermFields | null; snippet: string }
  /** A file in the archive, found by its title, description, kind or tags (its text is passages); its current version only. */
  | { kind: 'archiveFile'; id: string; title: string; fileKind: string; lifecycle: string | null; snippet: string };

export interface EverywhereHit {
  /** Null for the Library, which belongs to no project. */
  project: { id: string; name: string; code: string; archived: boolean } | null;
  hit: EverywhereResult;
}

export type EverywhereRow = Omit<MemoryRow, 'kind'> & {
  kind: MemoryRow['kind'] | 'message' | 'project' | 'document_title' | 'org_lesson' | 'library' | 'archive_file';
  project_id: string | null;
  project_name: string | null;
  project_code: string | null;
  archived: boolean;
  rank: number;
};

/** A result of the search across all a person's projects that is not project memory. */
function otherHit(r: EverywhereRow, query: string, terms: ReadonlyMap<string, TermFields>): EverywhereResult {
  switch (r.kind) {
    case 'project':
      return { kind: 'project', id: r.id, name: r.title, code: r.label ?? '' };
    case 'org_lesson':
      return { kind: 'orgLesson', id: r.id, title: r.title, snippet: snippetAround(r.body ?? '', query), recordedOn: r.sub };
    case 'library':
      return { kind: 'library', id: r.id, title: r.title, libraryKind: r.sub ?? 'guide', fields: terms.get(r.id) ?? null, snippet: snippetAround(r.body ?? '', query) };
    case 'archive_file':
      return { kind: 'archiveFile', id: r.id, title: r.title, fileKind: r.sub ?? 'other', lifecycle: r.state, snippet: snippetAround(r.body ?? '', query) };
    default:
      return { kind: 'title', id: r.id, title: r.title, documentKind: r.sub ?? 'other' };
  }
}

/** A message of the conversation, with the project it is in. */
export interface EverywhereMessage {
  project: NonNullable<EverywhereHit['project']>;
  message: MessageHit;
}

const OTHER_KINDS: readonly string[] = ['project', 'document_title', 'org_lesson', 'library', 'archive_file'];

const projectOf = (r: EverywhereRow): EverywhereHit['project'] =>
  r.project_id ? { id: r.project_id, name: r.project_name ?? '', code: r.project_code ?? '', archived: r.archived } : null;

/**
 * Rows of app.search_everywhere as results, in the order given, at most 50: a report not yet sent and the
 * conversation's messages left out, each labelled with its project. `query` gives the words that found each row, for its snippet.
 */
export async function everywhereHits(tx: Tx, rows: readonly EverywhereRow[], query: (r: EverywhereRow) => string): Promise<EverywhereHit[]> {
  const memory = (r: EverywhereRow): r is EverywhereRow & MemoryRow => !OTHER_KINDS.includes(r.kind);
  const found = rows.filter((r) => r.kind !== 'message' && (!memory(r) || sentOrNotReport(r))).slice(0, EVERYWHERE_LIMIT);
  const written = await writtenIn(tx, found);
  const terms = await termFields(tx, found.filter((r) => r.kind === 'library' && r.sub === 'term').map((r) => r.id));
  return found.map((r) => ({
    project: projectOf(r),
    hit: memory(r) ? FROM_MEMORY[r.kind](r, query(r), written) : otherHit(r, query(r), terms),
  }));
}

/** In the order the palette shows them. Tasks come before commitments, which leave out the tasks already found. */
const PROVIDERS: readonly Provider[] = [tasks, commitments, briefs, risks, entries, decisions, stakeholders, requests, issues, comments, documents, passages];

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
    .query(async ({ ctx, input }) => {
      const found = await ctx.run(async (tx) => {
        let plan: Promise<CommitmentsData | null> | null = null;
        let memory: Promise<(MemoryRow | MessageRow)[]> | null = null;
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
          // Runs as the caller (SECURITY INVOKER): row-level security filters every row it returns.
          memory: () =>
            (memory ??= tx
              .execute<MemoryRow | MessageRow>(sql`select kind, id, ref_id, title, body, label, state, sub from app.search_memory(${input.projectId}, ${input.query})`)
              .then((r) => r.rows)),
        };
        // One connection answers one query at a time, so the providers run in turn.
        const hits: SearchHit[] = [];
        for (const provider of PROVIDERS) hits.push(...(await provider(s)));
        const messages = s.words ? (await s.memory()).filter((r): r is MessageRow => r.kind === 'message') : [];
        return { hits, messages: messages.slice(0, MESSAGES).map((r) => messageHit(r, s.query)), calendar: hits.some(onTheirPage) ? await workingDays(tx, input.projectId) : null };
      });
      const { hits, messages, calendar } = found;
      if (!calendar) return { hits, messages };
      // On a representative's page the contract's own day is read once these rows are, with their own rights (`withDaysOff`).
      const rows = await withDaysOff(ctx, input.projectId, { rows: hits.filter(onTheirPage).map((h) => ({ ...h, taskId: h.id })), calendar });
      const off = new Map(rows.flatMap((r) => (r.off ? [[r.id, r.off] as const] : [])));
      return { hits: hits.map((h) => (onTheirPage(h) && off.has(h.id) ? { ...h, off: off.get(h.id)! } : h)), messages };
    }),

  /**
   * "All my projects" (docs/knowledge-and-archive.md section 11; decision E79): project memory across
   * every project the person has a role on, archived ones included and after the active ones, each
   * result labelled with its project, and the organisation's lessons and the Library; the
   * organisation's leaders without a role on a project find its name and its documents' titles only. Run as the caller (app.search_everywhere), so each record's
   * own rules decide what is found. At most 50 results, and ten messages beside them; the palette shows five to a group.
   */
  everywhere: orgProcedure.input(z.object({ query: z.string().trim().max(100) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (input.query.length < 2) return { hits: [] as EverywhereHit[], messages: [] as EverywhereMessage[] };
      const rows = (
        await tx.execute<EverywhereRow>(
          sql`select project_id, project_name, project_code, archived, kind, id, ref_id, title, left(body, 4000) as body, label, state, sub, rank
              from app.search_everywhere(${input.query})`,
        )
      ).rows;
      rows.sort((a, b) => Number(a.archived) - Number(b.archived) || b.rank - a.rank || (a.project_name ?? '').localeCompare(b.project_name ?? '') || a.id.localeCompare(b.id));
      const messages = rows
        .filter((r) => r.kind === 'message')
        .slice(0, MESSAGES)
        .map((r): EverywhereMessage => ({ project: projectOf(r)!, message: messageHit(r, input.query) }));
      return { hits: await everywhereHits(tx, rows, () => input.query), messages };
    }),
  ),
});
