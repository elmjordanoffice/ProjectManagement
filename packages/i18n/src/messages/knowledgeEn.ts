/**
 * Knowledge, in English (docs/knowledge-and-archive.md sections 3, 13 to 15 and 24.2): the
 * organisation's lessons, the Library, lessons offered to a project with why, a lesson's cost or
 * saving and who may learn from it, and the words code writes for the moments that draft a lesson.
 * `knowledgeAr.ts` has exactly the same shape. Code fills every name, count, amount and date.
 */
import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

export const knowledgeEn = {
  title: 'Knowledge',
  guestsOnly: 'Knowledge is for members of the organisation.',
  loadError: 'Knowledge could not be loaded.',
  phrases: {
    lessons: plural({ one: '1 lesson', other: '{count} lessons' }),
    projects: plural({ one: '1 project', other: '{count} projects' }),
    guides: plural({ one: '1 guide', other: '{count} guides' }),
    terms: plural({ one: '1 term', other: '{count} terms' }),
    contacts: plural({ one: '1 contact', other: '{count} contacts' }),
    questions: plural({ one: '1 client question', other: '{count} client questions' }),
    templateFiles: plural({ one: '1 template file', other: '{count} template files' }),
  },

  lessons: {
    /** Shared with the whole organisation: a project may hold more, which it keeps to itself. */
    sentence: '{lessons} shared from {projects}; {recent} added in the last 30 days.',
    /** The same, with no lesson added in the last 30 days. */
    sentenceNoneRecent: '{lessons} shared from {projects}; none added in the last 30 days.',
    none: 'No lesson shared with the organisation yet.',
    bars: {
      title: 'Most were recorded in the management stage {stage}.',
      /** The largest, without being more than half. */
      more: 'More in the management stage {stage} than in any other.',
      /** Two or three stages share the largest number; {stage} names them all. */
      tied: 'More in the management stages {stage} than in any other, the same number in each.',
      even: 'The same number in every stage.',
      bar: '{stage}: {count}',
      text: 'Lessons by the management stage they were recorded in: {parts}.',
      partsJoin: '; ',
    },
    from: 'From {project}',
    recorded: 'Recorded on {date}, in the management stage {stage}',
    orgCopy: 'The organisation reads this lesson without the name of who wrote it, the people named in it, or its sources.',
  },

  costOrSaving: {
    label: 'Cost or saving',
    kinds: { none: 'None', cost: 'Cost', saving: 'Saving' },
    amount: 'Amount',
    how: 'How it was worked out',
    howHint: 'Up to 200 characters.',
    line: { cost: 'Cost: {amount}', saving: 'Saving: {amount}' },
    withHow: '{line}, {how}',
    typedOnly: 'Typed by a manager. Deputy never fills it.',
    invalid: 'Type an amount above nought.',
  },

  tags: { label: 'Tags', hint: 'Up to 10, separated by commas.' },

  scope: {
    question: 'Who may learn from it?',
    organisation: 'The whole organisation',
    project: 'This project only',
    organisationLine: 'Every member of the organisation reads it in Knowledge, without the name of who wrote it, the people named in it, or its sources.',
    projectLine: 'It stays in this project, for a lesson that is confidential, such as one about margin.',
    preview: 'What the organisation will read',
    shared: 'Shared with the organisation',
    kept: 'This project only',
    change: 'Change who may learn from it',
    confirm: 'Confirm the lesson',
  },

  offers: {
    view: 'From other projects',
    sentence: plural({
      zero: 'No lesson from other projects fits this one yet.',
      one: '1 lesson from other projects may help here.',
      other: '{count} lessons from other projects may help here.',
    }),
    /** After the sentence, once some of the offers are answered: how many are still to answer. */
    open: plural({
      zero: 'Each one is answered.',
      one: '1 is not answered yet.',
      other: '{count} are not answered yet.',
    }),
    card: 'From earlier projects: a lesson from {project} may help.',
    nextTime: 'Next time: {text}',
    why: {
      client: 'Same client, {client}.',
      term: {
        risk: 'Mentions {term}, like the risk “{title}”.',
        assumption: 'Mentions {term}, like the assumption “{title}”.',
        issue: 'Mentions {term}, like the issue “{title}”.',
        dependency: 'Mentions {term}, like the dependency “{title}”.',
        lesson: 'Mentions {term}, like the lesson “{title}”.',
        benefit: 'Mentions {term}, like the benefit “{title}”.',
        deliverable: 'Mentions {term}, like the deliverable “{title}”.',
        task: 'Mentions {term}, like the task “{title}”.',
      },
      approach: 'Ran the same way: {approach}.',
    },
    answers: { useful: 'Useful', not_relevant: 'Not for this project', made_risk: 'Make it a risk' },
    answered: { useful: 'Marked useful', not_relevant: 'Not for this project', made_risk: 'Made a draft risk' },
    unanswered: 'Not answered yet',
    madeRisk: 'A draft risk was made from the lesson. Confirm it in Risks and issues.',
    earlierLearned: 'Earlier projects learned: {title}',
    fromLesson: 'From an earlier project’s lesson',
    openLesson: 'Open the lesson',
    openRisk: 'Open the risk',
    answerError: 'The answer could not be saved.',
  },

  moments: {
    missedDate: '{milestone} was due on {date} ({clause}) and was not delivered by then.',
    missedDateNoClause: '{milestone} was due on {date} and was not delivered by then.',
    missedDuty: '{duty} was due on {date} ({clause}) and was not marked done by then.',
    missedDutyNoClause: '{duty} was due on {date} and was not marked done by then.',
    slipMoved: '{task} moved from {old} to {new}: {reason}',
    slipKept: '{task} slipped past {old}: {reason}',
    changeSigned: 'CR-{number}, {title}, was signed on {date}.',
    closeNotes: plural({
      one: '1 “What held us back” note has not become anything yet. Make it a lesson?',
      other: '{count} “What held us back” notes have not become anything yet. Make each a lesson?',
    }),
    madeLesson: 'Made a draft lesson',
  },

  library: {
    sentence: '{guides}, {terms}, {contacts}, {questions} and {files}; {due} due for a check.',
    /** The same, with one due for a check. */
    sentenceOneDue: '{guides}, {terms}, {contacts}, {questions} and {files}; 1 due for a check.',
    noneDue: '{guides}, {terms}, {contacts}, {questions} and {files}; none due for a check.',
    empty: 'Nothing in the Library yet.',
    kinds: { guide: 'Guides', term: 'Terms', contact: 'Contacts', client_question: 'Client questions', template_file: 'Template files' },
    kind: { guide: 'Guide', term: 'Term', contact: 'Contact', client_question: 'Client question', template_file: 'Template file' },
    tileDue: plural({ one: '1 due for a check', other: '{count} due for a check' }),
    addKind: { guide: 'Add a guide', term: 'Add a term', contact: 'Add a contact', client_question: 'Add a client question', template_file: 'Add a template file' },
    fields: {
      askAbout: 'Ask them about',
      askAboutHint: 'What they can help with, not what you think of them.',
      file: 'File',
    },
    reviewLine: 'Review on {date}',
    /** Its review date has passed. */
    dueSince: 'Due for a check since {date}',
    shownOf: 'Showing {shown} of {count}',
  },

  nav: { knowledge: 'Knowledge' },
};
