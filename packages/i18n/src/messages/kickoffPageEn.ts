import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The page of the two papers for the kick-off: the outline for its slides and the first email to the client. How far each is, is worded as Charter and plans words it. */
export const kickoffPageEn = {
  name: 'Kick-off',
  which: { label: 'Which paper', outline: 'Slides', email: 'First email' },
  /** Neither can be written before the charter is approved. */
  needs: { words: 'Deputy writes the slides and the first email from the approved charter. Nobody has approved it yet.', go: 'Open the charter' },
  off: 'Deputy isn’t set up here, so nobody writes these for you.',
  /** Without Deputy they are written elsewhere, and kept here. */
  elsewhere: { words: 'Slides and an email written elsewhere can be kept with the documents.', go: 'Add a file' },
  none: {
    outline: 'What each slide of the first meeting says, from the approved charter.',
    email: 'It introduces the team, proposes the meeting and asks what only the client can settle.',
    go: 'Have it written',
    both: 'Have both written',
    only: { outline: 'Only the slides', email: 'Only the email' },
  },
  drafting: { title: 'Deputy is writing it', body: 'You can leave this page.' },
  failed: { title: 'Deputy didn’t finish writing it', go: 'Have it written again' },
  outline: { body: 'Only the project’s managers see it here. Copy it into your slides.', copy: 'Copy the slides', slide: 'Slide {number}', heading: 'Title of slide {number}', point: 'Slide {number}, point {point}', points: 'What it says', perLine: 'One point on each line, {most} at most.', begin: 'Title', write: 'Write a point', /** Under a slide that holds more than it has room for. */ full: 'Too full for one slide', more: plural({ one: '1 more point', other: '{count} more points' }), less: 'Show less' },
  email: {
    body: 'Almodeer sends nothing. It goes to the client from your own email.',
    opened: 'Send it from your own email, then say so here.',
    byManager: '{name} sends it, from their own email.',
    byAnyone: 'The project manager sends it, from their own email.',
    by: 'By {name}. It stays as the client got it.',
    stays: 'It stays as the client got it.',
    copy: 'Copy the email',
    subject: 'Subject',
    text: 'The message',
  },
  /** Once the kick-off was held: what was written for it, as a record. */
  record: {
    outline: 'These slides were written for the kick-off. Only the project’s managers see them here.',
    email: 'Nobody marked this email as sent.',
    sent: 'Sent on {date} by {name}. It stays as the client got it.',
    sentOn: 'Sent on {date}. It stays as the client got it.',
    slides: 'Change the slides',
    none: { outline: 'No slides were written here for the kick-off.', email: 'No email was written here for the kick-off.', both: 'Nothing was written here for the kick-off.' },
    /** What can still be done after it. */
    minutes: { words: 'What was agreed there can still be kept: its minutes go with the documents.', read: 'What was agreed there can still be kept: Deputy reads the dates and the promises out of its minutes.', go: 'Add its minutes' },
  },
  stands: 'What it stands on',
  check: { title: 'Check {value}', body: 'Neither the confirmed facts nor the charter gives it.' },
  /** Why what was typed isn't kept yet. */
  unfit: { slide: 'A slide needs a title.', email: 'It needs a subject and a message.' },
  edit: { slides: 'The slides', slide: 'Change slide {number}', email: 'Change the email', add: 'Add a slide', up: 'Move up', place: 'Slide {number} of {count}', out: 'Take it out', took: 'Slide {number} was taken out', gone: 'This slide is no longer there.' },
  again: { menu: 'Have it written again', body: 'Deputy writes it anew from the approved charter. What you changed in this one isn’t kept.', go: 'Write it again' },
  /** The language of the paper, and having it written in the other one. */
  language: 'The language it is written in',
  other: {
    en: { title: 'Have it written in English', body: 'Deputy writes it anew in English, from the approved charter. This one isn’t kept.', go: 'Write it in English' },
    ar: { title: 'Have it written in Arabic', body: 'Deputy writes it anew in Arabic, from the approved charter. This one isn’t kept.', go: 'Write it in Arabic' },
  },
  sent: { menu: 'Mark as sent', title: 'Mark the email as sent', body: 'Do this once it has gone from your own email.', after: 'It can’t be changed after that. The open points in it count as raised with the client.' },
  goBack: 'Go back',
  told: { copied: 'Copied', sent: 'Marked as sent', writing: 'Deputy is writing it', writingBoth: 'Deputy is writing both' },
};
