import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** Documents, their upload, what Deputy read in them and its review, in English. `readingAr.ts` has exactly the same shape; `en.ts` spreads it in, so its keys are the messages' own. */
export const readingEn = {
  documents: {
    intro: 'The contract and other files, and the facts read from them.',
    add: 'Add a document',
    downloadFailed: 'The file didn’t download. Try again.',
    failedBody: 'Something went wrong while its words were taken out. The file itself is kept. Add it again, and if that fails too, ask whoever sent it for another copy.',
    refusals: {
      scanned: 'This file is pictures of pages, so its words can’t be read. Ask the sender for the Word or PDF file it was printed from.',
      password: 'The file is protected by a password. Remove the password and add it again.',
      too_large: 'The file is larger than 50 MB.',
      too_many_pages: 'The file has more than 600 pages.',
      unsupported: 'Only PDF and Word (.docx) files can be read.',
      unreadable: 'The file is damaged, or it isn’t a valid PDF or Word file.',
      empty: 'The file has no text in it.',
    },
    scannedPages: plural({ one: 'Page {pages} is an image without text.', other: 'Pages {pages} are images without text.' }),
  },
  upload: {
    noFile: 'Choose a file first.',
    tooLarge: 'The file is larger than 50 MB.',
    unsupported: 'Only PDF and Word (.docx) files can be added. Save older .doc files as .docx first.',
    duplicate: 'This file is already in the project.',
    failed: 'The file wasn’t added. Check your connection and try again.',
  },
  reading: {
    notConfigured: 'Deputy isn’t set up here, so it can’t read the files.',
    errors: {
      unavailable: 'Deputy couldn’t be reached for too long. Try again in a few minutes.',
      not_configured: 'Deputy isn’t set up here any more.',
      day_done: 'Deputy has done all it may do for your organisation today. Ask it again tomorrow.',
      refused: 'Deputy couldn’t read these files. Check that they are the right ones.',
      truncated: 'The files were too long to be read in one go. Try once more.',
      invalid_output: 'What came back couldn’t be checked, so it wasn’t kept. Try again.',
      document_not_ready: 'A file changed while it was being read. Try again.',
      recording_missing: 'Deputy’s answers on this copy are samples written by hand, and there are none for this contract.',
      other: 'Something went wrong while reading. Try again.',
    },
  },
  review: {
    rejectReasons: {
      not_in_contract: 'The documents don’t say this',
      wrong_reading: 'It’s read wrongly',
      duplicate: 'It repeats another fact',
      not_relevant: 'It doesn’t matter for this project',
    },
    notStated: 'Not stated',
    yes: 'Yes',
    no: 'No',
    invalidDate: 'Enter a real date as year-month-day, for example 2027-06-15.',
    invalidNumber: 'Enter a number, 0 or more, or leave it empty.',
    invalidPercent: 'Enter a share from 0 to 100, or leave it empty.',
    required: 'This can’t be empty.',
    currencyHelp: 'A three-letter code, such as SAR.',
    invalidCurrency: 'Enter a three-letter currency code, such as SAR.',
  },
  itemFields: {
    scope: { statement: 'What it covers', boundary: 'Included or excluded' },
    deliverable: { title: 'Deliverable', description: 'What it must contain', dueDate: 'Due date', dueRule: 'When it’s due, in words' },
    acceptance_criterion: { deliverable: 'Applies to', criterion: 'What must be true', measurable: 'Can be checked without judgement' },
    milestone: { title: 'Milestone', date: 'Date', dateRule: 'When, in words' },
    payment_term: { trigger: 'Due when', amount: 'Amount', currency: 'Currency', percentage: 'Share of the fee (%)', daysToPay: 'Days to pay' },
    penalty: {
      kind: 'Kind',
      trigger: 'Applies when',
      ratePercent: 'Rate (%)',
      ratePer: 'Rate applies',
      rateBase: 'Share of',
      capPercent: 'Cap (%)',
      capAmount: 'Cap amount',
      currency: 'Currency',
    },
    obligation: { owedBy: 'Owed by', kind: 'Kind', description: 'What must be done', dueRule: 'When', recurrence: 'How often', noticeDays: 'Notice or response period (days)' },
    party: { name: 'Name', side: 'Side' },
    agreement: { subject: 'What it is for', startDate: 'Starts on', startRule: 'Starts when', finishDate: 'Work complete by', finishRule: 'Work complete when' },
  },
  itemValues: {
    boundary: { included: 'Included', excluded: 'Excluded' },
    owedBy: { client: 'Client', supplier: 'Supplier', both: 'Both sides', other: 'Someone else' },
    obligationKind: { report: 'Report', notice: 'Notice', approval: 'Approval', provide: 'Provide something', confidentiality: 'Confidentiality', other: 'Other' },
    penaltyKind: { delay: 'Delay', performance: 'Performance', other: 'Other' },
    ratePer: { day: 'Per day', week: 'Per week', month: 'Per month', occurrence: 'Per occurrence' },
    side: { client: 'The client', supplier: 'The supplier', other: 'Another party' },
    days: plural({ one: '1 day', other: '{count} days' }),
  },
  findings: {
    kinds: { gap: 'Gap', contradiction: 'Contradiction', ambiguity: 'Unclear wording' },
    severity: { high: 'High', medium: 'Medium', low: 'Low' },
  },
};
