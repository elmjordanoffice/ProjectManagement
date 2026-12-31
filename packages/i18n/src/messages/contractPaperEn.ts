import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The contract as it was signed, with what was read from it beside its clauses (docs/ui/pages/paper.md section 6). The clauses' own words are the contract's and never stand here. */
export const contractPaperEn = {
  state: {
    confirmed: plural({ one: '1 confirmed', other: '{count} confirmed' }),
    toCheck: plural({ one: '1 to check', other: '{count} to check' }),
    toSettle: plural({ one: '1 to settle', other: '{count} to settle' }),
    settled: plural({ one: '1 settled', other: '{count} settled' }),
    reading: 'Deputy is reading it',
    notRead: 'Not read yet',
    preparing: 'Getting its words',
    refused: 'It can’t be read',
  },
  go: {
    check: plural({ one: 'Check the last fact', other: 'Check {count} facts' }),
    settle: plural({ one: 'Settle the last thing', other: 'Settle {count} things' }),
  },
  done: 'Nothing left to settle',
  page: 'Page {page}',
  clauses: { label: 'Clauses', count: plural({ one: '1 clause', other: '{count} clauses' }) },
  parts: { label: 'Parts', count: plural({ one: '1 part', other: '{count} parts' }) },
  find: { contract: 'Find in the contract', other: 'Find in this file' },
  menu: { pdf: 'Open the original PDF', word: 'Open the original Word file', hide: 'Hide what was read', show: 'Show what was read', facts: 'See every fact' },
  textOnly: 'This is the file’s text. Its layout and pictures are in the original.',
  arriving: 'Deputy is reading it. What it finds comes here, each fact beside its words.',

  /** One line beside a clause. What a fact is worth stands first, what it is after it. */
  line: {
    in: 'In the scope',
    out: 'Outside the scope',
    noDate: 'No date',
    noDateFor: plural({ one: 'for 1 deliverable', other: 'for {count} deliverables' }),
    condition: 'A condition of acceptance',
    silence: 'No answer means accepted',
    instalments: plural({ one: '1 instalment', other: '{count} instalments' }),
    pays: 'to pay an invoice',
    late: { day: '{rate} a day', week: '{rate} a week', month: '{rate} a month', occurrence: '{rate} each time' },
    ofFee: 'of the fee, if it is late',
    capOfFee: 'of the fee',
    atMost: 'At most {cap}',
    fee: 'the fee',
    feeOpen: 'nobody has confirmed it',
    more: plural({ one: 'and 1 more', other: 'and {count} more' }),
    client: 'the client',
    supplier: 'the supplier',
  },
  /** For someone who hears the line. */
  heard: { open: 'to settle', check: 'to check' },

  point: {
    dates: '{first} or {second}?',
    rhythm: 'Every two weeks or monthly?',
    file: '{file} never arrived',
    twoDates: '{here} here, {other} in {place}.',
    /** Beside the ways to answer. */
    more: 'More ways to settle it',
    /** The letter that asks this one point. {name} is a person of the client. */
    ask: { which: 'Ask {name} which', file: 'Ask {name} for it', any: 'Ask {name}', anyone: 'Ask the client' },
    decide: 'Make it a decision',
    aside: 'Set it aside',
    asideTitle: 'Why set it aside?',
    asideHelp: 'It stops being asked on every page. It can be opened again.',
    asideDo: 'Set it aside',
    asideDone: 'Set aside',
    settled: 'Settled',
    openAgain: 'Open it again',
  },

  fact: {
    from: 'From clause {clause}',
    fromWords: 'From these words',
    opens: '{words}, open what was read from it',
    used: 'Used in {page}',
    confirmed: 'Confirmed on {date}',
    changed: 'Changed and confirmed on {date}',
    was: 'Deputy read: {values}',
    answer: 'It comes from an answer.',
    owes: { client: 'They owe it', supplier: 'We owe it', both: 'Both owe it', other: 'Another party owes it' },
    look: { date_not_in_quote: 'Its date isn’t in these words. Look at both before you confirm it.', number_not_in_quote: 'Its number isn’t in these words. Look at both before you confirm it.', date_two_ways: 'Its date can be read two ways.' },
    confirm: 'Confirm',
    confirmAll: plural({ one: 'Confirm it', other: 'Confirm these {count}' }),
    change: 'Change it',
    not: 'It isn’t in the contract',
    notFile: 'It isn’t in the file',
    feeWhy: 'No payment request can be made until then.',
    feeGo: 'Confirm it in Contract',
  },
  change: { title: 'Change the fact', keeps: 'The contract’s own words stay beside it, and so does what Deputy read.', why: 'Why?', whyHelp: 'You can leave it empty. It is kept with the fact.', save: 'Save' },
  leave: { title: 'Leave this fact out?', keeps: 'Nothing is planned from it. It is kept with your reason, and it can be brought back.', reason: 'What is wrong with it', needs: 'Choose what is wrong with it.', do: 'Leave it out' },
  told: { confirmed: 'Confirmed', changed: 'Changed and confirmed', leftOut: 'Left out' },
  elsewhere: 'Someone else changed this. It now shows as it is.',

  notShared: { title: 'Its words aren’t shared with you', ask: '{name} decides who can read it.', askAnyone: 'The project manager decides who can read it.' },
  refused: { title: 'Its words can’t be read', failed: 'It couldn’t be opened', other: 'Add another copy', needs: 'Say what it is first.' },
};
