/**
 * People prompts (docs/commitments.md section 8): who may have too much on, who has gone quiet,
 * who is worth a conversation. Judged here by code on facts; the facts are kept, never a score, and
 * the app words them. Prompts are private to the project manager who holds them.
 */
import { checkinHistory, CONFIDENCE_LEVELS, type CheckinInput, type Commitment, type Confidence, type PeoplePromptKind } from './commitments';

export type PeopleFacts =
  | { kind: 'overloaded'; weeks: { start: string; assignedDays: number; capacityDays: number; waitingDays: number }[]; taskIds: string[] }
  | { kind: 'quiet'; lastCheckedOn: string; taskIds: string[] }
  | { kind: 'conversation'; reason: 'lowered'; taskId: string; confidence: Confidence; checkedOn: string; previous: Confidence | null }
  | { kind: 'conversation'; reason: 'overdue'; taskIds: string[] };

export interface PeopleSignal {
  personId: string;
  kind: PeoplePromptKind;
  /** One prompt per signal: a dismissed prompt does not return for the same signal. */
  signalKey: string;
  facts: PeopleFacts;
}

export interface WorkloadWeek {
  start: string;
  assignedDays: number;
  capacityDays: number;
  /** Of the days assigned, those on work that cannot start by then, because it waits for earlier work. */
  waitingDays: number;
  taskIds: string[];
}

const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];

export function peopleSignals(input: {
  today: string;
  /** Ten working days before today, on the project calendar. */
  tenWorkingDaysAgo: string;
  /** Three weeks after today: commitments due by then count for "gone quiet". */
  soon: string;
  people: readonly { id: string; hasAccount: boolean }[];
  managerPersonId: string | null;
  commitments: readonly Commitment[];
  checkins: readonly CheckinInput[];
  /** Each person's next four weeks of work. */
  workload: readonly { personId: string; weeks: readonly WorkloadWeek[] }[];
}): PeopleSignal[] {
  const signals: PeopleSignal[] = [];
  const history = checkinHistory(input.checkins);
  // What is delivered and waits for its party asks nothing of its owner, whatever they said of it before.
  const open = input.commitments.filter((c) => !c.kept && !c.delivered);
  const owns = (personId: string) => open.filter((c) => c.owners.some((o) => o.personId === personId));
  // Work held up by something earlier says nothing about its owner: they cannot start it, so nobody is asked to talk to them about it.
  const canDo = (personId: string) => owns(personId).filter((c) => !c.heldUp);

  for (const person of input.people) {
    if (person.id === input.managerPersonId) continue;

    // May have too much on: from the first week with more work than working days, while it lasts.
    const weeks = input.workload.find((w) => w.personId === person.id)?.weeks ?? [];
    const first = weeks.findIndex((w) => w.assignedDays > w.capacityDays);
    if (first >= 0) {
      const run: WorkloadWeek[] = [];
      for (const w of weeks.slice(first)) {
        if (w.assignedDays <= w.capacityDays) break;
        run.push(w);
      }
      signals.push({
        personId: person.id,
        kind: 'overloaded',
        signalKey: `overloaded:${run[0]!.start}`,
        facts: {
          kind: 'overloaded',
          weeks: run.map((w) => ({ start: w.start, assignedDays: w.assignedDays, capacityDays: w.capacityDays, waitingDays: w.waitingDays })),
          taskIds: [...new Set(run.flatMap((w) => w.taskIds))],
        },
      });
    }

    const mine = [...history.entries()].filter(([key]) => key.endsWith(`:${person.id}`)).map(([, list]) => list);

    // Has gone quiet: they have checked in before, owe something soon that they can do, and have not checked in for ten working days.
    const dueSoon = canDo(person.id).filter((c) => c.due <= input.soon);
    const last = mine.flat().map((c) => c.checkedOn).sort().at(-1);
    if (person.hasAccount && last && dueSoon.length > 0 && last < input.tenWorkingDaysAgo) {
      signals.push({
        personId: person.id,
        kind: 'quiet',
        signalKey: `quiet:${last}`,
        facts: { kind: 'quiet', lastCheckedOn: last, taskIds: dueSoon.map((c) => c.taskId) },
      });
    }

    // Worth a conversation: they lowered their confidence lately, or two or more of their commitments that nothing holds up are overdue.
    const rank = (c: Confidence) => CONFIDENCE_LEVELS.indexOf(c);
    const lowered = mine
      .map((list) => {
        // The check-in at which their confidence last fell to at risk or will miss, if it is still there.
        let fell: { at: CheckinInput; previous: Confidence | null } | null = null;
        list.forEach((c, i) => {
          const before = list[i - 1]?.confidence ?? null;
          if (LOW.includes(c.confidence) && (before === null || rank(c.confidence) > rank(before))) fell = { at: c, previous: before };
          else if (!LOW.includes(c.confidence)) fell = null;
        });
        const found = fell as { at: CheckinInput; previous: Confidence | null } | null;
        return found && found.at.checkedOn >= input.tenWorkingDaysAgo && open.some((c) => c.taskId === found.at.taskId) ? found : null;
      })
      .filter((x): x is { at: CheckinInput; previous: Confidence | null } => x !== null)
      .sort((a, b) => b.at.checkedOn.localeCompare(a.at.checkedOn) || b.at.createdAt.localeCompare(a.at.createdAt));
    const overdue = canDo(person.id).filter((c) => c.overdue).sort((a, b) => a.due.localeCompare(b.due));
    if (lowered[0]) {
      const { at, previous } = lowered[0];
      const latest = mine.find((list) => list.at(-1)!.taskId === at.taskId)!.at(-1)!;
      signals.push({
        personId: person.id,
        kind: 'conversation',
        signalKey: `conversation:${at.taskId}:${at.checkedOn}`,
        facts: { kind: 'conversation', reason: 'lowered', taskId: at.taskId, confidence: latest.confidence, checkedOn: at.checkedOn, previous },
      });
    } else if (overdue.length >= 2) {
      signals.push({
        personId: person.id,
        kind: 'conversation',
        signalKey: `conversation:overdue:${overdue.length}:${overdue[0]!.due}`,
        facts: { kind: 'conversation', reason: 'overdue', taskIds: overdue.map((c) => c.taskId) },
      });
    }
  }
  return signals;
}
