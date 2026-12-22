import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * One search everywhere and Ask (docs/knowledge-and-archive.md sections 11 and 18), in English: the
 * search sheet's scope, "Ask", the answer with its quotes and sources, nothing found, the refusals
 * code words, and the asker's recent questions. `askAr.ts` has exactly the same shape. Code fills
 * every count and name.
 */
export const askEn = {
  /** The search sheet's scope (decision E79). */
  scopeLabel: 'Search in',
  scopes: { project: 'In {project}', all: 'All my projects' },
  /** The words of a record a result was found by, with the field they were written in. */
  foundIn: '{field}: {words}',
  /** Below the field, for members while Deputy is on. */
  ask: 'Ask',
  askHint: 'Deputy answers the words typed, once, from the records you can read.',
  askAbout: 'Ask Deputy: {question}',
  notAsked: 'The question could not be sent. Try again in a moment.',
  /** While the job works. How many sources it reads is not known until it has searched with its own terms, so no number is given. */
  reading: 'Reading what was found…',
  answerLabel: 'Deputy’s answer',
  /** The name of the panel when code words the outcome: nothing found, a refusal, or no answer this time. */
  outcomeLabel: 'What Ask found',
  quotedFrom: 'Quoted from {source}',
  /** Beneath an answer: how many sources its quotes come from, all of them the asker's own to read. */
  fromSources: plural({
    one: 'From 1 source you can read. Check the quotes: Deputy can be wrong.',
    other: 'From {count} sources you can read. Check the quotes: Deputy can be wrong.',
  }),
  /** "Kept 1, dropped 1": the sentences code kept and dropped. */
  kept: plural({ one: 'Kept 1', other: 'Kept {count}' }),
  dropped: plural({ one: 'dropped 1', other: 'dropped {count}' }),
  keptDropped: '{kept}, {dropped}',
  helpful: 'Helpful',
  wrong: 'Something is wrong',
  feedbackKept: 'Kept on What Deputy did.',
  notFound: 'Nothing in the records you can read supports an answer.',
  refusals: {
    person: 'Almodeer does not compare or rate people.',
    not_a_question: 'Ask answers questions about the records. Drafts are made where they are sent from.',
    outside_records: 'Ask answers from the records only.',
  },
  /** For a refusal outside the records, the page that holds such an answer. */
  where: { forecast: 'The likely finish is on {page}.' },
  failed: 'Deputy couldn’t answer this time. Ask again in a moment.',
  /** Beneath an answer the hand-written fixtures gave, in tests and the demo: never shown when Deputy answers. */
  handWritten: 'Demo answer, written by hand until Deputy is connected.',
  /** On a phone each quote is folded under its sentence and opened with one tap. */
  showQuotes: plural({ one: 'Show the quote', other: 'Show the {count} quotes' }),
  hideQuotes: plural({ one: 'Hide the quote', other: 'Hide the quotes' }),
  /** The asker's own questions of the last seven days. */
  recent: 'Your recent questions',
  recentNote: 'Kept for seven days, for you alone.',
  removeShort: 'Remove this question',
  /** Its name starts with the words it shows, then says which question. */
  remove: 'Remove this question, “{question}”',
  removed: 'The question is removed.',
  open: 'Show the answer to “{question}”',
  /** Results across all a person's projects. */
  archived: 'Archived',
  groups: { lessons: 'The organisation’s lessons', library: 'Library', titles: 'Document titles' },
  libraryKinds: { guide: 'Guide', term: 'Term', contact: 'Contact', client_question: 'Client question', template_file: 'Template' },
  fromProject: 'From {project}',
  /** The kind of a source the answer quotes, on its chip. */
  sourceKinds: { passage: 'Clause {ref}', passageNoRef: 'Passage', org_lesson: 'Lesson', library: 'Library', decision: 'Decision', change_request: 'Change request', outgoing: 'Document sent' },
};
