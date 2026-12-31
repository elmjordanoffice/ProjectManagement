/**
 * Knowledge, in English (docs/knowledge-and-archive.md sections 3, 13 to 15 and 24.2): the
 * organisation's lessons, the Library, lessons offered to a project with why, a lesson's cost or
 * saving and who may learn from it, and the words code writes for the moments that draft a lesson.
 * `knowledgeAr.ts` has exactly the same shape. Code fills every name, count, amount and date.
 */

export const knowledgeEn = {
  title: 'Knowledge',
  guestsOnly: 'Knowledge is for members of the organisation.',

  lessons: {
    recorded: 'Recorded on {date}, in the management stage {stage}',
  },

  costOrSaving: {
    label: 'Cost or saving',
    kinds: { none: 'None', cost: 'Cost', saving: 'Saving' },
    amount: 'Amount',
    how: 'How it was worked out',
    howHint: 'Up to 200 characters.',
    line: { cost: 'Cost: {amount}', saving: 'Saving: {amount}' },
    /** Over the sum, where it stands under a heading of its own. */
    over: { cost: 'Cost', saving: 'Saving' },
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
    shared: 'Shared with the organisation',
    kept: 'This project only',
    confirm: 'Confirm the lesson',
  },

  offers: {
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
    answered: { useful: 'Kept for this project', not_relevant: 'Not for this project', made_risk: 'Made a draft risk' },
    openRisk: 'Open the risk',
  },

  moments: {
    missedDate: '{milestone} was due on {date} ({clause}) and was not delivered by then.',
    missedDateNoClause: '{milestone} was due on {date} and was not delivered by then.',
    missedDuty: '{duty} was due on {date} ({clause}) and was not marked done by then.',
    missedDutyNoClause: '{duty} was due on {date} and was not marked done by then.',
    slipMoved: '{task} moved from {old} to {new}: {reason}',
    slipKept: '{task} slipped past {old}: {reason}',
    changeSigned: 'CR-{number}, {title}, was signed on {date}.',
  },

  library: {
    kinds: { guide: 'Guides', term: 'Terms', contact: 'Contacts', client_question: 'Client questions', template_file: 'Template files' },
    kind: { guide: 'Guide', term: 'Term', contact: 'Contact', client_question: 'Client question', template_file: 'Template file' },
    addKind: { guide: 'Add a guide', term: 'Add a term', contact: 'Add a contact', client_question: 'Add a client question', template_file: 'Add a template file' },
    fields: {
      file: 'File',
    },
    shownOf: 'Showing {shown} of {count}',
  },

  nav: { knowledge: 'Knowledge' },
};
