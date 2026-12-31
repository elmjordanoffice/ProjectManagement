import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Importing from Jira (docs/delivery-and-agile.md section 16), in English: Plan → Backlog's "⋯", the
 * sheet with its preview and the matching of statuses, fix versions and other issue types, the import,
 * its undo, and an imported item's history. `jiraAr.ts` has exactly the same shape. Code fills every
 * count, name and date; jiraWords.ts composes the sentences that list several counts.
 */
export const jiraEn = {
  /** The names of the backlog's menu and of its import, as the pictures of the old look press them. */
  menu: 'More for the backlog',
  open: 'Import from Jira',
  title: 'Import from Jira',
  body: 'Choose a file exported from Jira: “Export Excel CSV”, with all fields or the current ones, or “Export XML”. You see what it holds before anything changes.',
  limits: 'Up to {size} MB and {max} issues. Almodeer reads the file and does not connect to Jira.',
  choose: 'Choose a file',
  chooseAnother: 'Choose another file',
  reading: 'Reading the file',
  errors: {
    tooLarge: 'The file is over {size} MB. Export fewer issues at a time.',
    tooMany: 'The file holds more than {max} issues. Export fewer at a time.',
    notJira: 'This isn’t a Jira export. In Jira’s issue search, choose “Export Excel CSV” or “Export XML”.',
    unreadable: 'The file couldn’t be read. Export it from Jira again and choose the new file.',
    noIssues: 'The file holds no issues.',
    noSprintPhase: 'No phase runs in sprints yet, so the backlog has nowhere to hold Jira’s issues. Mark a phase as running in sprints on the Schedule first.',
    failed: 'The file couldn’t be sent. Check your connection and try again.',
  },
  foundIn: 'Found in {file}',
  /** "24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks.", the kinds a list (jiraWords.ts). */
  issuesFound: '{issues}: {kinds}.',
  issues: plural({ one: '1 issue', other: '{count} issues' }),
  kinds: {
    epics: plural({ one: '1 epic', other: '{count} epics' }),
    stories: plural({ one: '1 story', other: '{count} stories' }),
    bugs: plural({ one: '1 bug', other: '{count} bugs' }),
    tasks: plural({ one: '1 task', other: '{count} tasks' }),
    subtasks: plural({ one: '1 sub-task', other: '{count} sub-tasks' }),
    others: plural({ one: '1 of another type', other: '{count} of other types' }),
  },
  where: 'They come in at the foot of the backlog, outside any sprint, in Jira’s order, as one change you can undo.',
  /** "24 issues are already here.": issues imported before, found by their key and skipped. */
  alreadyHere: plural({ one: '1 issue is already here.', other: '{count} issues are already here.' }),
  allHere: 'Changes made in Jira since the first import are not brought in.',
  skipped: plural({ one: '1 row has no issue key or summary and is left out.', other: '{count} rows have no issue key or summary and are left out.' }),

  statusesTitle: 'Statuses',
  statusesLine: 'Each status goes into the board’s column of its name. Choose a column for the others before importing.',
  chooseColumn: 'Choose a column',
  /** The name of the button that chooses a status's column. */
  columnFor: 'Column for “{status}”',

  sprintsTitle: 'Sprints in Jira',
  sprintsLine: 'Every item comes in outside any sprint: the export gives sprints’ names, not their dates. Each item keeps the sprints it was in, in its history.',
  noSprints: 'The file names no sprint.',

  versionsTitle: 'Fix versions',
  versionsLine: 'A fix version goes into the release of its name. Choose for the others before importing.',
  chooseRelease: 'Choose a release',
  releaseFor: 'Release for “{version}”',
  createRelease: 'Create a release',
  leaveWithout: 'Leave without a release',
  noVersions: 'The file names no fix version.',

  typesTitle: 'Other issue types',
  typesLine: 'Jira has types the backlog does not. Bring each in as a story or a task.',
  chooseKind: 'Story or task',
  kindFor: 'Kind for “{type}”',

  peopleTitle: 'People',
  inTeam: 'On the team: {names}',
  notInTeam: 'Not on the team: {names}. Their items come in unassigned.',
  noPeople: 'The file assigns no one.',

  itemsTitle: 'The first items',
  moreItems: plural({ one: 'and 1 more item', other: 'and {count} more items' }),

  dueTitle: 'Due dates',
  dueSwitch: 'Bring Jira’s due dates in as deadlines',
  dueLine: 'A Jira due date is not a contract’s date, and a deadline sets when a commitment is due.',
  dueCount: plural({ one: '1 issue has a due date.', other: '{count} issues have a due date.' }),
  dueNone: 'No issue has a due date.',

  leftOutTitle: 'Left out',
  /** "12 comments, 3 attachments and 40 labels are not brought in.", the parts a list (jiraWords.ts). */
  leftOut: plural({ one: '{parts} is not brought in.', other: '{parts} are not brought in.' }),
  nothingLeftOut: 'Nothing in the file is left out.',
  leftOutParts: {
    comments: plural({ one: '1 comment', other: '{count} comments' }),
    attachments: plural({ one: '1 attachment', other: '{count} attachments' }),
    labels: plural({ one: '1 label', other: '{count} labels' }),
    components: plural({ one: '1 component', other: '{count} components' }),
    priorities: plural({ one: '1 priority', other: '{count} priorities' }),
    timeTracking: plural({ one: 'the time tracking of 1 issue', other: 'the time tracking of {count} issues' }),
    watchers: plural({ one: '1 watcher', other: '{count} watchers' }),
  },
  leftOutWhy: 'Almodeer logs no time, and comments would need authors it does not have.',
  /** Story points outside 0 to 100 with one decimal, or on an epic or sub-task: "WGA-15 (150)". */
  estimates: 'Estimates left out, as they are not 0 to 100 with one decimal or not on an item: {list}.',
  otherLinks: plural({ one: '1 “{type}” link is left out: only “Blocks” comes in.', other: '{count} “{type}” links are left out: only “Blocks” comes in.' }),
  linksMissing: plural({ one: '1 link to an issue not in the file is left out.', other: '{count} links to issues not in the file are left out.' }),
  linksEpics: plural({ one: '1 link to or from an epic is left out: an epic follows its items.', other: '{count} links to or from an epic are left out: an epic follows its items.' }),
  linksLooping: plural({ one: '1 link that would make a loop is left out.', other: '{count} links that would make a loop are left out.' }),
  parentsMissing: plural({ one: '1 issue names a parent or epic not in the file, and comes in without one.', other: '{count} issues name a parent or epic not in the file, and come in without one.' }),
  moreVersions: plural({ one: '1 item has more than one fix version: the first is kept.', other: '{count} items have more than one fix version: the first is kept.' }),
  /** Items not done whose fix version is a release already delivered. */
  delivered: plural({
    one: '{release} is delivered, so 1 item that isn’t done doesn’t go into it, and comes in without a release.',
    other: '{release} is delivered, so {count} items that aren’t done don’t go into it, and come in without a release.',
  }),
  unreadableDates: plural({
    one: '1 date couldn’t be read: “{example}”. Its item comes in without it.',
    other: '{count} dates couldn’t be read, such as “{example}”. Their items come in without them.',
  }),

  /** "Import 24 issues", the sheet's main action: epics and sub-tasks are among them, so they aren't all items. */
  import: plural({ one: 'Import 1 issue', other: 'Import {count} issues' }),
  /** Under the main action while a choice is still to be made. */
  chooseFirst: 'Choose a column for each status, a release for each fix version and a kind for each other type first.',
  /** "2 choices left: 1 status and 1 fix version.", each part a link to its first row (jiraWords.ts). */
  /** Beside the main action while it waits for them. */
  choicesWait: 'It needs the choices above first',
  choicesLeft: plural({ one: '1 choice left:', other: '{count} choices left:' }),
  left: {
    statuses: plural({ one: '1 status', other: '{count} statuses' }),
    types: plural({ one: '1 issue type', other: '{count} issue types' }),
    versions: plural({ one: '1 fix version', other: '{count} fix versions' }),
  },
  /** The backlog's banner after an import, until it is dismissed or undone. */
  bannerDismiss: 'Dismiss',
  imported: plural({ one: '1 issue imported from Jira.', other: '{count} issues imported from Jira.' }),
  /** Under it: what they are, and why the backlog's count grew by less. */
  importedKinds: '{kinds}.',
  importedToDo: plural({ zero: 'The backlog has no more to do than before.', one: 'The backlog has 1 more to do.', other: 'The backlog has {count} more to do.' }),
  undone: 'The import is undone.',
  cannotUndo: 'That import can no longer be undone: someone has worked on what it brought in since.',
  alreadyUndone: 'That import is undone already.',
  undoFailed: 'The import could not be undone. Try again in a moment.',

  /** An imported item's history, in its sheet. */
  history: {
    title: 'From Jira',
    key: 'Imported as {key} on {date}',
    inJira: 'In Jira: {sprints}',
    doneOn: 'Done on {date}, from Jira. It counts in no sprint here.',
  },
};
