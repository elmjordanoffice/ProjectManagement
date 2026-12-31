import type { Plural } from '../format';

/** The first step of a project: its contract, and the dates that come out of it before anything is filled in (docs/delivery-and-agile.md section 4.2). */
export const firstContractEn = {
  before: 'Its dates come onto this line, each with its clause, before you fill in anything.',
  /** For the one who can't see the line before anything stands on it. */
  empty: 'The months to come, with none of the contract’s dates on them yet.',
  line: { one: '1 date on a line of time: {list}.', other: '{count} dates on a line of time: {list}.' } as Plural,
  lineOne: '{date} {name}',
  sending: 'Sending it: {sent} of {size}',
  sendingBare: 'Sending it',
  reading: 'Finding its dates',
  /** Under the dates: whose words they are, and what comes later. */
  alone: 'They are the contract’s own dates and nothing more, because Deputy isn’t set up here.',
  later: 'Deputy reads the rest once the project starts: who owes what, and what the contract leaves open.',
  none: {
    said: { one: 'Its 1 clause was read, and it gives no day.', other: 'Its {count} clauses were read, and none gives a day.' } as Plural,
    annex: 'The schedule is often in an annex. Without one, you give the start and the finish yourself.',
  },
  hijri: {
    said: { one: 'It names 1, which isn’t converted: a Hijri day can be off by one.', other: 'It names {count}, which aren’t converted: a Hijri day can be off by one.' } as Plural,
    yours: 'You give the start and the finish yourself.',
    title: 'As the contract writes them',
  },
  /** One line for each reason a file can't be read: what to do now. */
  refused: {
    scanned: 'Its pages are pictures, so there are no words in it to read. Ask whoever sent it for the Word or PDF file it was made from.',
    password: 'Save a copy without the password, and choose that one.',
    too_large: 'It is over 50 MB. The Word or PDF file with its text is usually far smaller than a scan.',
    too_many_pages: 'It has more than 600 pages. Choose the contract by itself, and add its annexes after it.',
    unsupported: 'Word (.docx) and PDF can be read. Save an older .doc as .docx first.',
    unreadable: 'It is damaged, or no real Word or PDF file. Ask for another copy.',
    empty: 'There is no text in it at all. Check that it is the right one.',
  },
  /** The line broke while it was sent. */
  lost: 'It is still here, and goes up again by itself once the connection is back. Keep this page open until then.',
  lostAnnex: 'The connection dropped. It goes up again once it is back.',
  failed: 'It couldn’t be kept just now. It is still here, so you can try again.',
  /** In the file's own row, where the page's one large line says why. */
  row: { waiting: 'It goes up after the one before it', refused: 'It can’t be read, so it isn’t kept', lost: 'It waits for the connection', failed: 'It isn’t kept yet' },
  now: 'Try now',
  again: 'Try again',
  /** What a file is, and how long. */
  file: '{kind}, {pages}',
  pages: { one: '1 page', other: '{count} pages' } as Plural,
  /** Where a file is until the project starts, and for how long. */
  kept: 'Only you can open this. It is deleted when you start over, or 14 days after you last opened it.',
};
