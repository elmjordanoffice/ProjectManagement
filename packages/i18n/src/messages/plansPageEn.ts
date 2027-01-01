import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The page of Charter and plans: how the plans the project is run by stand, and whose turn it is. */
export const plansPageEn = {
  /** Under the large thing: what the next plan needs. A plan is named as a sentence names it. */
  line: {
    failed: 'Deputy didn’t finish {plan}. {why}',
    answer: plural({ one: 'The second opinion on {plan} leaves one point for you to settle.', other: 'The second opinion on {plan} leaves {count} points for you to settle.' }),
    ask: 'Before {plan} is approved, Deputy can check it against the contract and say what it leaves out.',
    askAgain: 'Something in {plan} changed after its second opinion.',
    /** Without Deputy only the app's own checks answer. */
    askAlone: 'Before {plan} is approved, Almodeer can check it for gaps. Deputy isn’t set up here.',
    approve: 'Every point on {plan} is settled, so it is yours to approve.',
    /** One that is kept in a register, with nothing in it. */
    empty: 'Nothing is confirmed in {plan} yet, so there is nothing to approve.',
    approveOther: 'Every point on {plan} is settled. {name} approves it.',
    approveAnyone: 'Every point on {plan} is settled. The project manager approves it.',
    write: plural({ one: 'Deputy writes them from the one fact you confirmed. You change what you like and approve each one.', other: 'Deputy writes them from the {count} facts you confirmed. You change what you like and approve each one.' }),
    writeAlone: 'They start from the facts you confirmed, and you write the rest: Deputy isn’t set up here.',
    /** With no fact confirmed there is nothing to write them from. What comes before that is said after this, here and on a plan's own page. */
    from: 'They are written from the contract’s facts.',
    first: {
      contract: 'The contract isn’t here yet.',
      read: 'Deputy hasn’t read the contract yet.',
      reading: 'Deputy is reading the contract now. You check what it finds, and then a plan can be written.',
      failed: 'Deputy’s reading of the contract stopped before it finished.',
      empty: 'Deputy read the contract and found none in it.',
      check: 'None of them is confirmed yet.',
      dates: 'Deputy isn’t set up here, so you confirm the contract’s own dates yourself.',
      unwritten: 'Deputy’s answers on this copy are samples written by hand, and there are none for this contract, so you confirm its own dates yourself.',
      byHand: 'Deputy isn’t set up here to read them, and the contract has no date left to confirm, so you write down what it says.',
    },
    writing: 'Deputy is writing {plan}. You can leave this page.',
    writingMany: plural({ one: 'Deputy is writing one plan. You can leave this page.', other: 'Deputy is writing {count} plans. You can leave this page.' }),
    reading: 'Deputy is checking {plan} against the contract. You can leave this page.',
    all: 'The team and the sponsor read each one as it was approved.',
    newer: 'What was approved stays in force until the newer draft is.',
    readers: 'A plan comes here once {name} approves it.',
    readersAnyone: 'A plan comes here once the project manager approves it.',
  },
  go: {
    failed: 'Have Deputy write it again',
    answer: plural({ one: 'Settle the point', other: 'Settle {count} points' }),
    ask: 'Ask for a second opinion',
    askAlone: 'Check it for gaps',
    askAgain: 'Ask for a new opinion',
    approve: 'Read it and approve',
    write: 'Have Deputy write them',
    writeAlone: 'Start them from the contract',
    /** Beside the orange action, while some aren't written. */
    rest: plural({ one: 'Write the other one', other: 'Write the other {count}' }),
    first: { contract: 'Add the contract', read: 'Have Deputy read the contract', failed: 'Have the contract read again', empty: 'Have the contract read again', check: 'Check what was read', dates: 'Go to the contract’s dates', byHand: 'Go to the contract’s facts', unwritten: 'Go to the contract’s dates' },
  },
  /** Under a plan's name, what it waits for. */
  needs: {
    none: 'Not written yet',
    drafting: 'Deputy is writing it',
    failed: 'Deputy didn’t finish it',
    answer: plural({ one: 'One point to settle', other: '{count} points to settle' }),
    ask: 'No second opinion yet',
    askAgain: 'Changed since its opinion',
    approve: 'Ready to approve',
    empty: 'Nothing confirmed in it yet',
    approveOther: 'Waits for {name}',
    approveAnyone: 'Waits for approval',
    reviewing: 'Deputy is checking it',
  },
  /** An approved plan with a draft after it. */
  draftOf: 'Version {number} is a draft',
  shelf: 'The plans',
  write: {
    one: 'Write {plan}',
    many: plural({ one: 'Write one plan', other: 'Write {count} plans' }),
    again: 'What is written in its draft now is replaced.',
    language: 'Written in',
    languages: { en: 'English', ar: 'Arabic' },
    register: 'Comes from its register',
    go: plural({ one: 'Have Deputy write it', other: 'Have Deputy write them' }),
    alone: plural({ one: 'Start it from the contract', other: 'Start them from the contract' }),
    told: plural({ one: 'Deputy is writing it', other: 'Deputy is writing them' }),
    toldAlone: plural({ one: 'Started from the contract', other: 'Started from the contract' }),
  },
  kickoff: {
    title: 'For the kick-off',
    /** Once it was held: the papers are a record, and nothing asks for them. */
    record: { title: 'Kick-off', held: 'Held on {date}', started: 'The work has started', both: 'Slides and first email', none: 'Not written', written: 'Written for it', notSent: 'Not marked as sent' },
    /** Neither is written before the charter is approved. */
    charter: 'Deputy writes both from the approved charter.',
    outline: 'Outline for the slides',
    email: 'First email to the client',
    none: 'Not written yet',
    waits: 'Waits for the charter',
    drafting: 'Deputy is writing it',
    failed: 'Deputy didn’t finish it',
    drafted: 'Drafted',
    notSent: 'Drafted, not sent',
    sent: 'Sent {date}',
  },
  /** For a member of the team, who reads two of the plans as their registers. */
  registers: { title: 'Kept in their registers', note: 'You see the entries you own or are named in.', none: 'No entry names you yet' },
};
