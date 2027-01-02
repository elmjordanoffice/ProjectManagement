import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The page of a paper that goes out (docs/ui/pages/paper.md, "What the papers share"). What stands on its sheet is `outgoingDoc`. */
export const outgoingPageEn = {
  steps: { label: 'How far it has come', prepared: 'Prepared', approve: 'Approve', approved: 'Approved', send: 'Send', sent: 'Sent', payment: 'Payment', paid: 'Paid' },
  /** Today, in the place of a day: "Approved today". */
  today: { approved: 'Approved today', sent: 'Sent today', paid: 'Paid today' },
  /** What came of it. A signed one is said as Documents says it. */
  came: { paid: 'Paid {date}', declined: 'Declined {date}', withdrawn: 'Withdrawn {date}' },
  go: { approve: 'Approve the request', approving: 'Approving', waits: '{name} approves it', waitsAnyone: 'The project manager approves it' },
  /** Under the title on the sheet, in the document's own language. */
  for: 'For {client}',
  told: { approved: 'Approved. It can’t change now.', reopened: 'It’s a draft again', again: 'Worked out again from the contract', saved: 'Saved', out: 'Taken out', cancelled: 'Cancelled', sent: 'Marked as sent {date}', due: 'Payment is due {date}', paid: 'Paid', corrected: 'The day is corrected', undone: 'Undone' },
  /** A request for word is approved and marked as sent where it was prepared. */
  inNotHeard: 'Open it in {page}',
  menu: { again: 'Work it out again', name: 'Change its line in Documents', cancel: 'Cancel the request', reopen: 'Reopen it', invoice: 'Correct the day the invoice arrived', paid: 'Correct the day it was paid' },
  /** Beside the draft. */
  note: {
    from: 'Worked out from the facts you confirmed',
    changed: { title: 'The contract’s facts changed', body: 'This part was written before that.', go: 'Work it out again' },
    gone: { title: 'This is no longer a confirmed fact', body: 'Confirm it again before you approve the request.', go: 'See the facts' },
    renamed: { title: 'The milestone has another name now', body: 'The plan calls it “{name}”.', go: 'Use that name' },
    two: { title: 'The contract gives two sums', body: 'Which one does the request ask for?', percentage: '{percent} of the fee', amount: 'The sum in the clause', waits: '{name} chooses', waitsAnyone: 'The project manager chooses', uses: 'Asks for {sum}' },
    /** Over what the project manager wrote of the day a payment was released. */
    kept: 'Only the managers read this',
    add: 'Add a note',
    own: { change: 'Change it', out: 'Take it out' },
    field: 'A note to the client',
    keep: 'Save the note',
  },
  /** After approval. */
  give: {
    title: 'Give it to the client',
    fixed: 'It can’t change now, unless it is reopened.',
    download: 'Download',
    copy: 'Copy the words',
    copied: 'Words copied',
    downloadTitle: 'Download the request',
    today: 'Mark as sent today',
    on: 'Mark as sent {date}',
    /** Who reads it here in any case, before the roles it is given to. */
    readsAlways: ['Everyone at the client', 'the managers'],
    reads: '{who} read it here once it is marked as sent.',
    readsToo: { sponsor: 'the sponsor', team: 'the team', observer: 'the observers' },
    /** Once it is sent. */
    readNow: '{who} read it here.',
    more: 'Add readers',
    how: 'Another day, or more readers',
    waits: '{name} marks it as sent.',
    waitsAnyone: 'The project manager marks it as sent.',
    /** It was approved, and something under it has changed since. */
    stale: { title: 'It can’t go out as it is', body: 'The contract’s facts changed after you approved it. Reopen it, and work it out again.', bodyOther: 'The contract’s facts changed after it was approved.', go: 'Reopen it' },
  },
  how: {
    title: 'How it was sent',
    on: 'Sent on',
    today: 'Today, {date}',
    approvedToday: 'It was approved today, so it can’t have gone earlier.',
    first: 'the day it was approved',
    readers: 'Who else reads it in Almodeer',
    readersNote: 'The managers always can, and everyone at the client once it is sent.',
    keep: 'Save',
    early: 'It was approved on {date}, so it can’t have gone earlier.',
  },
  day: { today: 'Today', yesterday: 'Yesterday', other: 'Another date', choose: 'Choose the day first', save: 'Save the day' },
  /** After it was sent. */
  has: {
    title: 'The client has it',
    sent: 'Sent {date}. This copy never changes.',
    sentToday: 'Sent today. This copy never changes.',
    signed: 'Open the signed copy',
  },
  invoice: {
    title: plural({ one: '1 day to pay', other: '{count} days to pay' }),
    titleWorking: plural({ one: '1 working day to pay', other: '{count} working days to pay' }),
    body: 'They start the day the client receives your invoice.',
    go: 'The invoice arrived',
    ask: 'When did the client receive it?',
  },
  due: {
    title: 'Payment is due {date}',
    late: plural({ one: 'Payment is 1 day late', other: 'Payment is {count} days late' }),
    lateBody: 'It was due {date}.',
    from: plural({ one: '1 day after {date}, when the client received the invoice.', other: '{count} days after {date}, when the client received the invoice.' }),
    fromWorking: plural({ one: '1 working day after {date}, when the client received the invoice.', other: '{count} working days after {date}, when the client received the invoice.' }),
    dayOff: '{date} isn’t a working day. It still counts: the payment is late from {after}.',
    go: 'It was paid',
    ask: 'When was it paid?',
    early: 'It was sent on {date}, so it can’t have been paid earlier.',
    /** The line from the invoice to the day it is due, for someone who can't see it. */
    said: 'The invoice arrived {from}. Payment is due {to}.',
    today: 'Today',
  },
  paid: { title: 'Paid {date}', was: 'It was due {date}.' },
  cancelled: { title: 'This request was cancelled', body: 'It stays in Documents. Nothing takes its place by itself.', replaced: 'It stays in Documents. Payment request {number} took its place.', open: 'Open payment request {number}' },
  /** An accepted delivery, or a day given by hand, whose payment nothing asks for. */
  none: { draft: 'Draft the payment request', again: 'Draft a new payment request', why: 'No payment request is drafted: {reason}', drafted: 'The payment request is drafted' },
  name: { title: 'Change its line in Documents', label: 'What it asks for payment of', help: 'It stands under “{name}” for everyone who reads the request here.', save: 'Save the line', first: 'Write the line first' },
  cancel: { title: 'Cancel this request?', body: 'It stays in Documents as cancelled, and it can’t be brought back. A new one is made only when you ask for it.', go: 'Cancel the request', keep: 'Keep it' },
  read: 'The language of the request',
  /** Each language by its own name, on a page in either. */
  languages: { en: 'English', ar: 'العربية' },
};
