import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The sponsor's Today (docs/ui/house-style.md section 8), in English: what waits for a decision, how the project stands
 * against what was promised, and what is behind the figures. `sponsorDayAr.ts` has exactly the same shape; the status,
 * its rule and the forecast have their own words (reportingEn.ts). Every name, date and count is filled by code.
 */
export const sponsorDayEn = {
  manager: 'the project manager',
  by: 'By {date}',
  /** Of a day that has passed. */
  needed: 'Needed by {date}',
  answer: 'Your answer',
  /** After the days that are left: "5 days left for your decision". */
  left: plural({ one: 'day left for your decision', other: 'days left for your decision' }),
  over: plural({ one: 'day since your decision was needed', other: 'days since your decision was needed' }),
  isToday: 'Your decision is needed today',
  undated: 'A decision waits for you',
  /** The dark tile once it is sent. */
  isIn: 'Your decision is in',
  decide: 'Give your decision',
  decided: 'What you decided',
  /** The answers code gives, and what each is called once it is given. A question with its own options has them as they were written. */
  options: { approve: 'Approve', decline: 'Decline', take_on: 'I’ll take this on', back_to_project: 'Back to the project' },
  given: { approve: 'Approved', decline: 'Declined', take_on: 'You take this on', back_to_project: 'Back to the project' },
  missed: '{name} was due {date} and isn’t done',
  reminded: 'Reminded {date}',
  sent: '{answer}. Sent to {name}',
  reason: 'Your reason, in one line',
  /** Beside an approval, which needs no reason. */
  reasonToo: 'Add a note (optional)',
  guidance: 'Your guidance, in one line',
  notYet: { reason: 'Write your reason first', guidance: 'Write your guidance first' },
  send: 'Send to {name}',
  /** What a button is about, for whoever hears two decisions one after the other. */
  about: '{act}: {question}',
  ask: 'Ask a question first',
  status: { title: 'Status', ended: 'How it ended', how: 'How we know', report: 'Latest report' },
  /** The panel of the working. The last line is true of every reader: the rule may count a person's own word, and nobody is shown it here. */
  know: { why: 'Why it’s {status}', whyNone: 'Why there is no status yet', nothing: 'Nothing counts against it today', theirs: 'The project’s own people read the reasons', from: 'From the project’s dates, costs and records. What someone said about their own work isn’t shown here.' },
  dates: { title: 'The contract’s other dates', all: 'Every date', plan: 'If the rest goes to plan', pace: 'At the pace so far' },
  worse: { title: 'What could make it worse', nothing: 'Nothing is planned for it yet', noOwner: 'Nobody looks after it yet', review: 'Looked at again {date}', all: 'All {count} risks' },
  since: { title: 'Since you last looked', all: 'All that changed' },
  others: { title: plural({ one: 'Your other project', other: 'Your other {count} projects' }), waiting: plural({ one: '1 thing needs you', other: '{count} things need you' }) },
  /** The managers' view of it, from Report. */
  preview: { inert: 'The buttons on this page are the sponsor’s and do nothing here.', none: 'The project has no sponsor yet', invite: 'Invite the sponsor' },
};
