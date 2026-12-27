import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The page that looks through what the archive will hold, before a project is archived and after (docs/knowledge-and-archive.md sections 9 and 10). What each check found is said by `archiveCheckLine`. */
export const archivePageEn = {
  name: 'Check the archive',
  /** The page's first words, on two short lines. */
  open: [plural({ one: '1 thing still open', other: '{count} things still open' }), 'before archiving'] as [Plural, string],
  kept: ['Everything is kept', 'and ready to archive'] as string[],
  soFar: ['Everything is kept', 'so far'] as string[],
  /** Where nothing is open but what somebody answered with a reason: what that is stands on the second line. */
  readyBut: 'Ready to archive,',
  soFarBut: 'Nearly everything is kept,',
  but: {
    signed_copy_missing: plural({ one: 'one signed copy still to come', other: '{count} signed copies still to come' }),
    other: plural({ one: 'one thing left open with a reason', other: '{count} things left open with a reason' }),
  },
  archived: 'Archived on {date}',
  counted: '{met} of {total} checks are in place',
  onlyRead: 'Everything here can still be read, and nothing can be changed.',
  notYet: 'A project is archived from its last stage, Closing.',
  /** For a manager who can't archive it, once nothing holds it back: who does, and a message to say that it is ready. */
  tell: {
    by: '{name} archives it.',
    go: 'Tell {name} it’s ready',
    subject: '{project} is ready to archive',
    body: 'Hello {name},\n\nI have gone through what the archive will hold. {met} of {total} checks are in place and nothing is open, so you can archive {project} on the page “{page}”.\n\n{me}',
  },
  stages: 'Open Stages',
  others: 'Also open',
  inPlace: 'In place',
  /** The line they fold into while another check is still open. */
  allInPlace: '{count} in place',
  /** Over the checks that had nothing of their kind to look at. */
  nothing: 'Nothing to check',
  left: 'Left open',
  /** Over what is still not kept, and somebody said why. */
  withReason: 'Left open, with a reason',
  /** Ways to what settles a check. */
  ways: {
    contract: 'Add the contract',
    signed: 'Add the signed copy',
    signedOf: 'Add the signed copy of {name}',
    payment: 'Open the contract',
    report: 'Open Reports',
    lessons: 'Open the lessons',
    open: 'Open {name}',
    more: plural({ one: '1 more', other: '{count} more' }),
    /** To where each is named, from the sentence that counts them. */
    which: plural({ one: 'See which', other: 'See which {count}' }),
  },
  /** What a check that names several papers is called over them. */
  several: {
    plan_not_approved: 'Plans never approved',
    acceptance_missing: 'Milestones with no acceptance',
    signed_copy_missing: 'Signed copies to add',
    outgoing_unsent: 'Documents never sent',
    items_open: 'Items to hand on',
  } as Partial<Record<string, string>>,
  answer: 'Answer with a reason',
  answerSaid: 'Answer with a reason: {check}',
  answered: 'Answered by {name}: {reason}',
  back: 'It came back since it was answered: {reason}',
  before: 'Before it is archived',
  pack: 'Given {date} and not answered yet. After archiving, an answer can be recorded only once the project is restored.',
  links: 'Links that still open',
  until: 'Opens until {date}',
  linksStay: 'Archiving doesn’t stop them: a client may be reading through one.',
  stop: plural({ one: 'Stop this link', other: 'Stop all of them' }),
  stopped: 'No link opens any more',
  takeAll: 'A full copy',
  takeAllNote: 'Every file of the project in one, with a list of what is in it.',
  archive: 'Archive the project',
  archiveOpen: plural({ one: 'Archive with this one open', other: 'Archive with these open' }),
  history: 'What happened to it',
  past: { archived: 'Archived by {name}', restored: 'Restored by {name}', deletion_requested: 'Deletion asked for by {name}', deletion_cancelled: 'Deletion cancelled by {name}' },
  /** With what an archiving left open. */
  pastOpen: plural({ one: '{date}, with 1 thing open', other: '{date}, with {count} things open' }),
  why: {
    title: 'Why this can stay open',
    label: 'The reason',
    help: 'It is kept with the archive. It comes back if what the check sees changes.',
    needs: 'Write the reason first',
    go: 'Save the answer',
    kept: 'The answer is saved',
  },
  close: {
    title: 'Archive the project',
    readOnly: 'Every page stays open to read, and nothing can be changed until it is restored.',
    ours: 'People on our side keep reading what they read now.',
    /** Where the project has a conversation (docs/conversation.md section 7.4). */
    messagesStay: 'Nobody can remove a message from the conversation once the project is archived, unless it is restored first.',
    lose: 'Who loses access',
    loseNote: 'What was sent to them stays theirs.',
    none: 'Nobody outside our organisation has access to lose.',
    invitations: plural({ one: '1 open invitation is withdrawn, and doesn’t come back if the project is restored.', other: '{count} open invitations are withdrawn, and don’t come back if the project is restored.' }),
    label: plural({ one: 'Why archive with 1 thing open?', other: 'Why archive with {count} things open?' }),
    help: 'It is kept with the archive.',
    needs: 'Write the reason first',
    go: 'Archive it',
    done: 'The project is archived',
  },
  restore: {
    go: 'Restore the project',
    title: 'Restore the project',
    note: 'It goes back to Closing, and it can be changed again.',
    label: 'Why restore it?',
    needs: 'Write the reason first',
    guests: 'Who gets their access back',
    guestsNote: 'Their access ended when the project was archived. Only the ones ticked get it back.',
    none: 'Nobody’s access ended when it was archived.',
    confirm: 'Restore it',
    done: 'The project is restored',
  },
};
