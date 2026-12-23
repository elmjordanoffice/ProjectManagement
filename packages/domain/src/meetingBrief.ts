/**
 * The meeting brief (docs/commitments.md section 7): one page before a meeting with the client,
 * the sponsor, the team or a vendor. Composed by code from current data, so it is never stale and
 * never invents an item. Deputy only chooses which item is the difficult one.
 */
import { byRisk, type Commitment, type MeetingWith } from './commitments';
import { isLateOrAtRisk } from './trouble';
import type { FindingKind, OBLIGATION_KINDS, Severity, Side } from './contract';
import type { PartyKind } from './project';

export interface BriefObligation {
  id: string;
  owedBy: Side;
  kind: (typeof OBLIGATION_KINDS)[number];
  description: string;
  dueRule: string | null;
  /** The clause of the first passage it cites. */
  clause: string | null;
}

export interface BriefFinding {
  id: string;
  kind: FindingKind;
  severity: Severity;
  title: string;
}

export interface MeetingPerson {
  id: string;
  partyId: string;
  partyKind: PartyKind;
}

export type BriefItem =
  | { ref: string; source: 'commitment'; taskId: string }
  | { ref: string; source: 'obligation'; itemId: string }
  | { ref: string; source: 'finding'; findingId: string };

export const BRIEF_SECTIONS = ['waiting', 'owe', 'theyOwe', 'decisions'] as const;
export type BriefSection = (typeof BRIEF_SECTIONS)[number];

export interface BriefContent {
  sections: Record<BriefSection, BriefItem[]>;
  /** Items left off a section to keep the brief to one page. */
  more: Record<BriefSection, number>;
}

/** Each section's letter in the references Deputy sees: W1 (waiting), O1 (you owe), T1 (they owe), D1 (decisions). */
export const SECTION_LETTER: Record<BriefSection, string> = { waiting: 'W', owe: 'O', theyOwe: 'T', decisions: 'D' };

/** One page: at most this many items a section. */
export const BRIEF_SECTION_LIMIT = 8;

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** Adds days to an ISO date. */
function plusDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function composeBrief(input: {
  with: MeetingWith;
  /** The client or vendor party, for those meetings. */
  partyId: string | null;
  today: string;
  managerPersonId: string | null;
  /** The person records of the project's sponsors. */
  sponsorPersonIds: readonly string[];
  /** The project's parties: a party can be owed a commitment even when it has nobody on the project. */
  parties: readonly { id: string; kind: PartyKind }[];
  people: readonly MeetingPerson[];
  commitments: readonly Commitment[];
  /** Confirmed contract obligations. Used for a meeting with the client only. */
  obligations: readonly BriefObligation[];
  /** Issues from the reading that are still open. */
  findings: readonly BriefFinding[];
}): BriefContent {
  const { managerPersonId: manager } = input;
  const open = input.commitments.filter((c) => !c.kept);
  const them = new Set(
    input.people
      .filter((p) => {
        if (input.with === 'client' || input.with === 'vendor') return p.partyId === input.partyId;
        if (input.with === 'sponsor') return input.sponsorPersonIds.includes(p.id);
        return p.partyKind === 'internal' && p.id !== manager && !input.sponsorPersonIds.includes(p.id);
      })
      .map((p) => p.id),
  );
  const ownedByThem = (c: Commitment) => c.owners.some((o) => them.has(o.personId));
  // What they delivered waits for its party: it is owed by nobody on their side any more.
  const theyStillOwe = (c: Commitment) => !c.delivered && ownedByThem(c);
  const ownedByMe = (c: Commitment) => !!manager && c.owners.some((o) => o.personId === manager);
  const theyWait = (c: Commitment) => c.waiting.some((p) => them.has(p));

  let waitingAll: Commitment[] = [];
  let theyOwe: Commitment[] = [];
  let decisionCommitments: Commitment[] = [];
  let decisionFindings: BriefFinding[] = [];
  switch (input.with) {
    case 'client':
    case 'vendor':
      waitingAll = open.filter((c) => (c.owedToPartyId === input.partyId || theyWait(c)) && !ownedByThem(c));
      theyOwe = open.filter(theyStillOwe);
      decisionFindings = input.with === 'client' ? [...input.findings] : [];
      break;
    case 'team': {
      waitingAll = open.filter((c) => theyWait(c) && !ownedByThem(c));
      const soon = plusDays(input.today, 14);
      theyOwe = open.filter((c) => theyStillOwe(c) && (isLateOrAtRisk(c) || c.due <= soon));
      decisionFindings = [...input.findings];
      decisionCommitments = open.filter((c) => c.reasons.includes('will_miss'));
      break;
    }
    case 'sponsor': {
      // The sponsor waits on what is owed to their own party and, as the one who answers to the
      // client, on what is owed to the client.
      const owedParties = new Set(input.parties.filter((p) => p.kind === 'sponsor' || p.kind === 'client').map((p) => p.id));
      waitingAll = open.filter((c) => ((c.owedToPartyId !== null && owedParties.has(c.owedToPartyId)) || theyWait(c)) && !ownedByThem(c));
      theyOwe = open.filter(theyStillOwe);
      decisionFindings = [...input.findings];
      decisionCommitments = open.filter((c) => c.reasons.includes('will_miss'));
      break;
    }
  }
  // For a team meeting, "what they wait for" is what reaches the team from outside it, and "what
  // you owe them" is what reaches it from you.
  const owe = waitingAll.filter(ownedByMe).sort(byRisk);
  const waiting = waitingAll.filter((c) => !ownedByMe(c)).sort(byRisk);
  theyOwe.sort(byRisk);
  decisionCommitments.sort(byRisk);
  decisionFindings.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);

  const forClient = input.with === 'client';
  const ours = forClient ? input.obligations.filter((o) => o.owedBy === 'supplier' || o.owedBy === 'both') : [];
  const theirs = forClient ? input.obligations.filter((o) => o.owedBy === 'client' || o.owedBy === 'both') : [];

  type Draft = { source: 'commitment'; taskId: string } | { source: 'obligation'; itemId: string } | { source: 'finding'; findingId: string };
  const asCommitments = (list: Commitment[]): Draft[] => list.map((c) => ({ source: 'commitment', taskId: c.taskId }));
  const asObligations = (list: BriefObligation[]): Draft[] => list.map((o) => ({ source: 'obligation', itemId: o.id }));
  const drafts: Record<BriefSection, Draft[]> = {
    waiting: asCommitments(waiting),
    owe: [...asCommitments(owe), ...asObligations(ours)],
    theyOwe: [...asCommitments(theyOwe), ...asObligations(theirs)],
    decisions: [...decisionFindings.map((f): Draft => ({ source: 'finding', findingId: f.id })), ...asCommitments(decisionCommitments)],
  };
  const sections = {} as Record<BriefSection, BriefItem[]>;
  const more = {} as Record<BriefSection, number>;
  for (const section of BRIEF_SECTIONS) {
    const list = drafts[section];
    sections[section] = list.slice(0, BRIEF_SECTION_LIMIT).map((d, i) => ({ ...d, ref: `${SECTION_LETTER[section]}${i + 1}` }) as BriefItem);
    more[section] = Math.max(0, list.length - BRIEF_SECTION_LIMIT);
  }
  return { sections, more };
}

export const TOPIC_RULES = ['owed_late', 'owed_at_risk', 'they_block', 'open_issue'] as const;
export type TopicRule = (typeof TOPIC_RULES)[number];

/**
 * The difficult topic chosen by rule, when Deputy is not set up: the most overdue item they are
 * waiting for, else the most at risk of what they are waiting for, else an item they owe that holds
 * us up, else the most serious open issue. Each rule names why, so the page never calls an item
 * overdue when it is not. Work of theirs that is itself held up is never the topic: they cannot do it yet.
 */
export function ruleTopic(brief: BriefContent, commitments: readonly Commitment[]): { ref: string; rule: TopicRule } | null {
  const index = new Map(commitments.map((c) => [c.taskId, c]));
  const of = (item: BriefItem) => (item.source === 'commitment' ? index.get(item.taskId) : undefined);
  const owedToThem = [...brief.sections.waiting, ...brief.sections.owe].filter((i) => of(i) && isLateOrAtRisk(of(i)!)).sort((a, b) => byRisk(of(a)!, of(b)!));
  const late = owedToThem.filter((i) => of(i)!.overdue).sort((a, b) => of(a)!.due.localeCompare(of(b)!.due));
  if (late[0]) return { ref: late[0].ref, rule: 'owed_late' };
  if (owedToThem[0]) return { ref: owedToThem[0].ref, rule: 'owed_at_risk' };
  const blocking = brief.sections.theyOwe.find((i) => {
    const c = of(i);
    return !!c && isLateOrAtRisk(c) && !c.heldUp && c.downstream > 0;
  });
  if (blocking) return { ref: blocking.ref, rule: 'they_block' };
  const issue = brief.sections.decisions[0];
  if (issue) return { ref: issue.ref, rule: 'open_issue' };
  return null;
}

/** Every reference in the brief, for checking Deputy's choice. */
export function briefRefs(brief: BriefContent): Set<string> {
  return new Set(BRIEF_SECTIONS.flatMap((s) => brief.sections[s].map((i) => i.ref)));
}

/**
 * What a brief item is, with the section it was in but not its reference. A reference is a
 * position after sorting by risk, so it can name a different item once the brief changes; this
 * stays with the item Deputy chose.
 */
export type BriefItemKey =
  | { section: BriefSection; source: 'commitment'; taskId: string }
  | { section: BriefSection; source: 'obligation'; itemId: string }
  | { section: BriefSection; source: 'finding'; findingId: string };

const subjectOf = (i: BriefItem | BriefItemKey) => (i.source === 'commitment' ? i.taskId : i.source === 'obligation' ? i.itemId : i.findingId);

/** The item a reference names in this brief, or null when there is no such reference. */
export function briefItemKey(brief: BriefContent, ref: string): BriefItemKey | null {
  for (const section of BRIEF_SECTIONS) {
    const item = brief.sections[section].find((i) => i.ref === ref);
    if (!item) continue;
    if (item.source === 'commitment') return { section, source: 'commitment', taskId: item.taskId };
    if (item.source === 'obligation') return { section, source: 'obligation', itemId: item.itemId };
    return { section, source: 'finding', findingId: item.findingId };
  }
  return null;
}

/** The item's reference in the brief as it is now, in its own section first; null once it has left the brief. */
export function refOfItem(brief: BriefContent, key: BriefItemKey): string | null {
  const same = (i: BriefItem) => i.source === key.source && subjectOf(i) === subjectOf(key);
  const found = brief.sections[key.section].find(same) ?? BRIEF_SECTIONS.flatMap((s) => brief.sections[s]).find(same);
  return found?.ref ?? null;
}
