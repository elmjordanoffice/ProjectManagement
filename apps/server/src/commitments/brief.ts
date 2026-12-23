/**
 * The meeting brief, composed from current data whenever it is read (docs/commitments.md section 7).
 * What is stored is only the meeting and Deputy's choice of the difficult topic, with a fingerprint
 * of the items it chose from, so a later change shows that the choice may be out of date.
 */
import { createHash } from 'node:crypto';
import { sql, type Tx } from '@almodeer/db';
import { FIXTURE_MODEL, renderTopicInput, type TopicChoice, type TopicInput, type TopicItem } from '@almodeer/ai';
import {
  BRIEF_SECTIONS,
  composeBrief,
  parseItem,
  refOfItem,
  ruleTopic,
  type BriefContent,
  type BriefFinding,
  type BriefItem,
  type BriefItemKey,
  type BriefObligation,
  type BriefSection,
  type Commitment,
  type Delivered,
  type MeetingWith,
  type HeldUpBy,
  type RiskReason,
  type TopicRule,
} from '@almodeer/domain';
import { latestReading } from '../plans/brief';
import { loadCommitments, type CommitmentsData } from './load';

/**
 * Deputy's choice as stored: with the item it chose, found by what it is, because the reference is
 * a position that can name another item once the brief changes.
 */
export type StoredTopic = TopicChoice & { item?: BriefItemKey };

export type BriefRow = {
  id: string;
  project_id: string;
  meets_on: string;
  with_kind: MeetingWith;
  party_id: string | null;
  party_name: string | null;
  title: string | null;
  topic_status: 'queued' | 'running' | 'succeeded' | 'failed' | null;
  topic: StoredTopic | null;
  topic_fingerprint: string | null;
  topic_language: 'en' | 'ar' | null;
  topic_error: string | null;
  topic_model: string | null;
  version: number;
};

export async function readBrief(tx: Tx, briefId: string): Promise<BriefRow | undefined> {
  const rows = await tx.execute<BriefRow>(
    sql`select b.id, b.project_id, b.meets_on::text, b.with_kind, b.party_id, pa.name as party_name, b.title, b.topic_status, b.topic, b.topic_model,
               b.topic_fingerprint, b.topic_language, b.topic_error, b.version
        from meeting_brief b left join party pa on pa.id = b.party_id where b.id = ${briefId}`,
  );
  return rows.rows[0];
}

export interface ComposedBrief {
  row: BriefRow;
  data: CommitmentsData;
  content: BriefContent;
  /**
   * Who the meeting is with, by name: the party, or the project's sponsors. Empty for the team, or
   * when the project names no sponsor; the app then words it in the reader's language.
   */
  whoNames: string[];
  /** The same in words for Deputy, which reads English. */
  who: string;
  obligations: Map<string, BriefObligation>;
  findings: Map<string, BriefFinding>;
  topicInput: TopicInput;
  /** A hash of the items as Deputy reads them: equal while nothing in the brief changed. */
  fingerprint: string;
}

/** Composes the brief as the caller sees the project, or null when they do not see its plan. */
export async function composeMeetingBrief(tx: Tx, row: BriefRow, userId: string, pinnedToday: string | undefined): Promise<ComposedBrief | null> {
  const data = await loadCommitments(tx, row.project_id, userId, pinnedToday);
  if (!data) return null;
  const { snapshot } = data;
  const run = await latestReading(tx, row.project_id);

  const sponsorIds = (
    await tx.execute<{ id: string }>(
      sql`select pe.id from person pe join party pa on pa.id = pe.party_id
          left join project_member m on m.person_id = pe.id and m.project_id = pe.project_id
          where pe.project_id = ${row.project_id} and (m.role = 'sponsor' or pa.kind = 'sponsor')`,
    )
  ).rows.map((r) => r.id);

  const obligationRows =
    row.with_kind === 'client'
      ? (
          await tx.execute<{ id: string; fields: unknown; clause: string | null }>(
            sql`select ci.id, ci.fields,
                       (select p.clause_ref from citation c join passage p on p.id = c.passage_id
                        where c.subject_type = 'contract_item' and c.subject_id = ci.id order by p.ordinal, c.start_offset limit 1) as clause
                from contract_item ci
                where ci.project_id = ${row.project_id} and ci.kind = 'obligation' and ci.review_status in ('confirmed', 'corrected')
                  and (ci.run_id = ${run} or ci.origin = 'manual')
                order by ci.origin = 'manual', ci.ordinal, ci.id`,
          )
        ).rows
      : [];
  const obligations = new Map<string, BriefObligation>();
  for (const r of obligationRows) {
    const item = parseItem('obligation', r.fields);
    if (item.kind !== 'obligation') continue;
    obligations.set(r.id, { id: r.id, owedBy: item.fields.owedBy, kind: item.fields.kind, description: item.fields.description, dueRule: item.fields.dueRule, clause: r.clause });
  }

  const findingRows = run
    ? (
        await tx.execute<BriefFinding & Record<string, unknown>>(
          sql`select id, kind, severity, title from finding where run_id = ${run} and status = 'open' order by ordinal, id`,
        )
      ).rows
    : [];
  const findings = new Map(findingRows.map((f) => [f.id, f]));

  const content = composeBrief({
    with: row.with_kind,
    partyId: row.party_id,
    today: snapshot.today,
    managerPersonId: snapshot.managerPersonId,
    sponsorPersonIds: sponsorIds,
    parties: snapshot.parties.map((p) => ({ id: p.id, kind: p.kind })),
    people: snapshot.people.map((p) => ({ id: p.id, partyId: p.partyId, partyKind: p.partyKind })),
    commitments: data.commitments,
    obligations: [...obligations.values()],
    findings: findingRows,
  });

  const nameOf = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const whoNames =
    row.with_kind === 'sponsor'
      ? sponsorIds.map((id) => nameOf.get(id)).filter((n): n is string => !!n)
      : row.with_kind === 'team' || !row.party_name
        ? []
        : [row.party_name];
  const who = row.with_kind === 'team' ? 'the project team' : whoNames.join(', ') || `the ${row.with_kind}`;
  const topicItem = (item: BriefItem): TopicItem => {
    if (item.source === 'commitment') {
      const c = index.get(item.taskId)!;
      return {
        ref: item.ref,
        source: 'commitment',
        name: c.name,
        owners: c.owners.map((o) => nameOf.get(o.personId) ?? ''),
        due: c.due,
        overdue: c.overdue,
        reasons: c.reasons,
        percentComplete: c.percentComplete,
        confidence: c.confidence,
        downstream: c.downstream,
      };
    }
    if (item.source === 'obligation') {
      const o = obligations.get(item.itemId)!;
      return { ref: item.ref, source: 'obligation', owedBy: o.owedBy, description: o.description, dueRule: o.dueRule, clause: o.clause };
    }
    const f = findings.get(item.findingId)!;
    return { ref: item.ref, source: 'finding', severity: f.severity, title: f.title };
  };
  const topicInput: TopicInput = {
    meeting: { with: row.with_kind, who, meetsOn: row.meets_on, today: snapshot.today },
    sections: {
      waiting: content.sections.waiting.map(topicItem),
      owe: content.sections.owe.map(topicItem),
      theyOwe: content.sections.theyOwe.map(topicItem),
      decisions: content.sections.decisions.map(topicItem),
    },
  };
  const lines = [...renderTopicInput(topicInput).items.values()].join('\n');
  const fingerprint = createHash('sha256').update(lines).digest('hex');
  return { row, data, content, whoNames, who, obligations, findings, topicInput, fingerprint };
}

/** Whether there is anything in the brief to choose a topic from. */
export const hasItems = (content: BriefContent) => BRIEF_SECTIONS.some((s) => content.sections[s].length > 0);

export type BriefViewItem =
  | {
      ref: string;
      source: 'commitment';
      taskId: string;
      name: string;
      owners: string[];
      due: string;
      dueSource: Commitment['dueSource'];
      otherDue: Commitment['otherDue'];
      /** The plan's date, shown beside the agreed one when they differ. */
      finish: string;
      /** It carries the contract's finish date, so its planned day is not said (`Commitment.key`). */
      key: boolean;
      kept: boolean;
      doneOn: string | null;
      /** Delivered, and waiting for its party (E168): neither late nor asked of its owner. */
      delivered?: Delivered | null;
      overdue: boolean;
      reasons: RiskReason[];
      /** It cannot start until earlier work is done. */
      heldUp: boolean;
      /** The pieces that hold it up, with their owners' names. */
      heldUpBy: HeldUpBy[];
      confidence: Commitment['confidence'];
      confidenceOn: string | null;
      expectedOn: string | null;
      stale: boolean;
      percentComplete: number;
    }
  | { ref: string; source: 'obligation'; itemId: string; owedBy: BriefObligation['owedBy']; description: string; dueRule: string | null; clause: string | null }
  | { ref: string; source: 'finding'; findingId: string; kind: BriefFinding['kind']; severity: BriefFinding['severity']; title: string };

export type BriefTopic =
  | { by: 'deputy'; state: 'working' }
  /** `ref` is where the chosen item is in the brief now, or null once it has left the brief. */
  | { by: 'deputy'; state: 'chosen'; ref: string | null; why: string; opening: string; outOfDate: boolean; handWritten: boolean }
  | { by: 'rule'; ref: string; rule: TopicRule; deputyFailed: boolean }
  | null;

/** The brief as the app shows it: every item with what it needs to read, and the topic. */
export function briefView(composed: ComposedBrief, deputyAvailable: boolean) {
  const { row, content, data } = composed;
  const nameOf = new Map(data.snapshot.people.map((p) => [p.id, p.name]));
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const viewItem = (item: BriefItem): BriefViewItem => {
    if (item.source === 'commitment') {
      const c = index.get(item.taskId)!;
      return {
        ref: item.ref,
        source: 'commitment',
        taskId: c.taskId,
        name: c.name,
        owners: c.owners.map((o) => nameOf.get(o.personId) ?? ''),
        due: c.due,
        dueSource: c.dueSource,
        otherDue: c.otherDue,
        finish: c.finish,
        key: c.key,
        kept: c.kept,
        doneOn: c.doneOn,
        delivered: c.delivered,
        overdue: c.overdue,
        reasons: c.reasons,
        heldUp: c.heldUp,
        heldUpBy: c.heldUpBy.map((h) => ({ ...h, owners: h.owners.map((id) => nameOf.get(id) ?? '') })),
        confidence: c.confidence,
        confidenceOn: c.confidenceOn,
        expectedOn: c.expectedOn,
        stale: c.stale,
        percentComplete: c.percentComplete,
      };
    }
    if (item.source === 'obligation') {
      const o = composed.obligations.get(item.itemId)!;
      return { ref: item.ref, source: 'obligation', itemId: o.id, owedBy: o.owedBy, description: o.description, dueRule: o.dueRule, clause: o.clause };
    }
    const f = composed.findings.get(item.findingId)!;
    return { ref: item.ref, source: 'finding', findingId: f.id, kind: f.kind, severity: f.severity, title: f.title };
  };
  const sections = Object.fromEntries(BRIEF_SECTIONS.map((s) => [s, content.sections[s].map(viewItem)])) as Record<BriefSection, BriefViewItem[]>;

  let topic: BriefTopic;
  if (row.topic_status === 'queued' || row.topic_status === 'running') {
    topic = { by: 'deputy', state: 'working' };
  } else if (row.topic_status === 'succeeded' && row.topic) {
    const { item, ref, why, opening } = row.topic;
    const outOfDate = row.topic_fingerprint !== composed.fingerprint;
    topic = {
      by: 'deputy',
      state: 'chosen',
      // A choice stored before its item was kept with it can be trusted only while the brief is unchanged.
      ref: item ? refOfItem(content, item) : outOfDate ? null : ref,
      why,
      opening,
      outOfDate,
      handWritten: row.topic_model === FIXTURE_MODEL,
    };
  } else {
    const rule = ruleTopic(content, data.commitments);
    topic = rule ? { by: 'rule', ref: rule.ref, rule: rule.rule, deputyFailed: row.topic_status === 'failed' } : null;
  }
  return {
    id: row.id,
    with: row.with_kind,
    partyId: row.party_id,
    who: composed.whoNames,
    /**
     * The two sides of the contract by name, so "Owed by" names a party instead of the contract's
     * role words: our organisation for "Supplier", the client party for "Client" (UX-07).
     */
    sides: {
      supplier: data.snapshot.parties.find((p) => p.kind === 'internal')?.name ?? null,
      client: (row.with_kind === 'client' ? row.party_name : null) ?? data.snapshot.parties.find((p) => p.kind === 'client')?.name ?? null,
    },
    meetsOn: row.meets_on,
    title: row.title,
    version: row.version,
    today: data.snapshot.today,
    sections,
    more: content.more,
    topic,
    deputyAvailable,
    /** Deputy can be asked to choose, or choose again: it is set up, there is something to choose from, and it is not choosing now. */
    canChoose: deputyAvailable && hasItems(content) && !(topic?.by === 'deputy' && topic.state === 'working'),
  };
}
