import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The Documents page's own words (docs/ui/pages/paper.md section 8). A file's state is said by `state` here and nowhere else. */
export const documentsPageEn = {
  /** Under the large thing. */
  line: {
    /** Under the headline that names the only missing file. Where it doesn't, or there are more, `missing` names them. */
    named: 'The contract names it.',
    missing: plural({ one: 'It is {files}.', other: 'They are {files}.' }),
    unsigned: '{name} is signed, and only the unsigned copy is kept here.',
    here: 'Every file that a record asks for is here.',
    arrived: 'Deputy is reading {file}. What it finds waits for you to check it.',
    arrivedKept: '{file} is kept here.',
    reading: 'Deputy is reading them now. What it finds waits for you to check it.',
    unread: 'Deputy hasn’t read them yet. It takes the dates, the money and the promises out of them, for you to confirm.',
    noContract: 'Start with the contract. Deputy reads its dates, money and promises, and you confirm each one.',
    /** To a colleague on the project. Whoever is there for the client or a vendor is told nothing of who decides. */
    open: 'The project’s managers decide who reads each file.',
    /** Some were sent in the project's conversation: beside the ones counted, or all of them. */
    openMore: plural({ one: '1 more was sent in the conversation, for everyone who reads it.', other: '{count} more were sent in the conversation, for everyone who reads it.' }),
    openSent: plural({ one: 'It was sent in the conversation, and everyone who reads it can open it.', other: 'They were sent in the conversation, and everyone who reads it can open them.' }),
    noneYet: 'The project’s files stand here once a manager shares them with you.',
  },
  /** A page under the large thing. */
  page: {
    pages: plural({ one: '1 page', other: '{count} pages' }),
    missing: 'Not received',
    signed: 'Signed copy',
    needed: 'Needed before archiving',
  },
  go: {
    add: 'Add {file}',
    /** The headline has just named it. */
    addIt: 'Add it',
    signed: 'Add the signed copy',
    contract: 'Add the contract',
    read: 'Have Deputy read them',
    follow: 'The contract’s dates so far',
    why: 'Say why it isn’t here',
    file: 'Add a file',
    export: 'Download every file',
    added: '{file} added',
  },
  read: {
    title: 'Read from these files',
    check: plural({ one: 'fact to check', other: 'facts to check' }),
    confirmed: plural({ one: 'fact confirmed', other: 'facts confirmed' }),
    settle: plural({ one: 'point to settle', other: 'points to settle' }),
  },
  /** Under the large thing of a project that is closing: the way to the check of its archive, and to its closure pack. */
  before: {
    checks: 'Checks before archiving: {met} of {total} in place',
    /** Where what the page asks for is the only one that is open. */
    last: 'The last of {total} checks before archiving',
    pack: plural({ one: 'The closure pack, 1 file', other: 'The closure pack, {count} files' }),
  },
  find: { label: 'Find a file', hint: 'Find by name or by its words', short: 'Find', clear: 'Clear' },
  as: { label: 'Show as', pages: 'Pages', list: 'List' },
  order: { label: 'Order', kind: 'By kind', stage: 'By stage', new: 'Newest first' },
  filter: {
    open: 'Filter',
    on: 'Filtered',
    state: 'State',
    any: 'Any',
    tag: 'Tag',
    by: 'Added by',
    show: plural({ one: 'Show 1 file', other: 'Show {count} files' }),
    none: 'No file is like that.',
    clear: 'Show every file',
  },
  shelf: {
    plans: 'Our plans',
    drafts: plural({ one: '1 draft, not approved yet', other: '{count} drafts, none approved yet' }),
    some: '{approved} approved, {drafts} still a draft',
    someMany: '{approved} approved, {drafts} still drafts',
    approved: plural({ one: 'The one plan is approved', other: 'All {count} are approved' }),
    charter: 'Charter and plans',
    sent: 'What has gone out',
    nothingSent: 'Nothing has gone out yet. Reports, change requests and payment requests stand here once they do.',
    waiting: 'Waiting to go out',
    other: 'Letters and other files',
  },
  kinds: { agreed: 'Contract and changes', paid: 'Payments', plans: 'Plans', out: 'Delivery', other: 'Other files', talk: 'In the conversation', outgoing: 'What goes out', /** The same files, to whoever they were sent or given to. */ got: 'What came to you' },
  stages: { initiating: 'Starting up', planning: 'Planning', executing: 'Delivering', closing: 'Closing' },
  nothing: 'Nothing yet',
  all: 'All {count}',
  rest: plural({ one: 'Show the other one', other: 'Show the other {count}' }),
  columns: { name: 'Name', what: 'What it is', state: 'State', date: 'Date' },
  /** What a file is. */
  what: {
    contract: 'Contract', rfp: 'Request for proposal', proposal: 'Proposal', annex: 'Annex', minutes: 'Minutes', message: 'Message', answer: 'Answer', document: 'Document',
    payment_request: 'Payment request', change_request: 'Change request', report: 'Report', word_request: 'Request for word', closure_pack: 'Closure pack', plan: 'Plan',
    deliverable: 'Deliverable', correspondence: 'Correspondence', approval: 'Approval', signed_copy: 'Signed copy', drawing: 'Drawing', photo: 'Photo', other: 'Other file', task_file: 'Task file', conversation_file: 'Conversation file',
  },
  /** One word for one state, on every paper: a list, a filter and a file's own page say the same. Reports and packs are given, as their own buttons say; letters and requests are sent. */
  state: { received: 'Received', draft: 'Draft', approved: 'Approved', sent: 'Sent', given: 'Given', signed: 'Signed', replaced: 'Replaced', on_task: 'On a task', in_conversation: 'In the conversation', cancelled: 'Cancelled', toSend: 'Approved, not sent yet', toGive: 'Approved, not given yet' },
  /** The same with its day. */
  on: { received: 'Received {date}', draft: 'Drafted {date}', approved: 'Approved {date}', sent: 'Sent {date}', given: 'Given {date}', signed: 'Signed {date}', replaced: 'Replaced {date}', in_conversation: 'In the conversation, {date}', cancelled: 'Cancelled {date}' },
  /** Where a file's words can't be read here. The rest of a reading's states are the paper's own (`contractPaperWords`). */
  reading: { failed: 'It couldn’t be opened', notShared: 'Not shared with you' },
  found: {
    /** Files are read as well as named: the contract's, and any other whose words can be read. */
    contractSays: plural({ one: '1 contract file says “{word}”, {places}', other: '{count} contract files say “{word}”, {places}' }),
    says: plural({ one: '1 file says “{word}”, {places}', other: '{count} files say “{word}”, {places}' }),
    places: plural({ one: 'in 1 place', other: 'in {count} places' }),
    named: plural({ one: '1 file has “{word}” in its name or description', other: '{count} files have “{word}” in their names or descriptions' }),
    records: plural({ one: '1 paper we wrote says “{word}”', other: '{count} papers we wrote say “{word}”' }),
    none: 'No file here says “{word}”.',
    looking: 'Looking…',
    every: 'Search every project',
  },
  add: {
    drop: 'Choose the file, or drop it here',
    tap: 'Choose the file or take its picture',
    let: 'Let go to add it',
    kinds: 'PDF, Word, a picture or a scan, up to 50 MB',
    words: 'PDF or Word, up to 50 MB',
    signedKinds: 'PDF, a picture or a scan, up to 50 MB',
    change: 'Change it',
    first: 'Choose the file first',
    name: 'Its name',
    named: 'Give it a name first',
    read: 'Should Deputy read it?',
    readAnnex: 'It takes the scope, the dates and the promises out of it, for you to confirm.',
    readAny: 'A contract, an annex or a letter with dates is worth reading. A photo isn’t.',
    readOnly: 'Deputy reads PDF and Word files. This one is only kept.',
    yes: 'Read it',
    no: 'Only keep it',
    contract: 'Deputy reads its dates, money and promises. You confirm each one.',
    /** Where Deputy isn't set up: what the app does with a file's words by itself. */
    alone: {
      read: 'Should its dates be taken out?',
      any: 'Those of a contract or an annex then stand on Contract, each with its clause, for you to confirm.',
      only: 'Dates are taken out of PDF and Word files. This one is only kept.',
      contract: 'Its dates are copied as they stand. You confirm each one.',
      yes: 'Take them out',
    },
    what: 'What it is',
    more: 'Its date, state, tags and readers',
    lines: 'In a few words, what is it?',
    linesHelp: 'A picture and a scan are found by these words alone.',
    linesFirst: 'Say in a few words what it is first',
    go: 'Add it',
    signedTitle: 'Add the signed copy',
    signedNote: 'It is kept beside {name}, which never changes.',
    open: 'Open it',
  },
  why: { title: 'Why isn’t it here?', field: 'In a sentence', help: 'Kept with the project. The check counts it as answered.', go: 'Save the reason', first: 'Write the reason first', kept: 'The reason is saved' },
  keep: { title: 'Save this file with the project', note: 'It stays on its task, “{task}”. Here it gets a name, a state and readers of its own.', go: 'Save', task: 'Open its task', done: 'Saved with the project' },
  tags: { label: 'Tags', add: 'Add', remove: 'Remove the tag {tag}', help: 'Up to 10, each up to 40 characters.', before: 'Used before' },
  readers: { title: 'Who else reads it', note: 'The managers read every file. Nobody else does until you choose them.' },
  export: {
    note: 'One file with every document, its versions and a list of them all. It holds what only the managers read, so keep it inside the team.',
    language: 'The list in',
    languages: { en: 'English', ar: 'Arabic', both: 'Both' },
    languagesIn: { en: 'English', ar: 'Arabic', both: 'English and Arabic' },
    /** The newest copy that can be downloaded, over everything else. */
    newest: 'Ready to download',
    newestIs: plural({ one: '1 file, with its list in {language}. Kept until {until}', other: '{count} files, with their list in {language}. Kept until {until}' }),
    earlier: 'Earlier copies',
    none: 'None yet. Each one stays here for 7 days.',
    go: 'Prepare it',
    another: 'Prepare another',
    ready: plural({ one: '1 file, kept until {until}', other: '{count} files, kept until {until}' }),
    download: 'Download',
    downloads: 'Download the copy of {date}',
    states: { queued: 'Being prepared', ready: 'Ready', failed: 'It couldn’t be prepared', expired: 'No longer here' },
    tooLarge: 'The files are too large for one copy',
    lost: 'The file didn’t come. Try again.',
  },
  first: { choose: 'Choose the contract', tap: 'Choose or scan the contract', drop: 'or drop it here', kinds: 'PDF or Word. A scan is kept, but not read.', another: 'Add another file' },
};
