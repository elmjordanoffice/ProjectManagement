import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The archive (docs/knowledge-and-archive.md sections 3 to 12 and 24.2), in English: Plan → Documents
 * as the archive, a file's page, adding a file, the archive check, archiving and restoring, the export,
 * and keeping and deleting archived projects. `archiveAr.ts` has exactly the same shape. Code fills every
 * count, date and name; a count that can be nought has a sentence of its own.
 */
export const archiveEn = {
  phrases: {
    files: plural({ one: '1 file', other: '{count} files' }),
    versions: plural({ one: '1 version', other: '{count} versions' }),
    tags: plural({ one: '1 tag', other: '{count} tags' }),
    gaps: plural({ one: '1 gap', other: '{count} gaps' }),
    lessons: plural({ one: '1 lesson', other: '{count} lessons' }),
    years: plural({ one: '1 year', other: '{count} years' }),
    projects: plural({ one: '1 project', other: '{count} projects' }),
    documents: plural({ one: '1 document', other: '{count} documents' }),
    drafts: plural({ one: '1 draft', other: '{count} drafts' }),
    items: plural({ one: '1 item', other: '{count} items' }),
  },
  kinds: { sources: 'Contract and sources', plans: 'Plans', outgoing: 'Outgoing', files: 'Files', task_files: 'Task files', conversation_files: 'In the conversation' },
  fileKinds: {
    deliverable: 'Deliverable',
    correspondence: 'Correspondence',
    approval: 'Approval',
    signed_copy: 'Signed copy',
    drawing: 'Drawing',
    photo: 'Photo',
    other: 'Other',
  },
  stages: { initiating: 'Starting up', planning: 'Planning', executing: 'Delivering', closing: 'Closing' },
  lifecycle: {
    received: 'Received',
    draft: 'Draft',
    approved: 'Approved',
    sent: 'Sent',
    signed: 'Signed',
    replaced: 'Replaced',
    on_task: 'On a task',
    in_conversation: 'In the conversation',
    cancelled: 'Cancelled',
  },
  columns: {
    number: 'No.',
    title: 'Title',
    kind: 'Kind',
    stage: 'Stage',
    lifecycle: 'Lifecycle',
    date: 'Date',
    version: 'Version',
    addedBy: 'Added by',
    sha256: 'SHA-256',
    path: 'Where in the package',
  },
  sizeKb: '{size} KB',
  sizeMb: '{size} MB',
  outgoingLabels: { payment_request: 'Payment request {n}', change_request: 'CR-{n}', report: 'Report', minutes: 'Minutes', closure_pack: 'Closure pack {n}' },
  /** At the head of a page that our organisation wrote. */
  coverKinds: { plan: 'Plan', payment_request: 'Payment request', change_request: 'Change request', report: 'Report', word_request: 'Request for word', closure_pack: 'Closure pack' },

  file: {
    versionRow: 'Version {k}',
  },

  add: {
    kind: 'What it is',
    date: 'Its date, if it carries one',
    description: 'Description',
    descriptionHint: 'A few words saying what it is. Needed for a scan or a picture, which are found by it.',
    roles: { team: 'Team members', sponsor: 'The sponsor', observer: 'Observers' },
    errors: {
      description_needed: 'This is a scan or a picture, so it is found by its description alone. Add a description.',
      duplicate: 'This file is already in the project.',
      unsupported: 'This kind of file can’t be kept. Add a PDF, Word, Excel, PowerPoint, PNG, JPEG or HEIC file.',
      too_large: 'The file is over 50 MB.',
      unreadable: 'The file can’t be opened. Check it opens on your computer, then add it again.',
      password: 'The file is locked with a password. Add a copy without one.',
      project_archived: 'This project is archived. Restore it before adding files.',
      already_replaced: 'Someone has added a newer version of this file meanwhile. Add yours to that one.',
      tooManyTags: 'A file holds at most 10 tags.',
      duplicateTag: 'That tag is already on this file.',
      tagTooLong: 'A tag is at most 40 characters.',
      failed: 'The file wasn’t added. Try again.',
    },
  },

  keep: {
    action: 'Save in the archive',
    instead: 'Save it in the archive instead',
    insteadTitle: 'Save the scan in the archive',
    insteadNote: 'A scan can’t be read into facts. It is stored and shown, found by its description, and the contract reading waits for a digital copy.',
    keptInstead: 'Saved in the archive as a scan.',
  },

  signedCopy: {
    action: 'Add the signed copy',
    open: 'Open the signed copy',
  },

  check: {
    title: 'Check the archive',
    closureItem: 'The archive checked',
    question: 'Is everything kept before we close?',
    sentence: '{met} of {total} checks in place; {gaps} to close.',
    allMet: 'All {total} checks are in place.',
    ringLabel: '{met} of {total} checks in place',
    /** In the ring's middle. */
    ringValue: '{met}/{total}',
    words: {
      contract_missing: 'The contract is not in the archive.',
      plan_not_approved: '{plan} was drafted and never approved.',
      acceptance_missing: '{milestone} has no acceptance recorded.',
      final_payment_unclaimed: '{instalment} was never requested.',
      signed_copy_missing: '{document} is signed, but its signed copy is not in the archive.',
      outgoing_unsent: plural({ one: '1 document was never sent.', other: '{count} documents were never sent.' }),
      closure_report_missing: 'The closure report has not been given to anyone.',
      lessons_unconfirmed: plural({ one: '1 lesson still waits to be confirmed.', other: '{count} lessons still wait to be confirmed.' }),
      drafts_left: plural({ one: '1 draft was never confirmed. It stays a draft, read-only.', other: '{count} drafts were never confirmed. They stay as drafts, read-only.' }),
      items_open: plural({ one: '1 item is still open: hand it on before archiving.', other: '{count} items are still open: hand them on before archiving.' }),
    },
    /** More than one of a kind that a line names when there is one. */
    several: {
      plan_not_approved: plural({ one: '1 plan was drafted and never approved.', other: '{count} plans were drafted and never approved.' }),
      acceptance_missing: plural({ one: '1 milestone has no acceptance recorded.', other: '{count} milestones have no acceptance recorded.' }),
      final_payment_unclaimed: plural({ one: '1 instalment was never requested.', other: '{count} instalments were never requested.' }),
      signed_copy_missing: plural({ one: '1 document is signed, but its signed copy is not in the archive.', other: '{count} documents are signed, but their signed copies are not in the archive.' }),
    },
    inPlace: {
      contract_missing: 'The contract is in the archive.',
      plan_not_approved: 'Every plan drafted was approved.',
      acceptance_missing: 'Every milestone owed to a party has its acceptance.',
      final_payment_unclaimed: 'Every instalment was requested.',
      signed_copy_missing: 'Every signed document has its signed copy.',
      outgoing_unsent: 'Every document was sent or cancelled.',
      closure_report_missing: 'The closure report has been given.',
      lessons_unconfirmed: 'Every lesson is confirmed.',
      drafts_left: 'No draft waits to be confirmed.',
      items_open: 'No task with a date, risk, issue or dependency is still open.',
    },
    /** The checks that look at every record of a kind, while there is none: never "every" over nothing. */
    nothing: {
      plan_not_approved: 'No plan was drafted.',
      acceptance_missing: 'No milestone is owed to a party.',
      final_payment_unclaimed: 'No instalment is recorded from the contract.',
      signed_copy_missing: 'No document was recorded as signed.',
      outgoing_unsent: 'No document was drafted.',
      lessons_unconfirmed: 'No lesson is recorded.',
    },
    answered: 'Answered: {reason}',
    cameBack: 'This came back since it was answered: {reason}',
    dismiss: 'Answer with a reason',
    dismissTitle: 'Why this gap can stay',
    reason: 'Reason',
    dismissSave: 'Save the answer',
    dismissed: 'Answer saved. It comes back if what the check sees changes.',
    fixSigned: 'Attach the signed copy',
    open: 'Open',
    links: 'Live links still open',
    linksNone: 'No live link is open.',
    linkExpires: '{title}: open until {date}',
    stopAll: 'Stop all links',
    stopped: 'Every live link is stopped.',
    linksNote: 'Archiving does not stop them, because a client may be reading the closure report through one.',
    managersOnly: 'The archive check is for the project’s managers.',
    notClosing: 'The archive check runs once the management stage is Closing.',
  },

  archiving: {
    title: 'Archive the project',
    onlyPm: 'Only the project manager archives the project.',
    /** The banner's first words, in bold, kept on one line. */
    bannerReadOnly: 'Read-only.',
    banner: 'Archived on {date} · {name}.',
    /** For a reader who isn't told by whom. */
    bannerAlone: 'Archived on {date}.',
    /** The same line over the project's benefits. */
    bannerArchived: 'Archived.',
    bannerBenefits: 'Values can still be recorded.',
    /** A quiet link on an archived project's Today, to its Documents. */
    readArchive: 'Read the archive',
    /** Its Today, over that link, when nothing is asked of the reader. */
    kept: 'Its documents, decisions and reports are kept here to read.',
    /** The line at the head of its Today, when a benefit's value is due: the one thing that is still written down. */
    onlyValues: 'Only the values of this project’s benefits are still recorded.',
  },

  restoring: {
    title: 'Restore the project',
    reason: 'Why restore it?',
    manager: 'The project manager',
    managerHint: 'Chosen from the people on our side of the project. You are not added to it.',
    /** Where nobody of our side is left on it. */
    managerJoins: 'Nobody on our side is left on the project, so choose any member of the organisation. Whoever you choose joins it as its manager.',
    confirm: 'Restore',
    restored: 'Restored. The management stage is Closing, and the project can be changed again.',
  },

  export: {
    internal: 'Internal: managers only',
    indexTitle: 'Archive index: {project}',
    indexMeta: '{organisation} · {project} · exported on {date}',
    registers: 'Registers',
    index: 'Index',
  },

  retention: {
    settingsNote: 'When an archived project passes this period, owners and administrators are told. Nothing is deleted without an owner’s request.',
    untilDeleted: 'Until an owner deletes them',
    keptFor: 'Archived projects are kept for {period}. After that, an owner decides whether to delete each one.',
    keptUntilOwner: 'Archived projects are kept until an owner deletes them.',
    keepUntil: 'Kept until {date}',
    keptUntilDeleted: 'Kept until deleted',
    past: 'Past the keeping period',
    /** What that means for one of them, and how to keep them all for longer. */
    pastOn: 'It was to be kept until {date}. It stays until an owner asks for its deletion.',
    longer: 'Change how long projects are kept',
    archivedOn: 'Archived on {date} by {name}',
    /** Whoever did it isn't known any more. */
    archivedAlone: 'Archived on {date}',
    delete: 'Delete this project for good',
    deleteTitle: 'Delete {project} for good',
    deleteNote: 'The request waits 30 days, and any owner can cancel it until then. After that the project and everything in it is deleted, and that can’t be undone. A record keeps its name, code, dates and who asked.',
    /** The way there for a manager of the project, and who can for anybody else. */
    exportFirst: 'Export its archive first',
    exportAsk: 'The project’s managers can export its archive first, from its Documents.',
    typeCode: 'Type the project’s code, {code}, to confirm',
    reason: 'Why delete it?',
    confirmDelete: 'Ask for the deletion',
    requested: '{name} asked for its deletion on {date}. It is deleted on {after} unless an owner cancels that.',
    requestedAlone: 'Its deletion was asked for on {date}. It is deleted on {after} unless an owner cancels that.',
    requestedToast: 'Deletion asked for. It happens in 30 days unless an owner cancels it.',
    cancel: 'Cancel the deletion',
    cancelled: 'Deletion cancelled.',
    tombstone: '{name} ({code}): deleted on {date}, asked for by {by}; {files} and {records} went.',
    /** Whoever asked has left the organisation, so it no longer knows them. */
    tombstoneAlone: '{name} ({code}): deleted on {date}; {files} and {records} went.',
    recordsCount: plural({ one: '1 record', other: '{count} records' }),
  },
};
