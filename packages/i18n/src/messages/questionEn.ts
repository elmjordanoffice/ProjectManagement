import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The contract's open questions in short words, with the answers the contract gives them (`questionWords`). */
export const questionEn = {
  /** Each by what answers it. A question that code can't word is asked in the reading's own words. */
  name: {
    date: 'Which of the two dates holds?',
    rhythm: 'How often is a report owed?',
    file: 'Where is {file}?',
  },
  why: {
    rhythm: 'The contract gives two rhythms.',
    file: 'The contract names it, and it isn’t here.',
    rests: '{percent} of the fee rests on it.',
  },
  answers: {
    two_weekly: 'Every two weeks',
    monthly: 'Monthly',
    keep_both: 'Both',
    yes: 'Yes',
    not_yet: 'Not yet',
  },
  /** What an answer keeps in the project's record. */
  records: {
    date: '{date} ({clause})',
    two_weekly: 'One report every two weeks.',
    monthly: 'One report a month.',
    keep_both: 'Both: a report every two weeks, and one a month.',
    yes: 'Yes.',
    not_yet: 'Not yet.',
  },
  /** What pressing "Record this answer" does. */
  does: {
    date: 'The Schedule keeps {date}, and the other date goes. The answer joins the project’s sources.',
    rhythm: 'The answer is kept with the contract’s other points, for everyone who reads them.',
    yes: 'The answer joins the project’s sources, dated today.',
    not_yet: 'It is kept as asked and not answered yet. The point stays open.',
  },
  record: 'Record this answer',
  recorded: 'Recorded today',
  notYetRecorded: 'Not yet, recorded today',
  /** Who answered it, and what they said: of a settled point, and of one that is open again or has no answer yet. */
  by: '{name}, {date}',
  said: '{by}: {answer}',
  /** Beside a fact whose date gave way to the contract's other one. */
  gaveWay: '{held} holds, answered {date}',
  write: 'Write the answer',
  addFile: 'Add the file',
  field: 'The answer',
  fieldHelp: 'In your words, or in the client’s.',
  /** Why an answer can't be recorded yet. */
  needs: 'Write the answer and say where it comes from.',
  fromClient: { label: 'Where the answer comes from', client: 'The client said it', us: 'We know it' },
  /** The letter that asks the client all of it, in the contract's language. */
  letter: {
    button: 'Message to {name}',
    client: 'The client',
    buttonAnyone: 'Message to the client',
    subject: plural({ one: 'One question from the contract', other: '{count} questions from the contract' }),
    greeting: 'Hello {name},',
    greetingAnyone: 'Hello,',
    intro: plural({ one: 'One point in the contract is still open, and only your side can settle it.', other: '{count} points in the contract are still open, and only your side can settle them.' }),
    date: '{task}: is it {first} ({firstClause}) or {second} ({secondClause})?',
    rhythm: 'Reports: the contract asks for one every two weeks ({twoWeekly}) and one a month ({monthly}). Are these two reports, or one?',
    file: '{file}: the contract names it, and we don’t have a copy. Could you send it?',
    end: 'A short written answer to each is enough.',
    thanks: 'Thank you,',
  },
};
