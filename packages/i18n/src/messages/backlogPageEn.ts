import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The backlog, its epics and its releases, and what the client sees of it, in English. Counts of points and items come from `agileEn`. */
export const backlogPageEn = {
  title: 'Backlog',
  count: plural({ one: '1 not done', other: '{count} not done' }),
  allDone: 'all of it done',
  view: 'Backlog',
  add: 'Add an item',
  addBug: 'Add a bug',
  addEpic: 'Add an epic',
  addRelease: 'Add a release',
  plan: 'Plan {sprint}',
  open: 'Open {sprint}',
  menu: { whole: 'Add an item with its conditions', export: 'Export to Excel', jira: 'Import from Jira' },
  empty: { title: 'The backlog is empty', words: 'What the team will do waits here, in the order it will be done.', add: 'Add the first item' },
  release: { early: 'too early to say when', due: 'due {date}', dueBy: 'due {date}, {clause}', after: 'Likely after its date' },

  groups: {
    notInSprint: 'Not in a sprint',
    all: 'In order',
    done: 'Done',
    none: 'nothing in it yet',
    /** What the running sprint still has to do: what is done in it stands under Done. */
    left: plural({ one: '1 item left', other: '{count} items left' }),
  },
  /** Said once over the list: that no release holds any of it, and what the number on an item is. */
  noRelease: 'No release yet.',
  sizes: 'The number on an item is its estimate in points.',
  /** Who else reads the list, said once over it. */
  seen: 'Seen by {party}',
  seenMostly: 'Seen by {party}, except where it says otherwise',
  typing: {
    name: 'Name of the item',
    bug: 'What goes wrong',
    help: 'Say what someone on the client’s side would notice. Enter keeps it, and the next can be typed.',
    put: 'Add',
    several: plural({ one: 'Add 1 item', other: 'Add {count} items' }),
    pasted: plural({ one: '1 line was pasted. It becomes an item.', other: '{count} lines were pasted. Each becomes an item.' }),
    others: plural({ one: 'and 1 more', other: 'and {count} more' }),
    leave: 'Leave them',
    whole: 'With its conditions',
    most: 'At most {count} at once: the rest is left out.',
  },
  added: 'Added: {name}',
  addedAll: plural({ one: '1 item added', other: '{count} items added' }),

  row: {
    more: 'What to do with {name}',
    into: 'Put it in {sprint}',
    out: 'Take it out of {sprint}',
    up: 'Move up',
    down: 'Move down',
    top: 'Move to the top',
    bottom: 'Move to the bottom',
    moved: 'Moved: {name}',
    put: 'In {sprint}: {name}',
    taken: 'Not in a sprint any more: {name}',
    unseen: 'Not seen by {party}',
    jira: 'From Jira, {key}',
    accepted: 'Accepted',
  },

  epics: {
    most: 'Most of it in {release}',
    all: 'All of it in {release}',
    none: { title: 'No epic yet', words: 'An epic is a large piece of work, split into items.' },
    empty: 'Nothing is in it yet.',
    name: 'Name of the epic',
    added: 'Added: {name}',
  },

  releases: {
    none: { title: 'No release yet', words: 'A release is what is handed over together, for one of the contract’s milestones.' },
    noMilestone: 'No contract milestone',
    planned: 'Planned for {date}',
    delivered: 'Delivered on {date}',
    allAccepted: 'All of it is accepted',
    empty: 'Nothing is in it yet',
    /** What the likely days rest on, at the head of their line of time. */
    basis: 'Likely done at the pace so far',
    likely: '{date}, {stands}',
    likelyOnly: 'likely {date}',
  },

  jira: { jump: 'Go to', dates: { deadlines: 'As deadlines', left: 'They stay in Jira' } },

  one: {
    back: 'Releases',
    change: 'Change the release',
    /** Beside it while delivering would be early for all of it. */
    nothingDone: 'Nothing in it is done yet',
    title: { points: 'Points done', items: 'Items done' },
    done: '{n} done',
    /** What is in it now, over the line that began lower or higher. */
    changed: '{now}, was {was}',
    likely: 'likely {date}',
    today: 'Today',
    outline: 'In outline: what is still to come at the pace so far.',
    how: 'How this is worked out',
    /** `delivered` stands over them all, before its day: "Delivered 9 March". */
    facts: { milestone: 'Milestone', due: 'Due', planned: 'Planned for', owed: 'Owed to', done: 'Done', left: 'Still open', delivered: 'Delivered' },
    noDay: 'No day yet',
    /** The day it was planned for beside where it is likely now. */
    plannedAfter: plural({ one: '{date}, and likely 1 day after it', other: '{date}, and likely {count} days after it' }),
    plannedBefore: plural({ one: '{date}, and likely 1 day before it', other: '{date}, and likely {count} days before it' }),
    amount: '{done} of {total}',
    epics: 'What is in it',
    noEpic: 'Not in an epic',
    none: 'Nothing is planned for it yet. An item’s release is chosen in the item.',
    name: 'Name',
    nameHelp: 'Left empty it is called Release {number}.',
    milestone: 'Which milestone does it deliver?',
    noMilestone: 'None',
    plannedOn: 'Planned for',
    save: 'Save',
    saved: 'Saved: {release}',
    added: 'Added: {release}',
    on: 'Handed over on',
    onError: 'Choose a day that has come.',
    review: 'How long may they review it?',
    noReview: 'No review period',
    chooseReview: 'Choose how long they may review it, or no review period.',
    rulesComing: 'The contract’s review rules are on their way.',
    rulesFailed: 'It waits for the contract’s review rules, which didn’t load.',
    to: 'This is the delivery of {milestone} to {party}. They accept it, or answer with what is wrong.',
    toNobody: 'Nobody is owed this milestone, so nobody is asked to accept it.',
    marked: '{release} is marked delivered',
  },

  shared: {
    line: 'What {party} sees',
    none: { title: 'Nothing is shared with {party} yet', words: 'Items appear here once the project manager shows them to you.' },
    order: 'Put them in the order you want them built.',
    ask: 'Ask for something new',
    what: 'What would you like?',
    sayWhat: 'Say what you would like first',
    goes: 'It goes to the project manager and is checked against the contract before anything is added.',
    send: 'Send it',
    sent: 'Sent to the project manager',
    requests: 'What you asked for',
    states: { looking: 'Being looked at', in_scope: 'Part of the contract, and comes into the backlog', added: 'In the backlog now', change: 'Treated as a change' },
    asked: 'Asked on {date}',
    answered: 'Answered on {date}',
  },
};
