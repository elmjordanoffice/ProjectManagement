import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * "Since you last looked" (docs/reports-and-sponsor.md section 13), in English: the list, its states
 * and bounds, each kind of line, and the line under a visual's title saying what moved
 * (docs/design-system.md section 14.5). `sinceAr.ts` has exactly the same shape. A line says what
 * changed; who changed it, where the record names them, and when sit in the muted line beneath it,
 * so no sentence takes a person as its subject. Every name, date and count is filled by code.
 */
export const sinceEn = {
  title: 'Since you last looked',
  markAll: 'Mark all as seen',
  firstVisit: 'Nothing yet. From now on, this lists what changes between your visits.',
  nothingNew: 'Nothing has changed since your last visit.',
  olderNotListed: 'Older changes are not listed.',
  earlierNotListed: plural({
    one: '1 earlier change is not listed, and clears with the rest.',
    other: '{count} earlier changes are not listed, and clear with the rest.',
  }),
  /** Opens the lines after the newest ten; named apart from Today's own "Show more". */
  showEarlier: 'Show earlier changes',
  /** The day an item became late, beneath its line. */
  overdueSince: 'Late since {date}',
  lines: {
    taskComment: 'New comment on {task}.',
    comment: {
      status: 'New comment on the status.',
      risk: 'New comment on the risk {name}.',
      decision: 'New comment on the decision {name}.',
      other: 'New comment on {name}.',
    },
    reply: {
      status: 'A reply to your comment on the status.',
      risk: 'A reply to your comment on the risk {name}.',
      decision: 'A reply to your comment on the decision {name}.',
      other: 'A reply to your comment on {name}.',
    },
    checkin: {
      sure: 'Its owner is sure of its date: {task}.',
      likely: 'Its owner says it is likely on time: {task}.',
      at_risk: 'Its owner says it is at risk: {task}.',
      will_miss: 'Its owner says it will miss its date: {task}.',
    },
    taskChanged: 'Changed in {task}: {fields}.',
    taskMoved: {
      starts: '{task} now starts on {date}',
      ends: '{task} is now due on {date}',
      is: '{task} is now on {date}',
      because: ', because {cause} moved',
      several: plural({ one: '1 of your tasks has new days', other: '{count} of your tasks have new days' }),
      more: plural({ one: 'And 1 more', other: 'And {count} more' }),
    },
    fields: { dates: 'the dates', duration: 'the length', constraint: 'the date rule', deadline: 'the deadline', links: 'the links' },
    fieldsJoin: ', ',
    fieldsLast: ' and ',
    milestoneDone: 'Milestone done: {task}.',
    overdue: '{task} was due on {date} and is not done.',
    baseline: 'The baseline was saved.',
    baselineAgain: 'The baseline was saved again.',
    status: 'The status is now {status}, since {date}.',
    statusNone: 'Nothing counts against the project any more, and it has no status yet.',
    finishMoved: 'At the pace so far, the finish moved from {before} to {likely}.',
    finishNow: 'At the pace so far, the finish is now {likely}.',
    /** A project that finished with no day recorded; with one, finishWords says it. */
    finishedNoDate: 'The project has finished.',
    note: 'New note beside the status: {body}',
    risk: { added: 'Risk added: {risk}.', closed: 'Risk closed: {risk}.', changed: 'Risk changed: {risk}.' },
    question: { decide: 'For you to decide: {question}', approve: 'For your approval: {question}', escalate: 'Escalated to you: {question}' },
    answer: {
      approve: 'Approved: {question}',
      decline: 'Declined: {question}',
      take_on: 'Taken on by the sponsor: {question}',
      back_to_project: 'Back to the project, with the sponsor’s guidance: {question}',
      decide: 'Decided, choosing {option}: {question}',
      why: 'Why: {reason}',
    },
    reportPrepared: 'Report prepared: {title}.',
    reportScheduled: 'Report prepared on schedule: {title}.',
    shared: 'Shared with you: {title}.',
    budget: {
      costs: plural({ one: 'Costs entered changed once. They now total {amount}.', other: 'Costs entered changed {count} times. They now total {amount}.' }),
      lines: plural({ one: 'The budget lines changed once. The budget is now {amount}.', other: 'The budget lines changed {count} times. The budget is now {amount}.' }),
    },
    delivery: 'Waiting for your answer: {task}, delivered on {date}.',
    deliveryDue: 'Waiting for your answer by {due}: {task}, delivered on {date}.',
  },
  /** The line under a visual's title on Plan's and Run's homes. */
  moved: {
    plan: plural({
      one: 'Since you last looked, on {date}: 1 change to the milestones.',
      other: 'Since you last looked, on {date}: {count} changes to the milestones.',
    }),
    run: plural({
      one: 'Since you last looked, on {date}: 1 more late commitment.',
      other: 'Since you last looked, on {date}: {count} more late commitments.',
    }),
  },
};
