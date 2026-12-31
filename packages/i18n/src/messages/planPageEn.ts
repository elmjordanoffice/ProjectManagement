import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** One plan as the sheet it is: written over where it stands, with the second opinion beside the words it is about. */
export const planPageEn = {
  version: {
    label: 'Versions',
    draft: 'Draft, version {number}',
    approved: 'Version {number}, approved {date}',
    replaced: 'Version {number}, replaced',
    start: 'Start version {number}',
  },
  saves: 'Changes save as you type',
  saving: 'Saving',
  unsaved: 'Not saved yet',
  saveAgain: 'Save again',
  /** Words that couldn't be saved before the page was left. */
  back: {
    saved: 'Your unsaved words are back, and saved now',
    unsaved: 'Your words are back, and not saved yet',
    behind: 'This was approved before your last words were saved. They come back in the next version you start.',
  },
  both: 'See both',
  go: {
    settle: plural({ one: 'Settle the last point', other: 'Settle {count} points' }),
    /** The opinion had this one alone. */
    only: 'Settle the point',
    approve: 'Approve version {number}',
    without: 'Approve without a second opinion',
    waits: '{name} approves it',
    waitsAnyone: 'The project manager approves it',
  },
  menu: { download: 'Download', again: 'Have it written again', opinion: 'Ask for a new opinion' },
  download: 'Download {plan}',
  parts: {
    label: 'Sections of {plan}',
    count: plural({ one: '1 section', other: '{count} sections' }),
    waits: plural({ one: '1 to settle', other: '{count} to settle' }),
    left: plural({ one: '1 point to settle', other: '{count} points to settle' }),
    none: 'Every point is settled',
  },
  sheet: {
    /** The sheet has the document's full name. Its page says it short. */
    charter: 'Project charter',
    dates: 'What is handed over, and when',
    undated: plural({ one: '{names} has no date in the contract.', other: '{names} have no date in the contract.' }),
    /** A day the contract counts and doesn't name. */
    counted: '{what}: {when}',
    empty: 'Nothing written yet.',
    /** For whoever can write it. */
    write: 'Write here',
    missing: { acceptance: 'Not written yet', engagement: 'Not written yet', response: 'Not written yet', owner: 'No one yet', influence: 'Not set', likelihood: 'Not set', impact: 'Not set', planned: 'No date yet', contract: 'None given', other: 'Not written yet' },
    noOne: 'No one',
  },
  edit: {
    open: 'Change {section}',
    line: '{section}, line {number}',
    text: '{section}, the words',
    up: 'Move up',
    moved: 'Moved up',
    out: 'Take it out',
    took: 'Line {number} of “{section}” was taken out',
    add: 'Add a line',
    done: 'Done',
    /** Under a day the contract gives twice: what is typed over it doesn't settle which holds. */
    twoDays: 'The contract gives {first} and {second}. Both stand here until one is settled.',
    /** Someone else saved the same section. */
    meanwhile: 'Someone else changed “{section}” while you were writing in it.',
  },
  point: {
    add: 'Add it',
    keep: 'Save the words',
    no: 'Doesn’t apply',
    why: 'Why',
    hide: 'Hide why',
    blank: 'What stands in the gap',
    first: 'Fill the gap first.',
    yours: 'No record gives it, so it is yours to set.',
    write: 'Write it in',
    writeIn: 'In “{section}”, write',
    change: 'Change it',
    fill: plural({ one: 'Fill it in', other: 'Fill them in' }),
    register: 'Open the register',
    /** One entry of it, which opens there. */
    entry: 'Open it there',
    schedule: 'Open the Schedule',
    usually: 'What usually follows: {words}',
    unverified: '{values} isn’t in the plan or in what it rests on, so check it first.',
    unverifiedMany: '{values} aren’t in the plan or in what it rests on, so check them first.',
    refuse: {
      label: 'Why doesn’t it apply?',
      stays: 'Why does it stay as it is?',
      help: 'Kept with the plan, so it isn’t raised again.',
      keep: 'Save the reason',
      back: 'Go back',
    },
    leave: 'Leave it as it is',
    number: {
      one: '{clause} doesn’t say {number}',
      none: 'It names no source for {number}',
      many: 'The clauses it names don’t say {number}',
      unknown: 'A number here isn’t in its sources',
      body: 'Put it right, or keep it as your own number.',
      change: 'Change the line',
      keep: 'Keep it as ours',
      read: 'Read {clause}',
      reason: 'Kept as our own number.',
    },
    done: { added: 'Added', changed: 'Changed', filled: 'Filled in', kept: 'Kept as our own number', no: 'Doesn’t apply here', left: 'Stays as it is' },
    by: '{name}, {date}',
  },
  /** Several of one kind, each filled in at its own name. */
  fill: {
    from: 'The contract says',
    use: 'Use these words',
    skip: 'Leave it out',
    keep: 'Save',
    first: 'Write at least one first.',
  },
  opinion: {
    none: { title: 'No second opinion yet', body: 'Deputy reads {plan} against the contract and says what it leaves out. You decide on each point.', go: 'Ask for a second opinion' },
    /** Without Deputy only the app's own checks answer. */
    alone: { title: 'Not checked yet', body: 'Almodeer can check {plan} for gaps. Deputy isn’t set up here.', go: 'Check it for gaps' },
    running: { title: 'Deputy is checking it', body: 'Its points come here, each beside the words it is about.' },
    settled: 'Every point is settled',
    sound: 'Nothing to settle',
    soundBody: 'The second opinion found no weak point.',
    changed: 'Something here changed since.',
    again: 'Ask again',
    failed: 'Deputy didn’t finish checking it, so these are Almodeer’s own checks. {why}',
    onlyChecks: 'Deputy isn’t set up here, so these are Almodeer’s own checks.',
  },
  dates: { title: 'The Schedule’s dates have moved', body: 'This draft still shows the ones before.', go: 'Use the Schedule’s dates', told: 'The milestones show the Schedule’s dates' },
  late: { go: 'Open the Schedule' },
  failed: { title: 'Deputy didn’t finish writing it', body: '{why} What came from the contract and the team is here.', go: 'Have it written again' },
  drafting: { title: 'Deputy is writing it', body: 'What comes from the contract and the team is here already. You can leave this page.' },
  approved: {
    title: 'Approved',
    by: '{date}, by {name}',
    readers: 'The team and the sponsor read this version. Nothing in it changes: a change starts a new version.',
    newer: 'Version {number} is a draft. This one stays in force until that is approved.',
    see: 'See version {number}',
    replaced: 'A newer version took its place.',
    register: 'It is a copy of the register as it was that day.',
    records: 'What the records say today',
  },
  /** A plan drawn from its register, before it is approved. */
  register: { title: 'Written in its register', body: 'This is what the register has confirmed. What you change there shows here until you approve it.', go: 'Open the register' },
  approve: {
    title: 'Approve version {number}',
    body: 'The team and the sponsor can then read {plan}. It can’t be changed after that: a change starts a new version.',
    client: 'Nothing is sent to the client.',
    unasked: 'It hasn’t had a second opinion.',
    changed: 'Something in it changed after its second opinion.',
    promised: plural({ one: 'One point is marked settled, and nothing in the plan has changed for it:', other: '{count} points are marked settled, and nothing in the plan has changed for them:' }),
    go: 'Approve it',
    approving: 'Approving',
  },
  told: { approved: 'Approved. The team and the sponsor can read it', started: 'Version {number} is ready to change', asked: 'Deputy is checking it', checked: 'Checked' },
  none: {
    go: 'Have Deputy write it',
    is: 'It isn’t written yet',
    write: '{plan} starts from the facts you confirmed, and you approve it.',
    /** While no fact is confirmed, before what comes first (`plansPageEn.line.first`). */
    from: '{plan} is written from the contract’s facts.',
    /** One of the four that are kept in a register. */
    empty: 'It is written from its register, where nothing is confirmed so far.',
    wait: 'You read it here once {name} approves it.',
    waitAnyone: 'You read it here once the project manager approves it.',
    register: 'It is kept live in its register, where you see the entries you own or are named in.',
  },
  more: plural({ one: 'Show 1 more', other: 'Show {count} more' }),
};
