/**
 * The questions the contract leaves open, each with every record that rests on it, for the managers
 * (docs/ui/house-style.md section 8; packages/domain/src/openQuestions.ts holds the rule). Read through
 * the routes the pages read them through, called as the person, and under row-level security for the few
 * columns no route gives, so nothing here can hold what those pages would refuse them.
 */
import { sql } from '@almodeer/db';
import { contractDatesOf, issueOptions, joinQuestions, type DecisionOption, type JoinQuote, type OpenQuestion, type QuestionFor, type QuestionQuote, type RegisterEntryView } from '@almodeer/domain';
import type { CitationView } from '../reading/shared';
import { asPerson, type callerFor, type DigestContext } from '../today/digest';

type Caller = Awaited<ReturnType<typeof callerFor>>;

const RESTING = ['dependency', 'risk', 'issue'] as const;
type Resting = (typeof RESTING)[number];
const restsOnIt = (kind: string): kind is Resting => (RESTING as readonly string[]).includes(kind);

const joinQuote = (c: CitationView): JoinQuote => ({ passageId: c.passageId, clause: c.clauseRef, text: c.passageText, start: c.start, end: c.end });

/** The quotes of a question and of its issues, each once, in reading order. */
function quotesOf(lists: readonly (readonly CitationView[])[]): QuestionQuote[] {
  const seen = new Set<string>();
  const out: QuestionQuote[] = [];
  for (const c of lists.flat()) {
    const key = `${c.passageId}:${c.start}:${c.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ passageId: c.passageId, documentId: c.documentId, documentTitle: c.documentTitle, language: c.language, clause: c.clauseRef, quote: c.quote });
  }
  return out;
}

/** The work whose two contract dates are the two dates the question has to settle; null when it is neither or more than one piece of work. */
function datedTwice(options: readonly DecisionOption[] | null, twice: readonly NonNullable<OpenQuestion['dated']>[]): OpenQuestion['dated'] {
  const words = options?.find((o) => o.id === 'first_date')?.words;
  if (!words?.date || !words.otherDate) return null;
  const asked = [words.date, words.otherDate].sort().join();
  const same = twice.filter((t) => t.dates.map((d) => d.on).sort().join() === asked);
  return same.length === 1 ? same[0]! : null;
}

/** The client's party and the person of it to ask, of those still on the project: the one who signs in as its representative, else the first of its people. */
export function clientOf(ctx: DigestContext, projectId: string): Promise<QuestionFor | null> {
  return asPerson(ctx, async (tx) => {
    const party = (await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${projectId} and kind = 'client' order by created_at, id limit 1`)).rows[0];
    if (!party) return null;
    const person = (
      await tx.execute<{ name: string; account: boolean }>(
        sql`select pe.name, a.account from person pe cross join lateral (select app.has_account(pe.id) as account) a
            left join project_member m on m.project_id = pe.project_id and m.user_id = pe.user_id and m.role = 'client_rep'
            where pe.party_id = ${party.id} and (pe.user_id is null or a.account) order by (m.user_id is not null) desc, a.account desc, pe.created_at, pe.id limit 1`,
      )
    ).rows[0];
    return { partyId: party.id, partyName: party.name, side: 'client', person: person ? { name: person.name, hasAccount: person.account } : null };
  });
}

/** The open entries of the RAID log, as the managers read them. */
export type RaidEntries = readonly RegisterEntryView[];

export async function openQuestions(ctx: DigestContext, call: Caller, projectId: string, entries: RaidEntries): Promise<OpenQuestion[]> {
  const [asked, found] = await Promise.all([call.reading.questions({ projectId }), call.reading.findings({ projectId })]);
  const questions = asked.filter((q) => q.status === 'open');
  const findings = found.filter((f) => f.status === 'open');
  if (questions.length === 0 && findings.length === 0) return [];
  const open = entries.filter((e) => e.open && restsOnIt(e.kind));
  const [{ links }, { rehearsal }] = await Promise.all([call.registerPages.links({ projectId }), call.rehearsal.get({ projectId })]);

  // Which tasks and entries each entry is linked to, whichever end of the link it stands at.
  const tasksOf = new Map<string, string[]>();
  const entriesOf = new Map<string, string[]>();
  const add = (map: Map<string, string[]>, id: string, to: string) => map.set(id, [...(map.get(id) ?? []), to]);
  for (const l of links) {
    for (const [a, b] of [[l.from, l.to], [l.to, l.from]] as const) {
      if (a.type !== 'register_entry' || !a.id || !b.id) continue;
      if (b.type === 'plan_task') add(tasksOf, a.id, b.id);
      if (b.type === 'register_entry') add(entriesOf, a.id, b.id);
    }
  }
  const taskIds = [...new Set(open.flatMap((e) => tasksOf.get(e.id) ?? []))];
  const [dated, datedBoth, raised, parties] = await asPerson(ctx, (tx) =>
    Promise.all([
      tx.execute<{ id: string; deadline_source: string | null; alt_deadline_source: string | null }>(
        sql`select id, deadline_source, alt_deadline_source from plan_task where project_id = ${projectId} and id = any(${sql.param(taskIds)}::uuid[])`,
      ),
      tx.execute<{ id: string; version: number; deadline: string; deadline_source: string | null; alt_deadline: string; alt_deadline_source: string | null }>(
        sql`select id, version, deadline::text, deadline_source, alt_deadline::text, alt_deadline_source from plan_task where project_id = ${projectId} and alt_deadline is not null order by position, id`,
      ),
      tx.execute<{ id: string; finding_id: string }>(sql`select id, finding_id from decision where project_id = ${projectId} and status = 'open' and finding_id is not null order by created_at desc`),
      tx.execute<{ name: string; kind: string }>(sql`select name, kind::text as kind from party where project_id = ${projectId} order by created_at, id`),
    ]),
  );
  // Where each linked task's date comes from ("Annex B, B.5"), which ties a dependency to the clause a question stands on.
  const sources = new Map(dated.rows.map((t) => [t.id, [t.deadline_source, t.alt_deadline_source].filter((s): s is string => !!s)]));
  // The work the contract dates twice, which an answer can settle.
  const twice = datedBoth.rows.map((t) => ({
    taskId: t.id,
    version: t.version,
    dates: contractDatesOf({ summary: false, deadline: t.deadline, deadlineSource: t.deadline_source, altDeadline: t.alt_deadline, altDeadlineSource: t.alt_deadline_source }).map((d) => ({ on: d.date, source: d.source })),
  }));
  const decisions = new Map(raised.rows.map((d) => [d.finding_id, d.id]));
  const names = parties.rows.map((p) => p.name);
  const client = parties.rows.find((p) => p.kind === 'client')?.name ?? null;

  const joined = joinQuestions({
    questions: questions.map((q) => ({ id: q.id, text: q.text, quotes: q.citations.map(joinQuote) })),
    findings: findings.map((f) => ({ id: f.id, title: f.title, quotes: f.citations.map(joinQuote) })),
    entries: open.map((e) => ({
      id: e.id,
      kind: e.kind as Resting,
      title: e.title,
      tasks: (tasksOf.get(e.id) ?? []).map((id) => ({ id, datedBy: sources.get(id) ?? [] })),
      entryIds: entriesOf.get(e.id) ?? [],
      recordIds: e.refs.filter((r) => r.kind === 'finding' || r.kind === 'answer').map((r) => r.id),
    })),
    signs: (rehearsal?.signs ?? []).map((s) => ({ id: s.ref, entryIds: s.facts.entryIds ?? [], sources: [s.facts.source, s.facts.altSource].filter((x): x is string => !!x) })),
    names,
  });

  const entryById = new Map(open.map((e) => [e.id, e]));
  const list = joined.map((j): OpenQuestion => {
    const q = questions.find((x) => x.id === j.questionId) ?? null;
    const own = findings.filter((f) => j.findingIds.includes(f.id));
    const resting = j.entryIds.map((id) => entryById.get(id)!);
    const contradiction = own.find((f) => f.kind === 'contradiction' || f.kind === 'ambiguity');
    const quotes = quotesOf([q?.citations ?? [], ...own.map((f) => f.citations)]);
    const options = contradiction && client ? issueOptions(contradiction.citations.map((c) => ({ passageId: c.passageId, clause: c.clauseRef, text: c.quote })), client) : null;
    return {
      key: j.key,
      question: q ? { id: q.id, version: q.version, text: q.text, why: q.why, said: q.answer ? { words: q.answer, by: q.answeredBy, on: q.answeredOn } : null } : null,
      findings: own.map((f) => ({ id: f.id, version: f.version, title: f.title, explanation: f.explanation })),
      entries: resting.map((e) => ({ id: e.id, kind: e.kind as Resting, label: e.label, title: e.title, version: e.version, dueOn: e.dueOn, owner: e.owner?.name ?? null, hasOwner: e.owner?.onProject === true })),
      ways: (rehearsal?.ways ?? []).filter((w) => w.answer === null && w.signs.some((ref) => j.signIds.includes(ref))).map((w) => ({ id: w.id, title: w.title })),
      taskIds: j.taskIds,
      neededBy: resting.filter((e) => e.kind === 'dependency' && e.dueOn).map((e) => e.dueOn!).sort()[0] ?? null,
      quotes,
      options,
      dated: datedTwice(options, twice),
      decisionId: own.map((f) => decisions.get(f.id)).find((d) => d !== undefined) ?? null,
    };
  });
  // What a date hangs on is asked first; the rest keep the order the contract raises them in.
  return list.sort((a, b) => (a.neededBy ?? '9').localeCompare(b.neededBy ?? '9'));
}
