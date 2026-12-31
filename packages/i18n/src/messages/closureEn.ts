import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The closure pack, handover and acceptance (docs/closure-and-portfolio.md sections 3, 4 and 14), in English.
 * `closureAr.ts` has exactly the same shape. Code fills every date, name, amount and count; a line about a
 * person names them after a colon or a middle dot, never as the subject of a verb.
 */
export const closureEn = {
  title: 'Closure pack',
  packTitle: 'Closure pack {k} to {party}',
  packShort: 'Closure pack {k}',
  question: 'Is the handover ready?',
  phrases: {
    items: plural({ one: '1 item', other: '{count} items' }),
    flags: plural({ one: '1 flag', other: '{count} flags' }),
    milestones: plural({ one: '1 milestone', other: '{count} milestones' }),
    opens: plural({ one: 'opened once', other: 'opened {count} times' }),
  },
  noItems: 'no items',
  card: {
    none: 'No closure pack yet. It is what {party} receives at the end: what was delivered and accepted, the files handed over, and a certificate to sign.',
    noParty: 'No party is owed a milestone on this project, so there is no one to hand over to.',
    prepare: 'Prepare the closure pack',
    open: 'Open the closure pack',
    openAll: 'Open the closure packs',
    failed: 'The closure pack couldn’t load.',
    loading: 'Loading the closure pack',
  },
  /** Each pack's answer first (section 3.2). */
  sentence: {
    draft: '{items} and {milestones} for {party}; {flags} to settle before approval.',
    draftReady: '{items} and {milestones} for {party}; ready for approval.',
    approved: 'Approved on {date}; export it or make a link, give it to them, then mark it as given.',
    sent: 'Given on {date}; an answer is asked by {due}.',
    accepted: 'Accepted in Almodeer on {date} · {name}.',
    signed: 'Signed on {date}; the signed copy is in the archive.',
    signedNoCopy: 'Signed on {date}; attach the signed copy.',
    returned: 'Returned on {date} · {party}: {reason}',
    cancelled: 'Cancelled. Nothing in it reached {party}.',
    /** A draft with no item and no milestone done: nothing to approve yet. */
    nothingYet: plural({ one: 'Nothing to hand over yet: no item, and its 1 milestone is not done.', other: 'Nothing to hand over yet: no item, and none of the {count} milestones is done.' }),
    /** A draft with no item while some of its milestones are done: {count} done of {total}. */
    noItemYet: plural({ one: 'No item to hand over yet; 1 of the {total} milestones is done.', other: 'No item to hand over yet; {count} of the {total} milestones are done.' }),
    noItemAllDone: plural({ one: 'No item to hand over yet; its milestone is done.', other: 'No item to hand over yet; its {count} milestones are done.' }),
    /** The party's own representative reads who handed it over and when to answer. */
    toParty: '{org} handed this over on {date}; please answer by {due}.',
  },
  states: { draft: 'Draft', approved: 'Approved', sent: 'Given', accepted: 'Accepted', signed: 'Signed', returned: 'Returned', cancelled: 'Cancelled' },
  /** A given pack's state as its party's own representative reads it. */
  awaitingYou: 'Awaiting your answer',
  list: {
    question: 'What does each party receive at the end?',
    sentence: plural({ one: '1 closure pack.', other: '{count} closure packs.' }),
    /** The list's answer: each pack with where it stands, "1 closure pack: given to Qamar Health Cluster, no answer yet." */
    counted: plural({ one: '1 closure pack', other: '{count} closure packs' }),
    summary: '{packs}: {states}.',
    /** For anyone but the managers, who is given only the packs shared with them: it says nothing of the project's own. */
    noneShared: 'No closure pack has been shared with you yet.',
    states: {
      draft: 'a draft for {party}',
      approved: 'approved for {party}, not given yet',
      sent: 'given to {party}, no answer yet',
      accepted: 'accepted by {party}',
      signed: 'signed by {party}',
      returned: 'returned by {party}',
      cancelled: 'cancelled, for {party}',
    },
    party: 'To {party}',
    prepareFor: 'Prepare a pack for {party}',
  },
  items: {
    groups: { sources: 'Sources', files: 'Files', plans: 'Plan versions', outgoing: 'Documents sent', task_files: 'Files on tasks' },
    version: 'Version {k} of {n}',
    empty: 'Nothing in the archive is ready to hand over yet. Files appear here once they are in Documents.',
  },
  document: {
    heading: 'Handover and acceptance',
    from: 'From {org} to {party}',
    agreement: 'Under {agreement}',
    /** H1 as Deputy reads it in its recorded evaluation; the document shows `packNumbered`. */
    numbered: 'Pack {k} · {date}',
    packNumbered: 'Closure pack {k} · {date}',
    preparedBy: 'Prepared by {name}',
    sections: {
      summary: 'Summary',
      delivered: 'Delivered and accepted',
      handed: 'Handed over',
      payments: 'Payments requested',
      open: 'Still open',
      certificate: 'Certificate of handover and acceptance',
    },
    due: 'Due {date}',
    dueUnder: 'Due {date} ({clause})',
    done: 'Done on {date}',
    /** Done, with no day recorded: none is made up. */
    doneNoDate: 'Done',
    notDone: 'Not done yet.',
    acceptance: {
      app: 'Accepted in Almodeer on {date} · {name}',
      recorded: 'Accepted on {date}; recorded by {name}',
      deemed: 'Counted as accepted under {clause} on {date}',
      delivered: 'Delivered on {date}; no acceptance recorded.',
      none: 'No acceptance recorded.',
    },
    /** The same as its party reads it, on the page and in its files: whether something is recorded with us is said to the managers alone. */
    shown: {
      delivered: 'Delivered on {date}',
      deliveredNoDate: 'Delivered',
      notDelivered: 'Not delivered yet',
      accepted: 'Accepted on {date}',
      acceptedBy: 'Accepted on {date} by {name}',
      request: 'Payment request {n}',
    },
    /** How far from its day a milestone was delivered. */
    gap: {
      after: plural({ one: '1 day after {of}', other: '{count} days after {of}' }),
      before: plural({ one: '1 day before {of}', other: '{count} days before {of}' }),
      on: 'on {of}',
      contract: 'its contract date',
      own: 'its date',
    },
    /** What its files are for, in this order. */
    groups: { use: 'To use', signed: 'Agreed and signed', billed: 'Payment requests', sent: 'Reports and letters' },
    itemLine: '{name} ({kind}), {lifecycle} on {date}',
    itemVersion: 'Version {k} of {n}',
    payment: '{instalment}: {amount}, sent on {date}',
    paymentNumber: 'Payment request {n}',
    paid: 'Paid on {date}',
    notPaid: 'No payment recorded.',
    nothingOpen: 'Nothing is still open between {party} and us.',
    noPayments: 'No payment request was sent to {party}.',
    openLine: { commitment: '{text}, due {date}', change: '{text}, sent on {date}; no outcome yet', duty: '{text}, by {date}', entry: '{text}' },
    certificate: '{party} accepts what is handed over in this pack, except as noted below.',
    answerBy: 'Please answer by {due}.',
    exceptions: 'Exceptions',
    forParty: 'For {party}',
    name: 'Name',
    role: 'Role',
    signature: 'Signature',
    date: 'Date',
    /** On a certificate that was answered. */
    accepted: 'Accepted',
    signedOff: { app: '{date}', paper: 'on paper, {date}' },
    noExceptions: 'none',
    handedFor: 'Handed over for {org}',
  },
  letter: {
    code: 'This pack sets out what was delivered to {party} by {org} under {agreement}, the acceptance recorded for each milestone, and the files handed over. Please review it, sign the certificate at the end and return it by {date}.',
    codeNoAgreement: 'This pack sets out what was delivered to {party} by {org}, the acceptance recorded for each milestone, and the files handed over. Please review it, sign the certificate at the end and return it by {date}.',
  },
  package: {
    fileName: 'Handover and acceptance',
    forParty: 'For {party}',
    index: 'Index',
    columns: { number: 'No.', title: 'Item', kind: 'Kind', version: 'Version', lifecycle: 'Lifecycle', date: 'Date', identity: 'Identity', sha256: 'SHA-256 in the package', path: 'Path in the package' },
  },
  link: {
    history: 'Link made by {name} on {date}, expires {expires}; {opens}, last on {last}.',
    historyUnopened: 'Link made by {name} on {date}, expires {expires}; not opened yet.',
  },
  answer: {
    archived: 'This project is archived. An answer can be recorded once it is restored.',
  },
  errors: {
    packLive: 'A closure pack to {party} is still open. Finish it before preparing another.',
    notOwed: 'No milestone is owed to {party}, so there is nothing to hand over to it.',
    reasonNeeded: 'Say what should change.',
    shareRefused: 'Someone ticked can’t read everything the pack holds.',
    alreadyAnswered: 'It was answered already.',
    unknownItem: 'Something picked is no longer in the project, or isn’t offered to this party any more. The list shows what can go in now.',
    generic: 'That didn’t work. Try again.',
  },
  archive: {
    awaiting: 'Closure pack {k} was given to {party} on {date} and has no answer yet. Once the project is archived, recording one needs it restored.',
  },
  kinds: {
    source: 'Source',
    plan: 'Plan version',
    outgoing: 'Document sent',
    task_file: 'File on a task',
    /** A document sent, by its kind, as a page shows it beside its name. */
    sent: { payment_request: 'Payment request', change_request: 'Change request', report: 'Report', word_request: 'Request for word', minutes: 'Minutes' },
  },
  /** "Since you last looked" (Phase 5's join; section 4.8): the party's answer to a pack, for the managers and, when it was shared with them, the sponsor. */
  since: {
    accepted: 'Handover accepted in Almodeer: {title}',
    signed: 'Handover signed on paper: {title}',
    returned: 'Returned with comments: {title}',
  },
};
