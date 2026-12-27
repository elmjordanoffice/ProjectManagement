import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The project conversation (docs/conversation.md sections 3 to 8 and 16), in English. `conversationAr.ts`
 * has exactly the same shape. Nothing here says who has read, and no sentence counts messages or anyone's:
 * the counts are of the replies to one message, and of the messages that mention the reader, for the reader.
 * What a message becomes has words of its own (`conversationRecords`).
 */
export const conversationEn = {
  title: 'Conversation',
  /** Under the page's name in Run. */
  pageLine: 'What people say about the work, on its way to the records.',
  channels: 'Channels',
  teamChannel: 'Team channel',
  /** The dot beside a channel, for a screen reader. */
  fresh: 'Something new',
  /** The line at the channel's top: who reads it, and whether Deputy does. */
  readBy: 'Read by {people}.',
  readByWithDeputy: 'Read by {people}. Deputy reads it too and suggests commitments and decisions.',
  states: {
    empty: 'Nothing said yet.',
    emptyHelp: 'What people say here can become a commitment, a decision, a risk or a lesson, linked to the words it came from.',
    loading: 'Loading the conversation',
    failed: 'The conversation couldn’t load.',
  },
  /** The place where the reader left off, and the way to it. */
  newLine: 'New',
  goToNew: 'Go to what is new',
  goToNewest: 'Go to the newest',
  showOlder: 'Show older messages',
  showNewer: 'Show newer messages',
  message: {
    edited: 'Edited',
    removed: 'Message removed',
    removedByManager: 'Removed by the project manager',
    pinned: 'Pinned',
    /** The writer's name when neither the project nor the organisation names them any more. */
    formerPerson: 'Someone who has left',
    outsideLink: 'Opens another site in a new tab',
    closedRecord: 'A record you can’t open.',
    more: 'More actions',
  },
  replies: plural({ one: '1 reply', other: '{count} replies' }),
  showEarlierReplies: 'Show earlier replies',
  actions: {
    reply: 'Reply',
    edit: 'Edit',
    saveEdit: 'Save',
    remove: 'Remove',
    pin: 'Pin',
    unpin: 'Unpin',
  },
  box: {
    label: 'Your message',
    placeholder: 'Write to the team',
    replyPlaceholder: 'Write a reply',
    replyingTo: 'Replying to {name}',
    send: 'Send',
    attach: 'Attach a file or a photo',
    keysHelp: 'Enter sends. Shift and Enter makes a new line.',
    sending: 'Sending…',
    notSent: 'Not sent.',
    offline: 'Not sent. It will wait here.',
    left: plural({ one: '1 character left', other: '{count} characters left' }),
    over: plural({ one: '1 character too many', other: '{count} characters too many' }),
  },
  removing: {
    question: 'Remove this message?',
    body: 'Its words and files go, for everyone, and its place stays so the replies still make sense. People may have read it already.',
  },
  /** Words said elsewhere and added by hand (section 5.6). */
  said: {
    action: 'Add what was said elsewhere',
    help: 'The words are shown as theirs, with your name as the one who added them.',
    words: 'What was said',
    who: 'Who said it',
    where: 'Where',
    on: 'On',
    add: 'Add to the channel',
    places: { teams: 'Teams', email: 'Email', whatsapp: 'WhatsApp', phone: 'Phone', in_person: 'In person', other: 'Other' },
    line: {
      teams: '{name}, in Teams on {date} · added by {by}',
      email: '{name}, by email on {date} · added by {by}',
      whatsapp: '{name}, on WhatsApp on {date} · added by {by}',
      phone: '{name}, by phone on {date} · added by {by}',
      in_person: '{name}, in person on {date} · added by {by}',
      other: '{name}, elsewhere on {date} · added by {by}',
    },
    accessibleName: 'Added by {by}, said by {name}',
  },
  announcement: {
    name: 'Announcement',
    action: 'Announce to the team',
    lastDay: 'Last day',
    help: 'It stays on top for each person until they press “Got it” or its last day passes. Nobody is told who has pressed it.',
    onTopUntil: 'On top until {date}',
    ended: 'Ended',
    gotIt: 'Got it',
    end: 'End it',
    endHelp: 'It leaves the top for everyone and stays among the messages.',
  },
  mentions: {
    /** On Today, and first in the page's badge. */
    today: plural({ one: '1 message mentions you.', other: '{count} messages mention you.' }),
    people: 'People who read this channel',
    peopleHelp: '@ names a person who reads this channel. # names a record of the project.',
    records: 'Records of the project',
    noRecord: 'Nothing you can open has that name.',
    /** On a record's own page, and on a file in Documents. */
    inConversation: 'In the conversation',
  },
  files: {
    uploading: 'Uploading {name}',
    attached: '{name} is attached.',
    download: 'Download {name}',
    photo: 'Photo: {name}',
    takeOut: 'Take {name} out',
    keep: 'Save in the archive',
    keepHelp: 'A copy of its own in Documents, which stays if the message is removed.',
    kept: 'Saved in the archive.',
    alreadyKept: 'This file is in the archive already.',
    tooLarge: '{name} is larger than 20 MB, the most a file here can be.',
    empty: '{name} has nothing in it.',
    failed: '{name} couldn’t be sent.',
    linkEnded: 'This link has ended. Open the file again from the conversation.',
  },
  details: {
    title: 'Channel details',
    readers: 'Who reads it',
    readersHelp: 'The project manager, the co-manager and the team members of our organisation. Nobody else, whatever their role.',
    deputy: 'Deputy reads this channel',
    deputyHelp: 'Deputy suggests commitments and decisions from what is said. It writes nothing here.',
    pins: 'Pinned messages',
    noPins: 'No message is pinned.',
    files: 'Files',
    noFiles: 'No file has been sent here.',
    newestFiles: 'The newest are listed. Search finds the rest by name.',
    teamsLink: 'Teams link',
    addTeamsLink: 'Add a Teams link',
    openInTeams: 'Open in Teams',
    teamsHelp: 'For calls, video and the team’s own channel. Almodeer reads nothing there and sends nothing there.',
  },
  search: {
    /** The group in the search sheet. */
    group: 'Conversation',
    label: 'Search this conversation',
    none: 'No message and no file here has those words.',
    more: 'The newest are shown. Another word narrows them.',
  },
  /** One line in the archive export, which holds the channel's files and not its messages (section 7.3). */
  notInExport: 'The team channel’s messages are not in this export. What they became is in the registers, the Schedule and the decision log.',
  /** The refusals by name (`CONVERSATION_REFUSALS` of packages/domain). The numbers are that file's limits. */
  refusals: {
    channelClosed: 'This channel is closed. What was said in it can still be read.',
    messageEmpty: 'A message needs a few words or a file.',
    messageTooLong: 'A message holds 4,000 characters at most. Send the rest in another.',
    messageRemoved: 'This message was removed.',
    messageTaken: 'This message couldn’t be sent. Copy its words into a new one.',
    replyToReply: 'A reply has no replies of its own. Reply to the message it answers.',
    tooManyFiles: 'A message holds 10 files at most.',
    unknownFile: 'One of the files is no longer there. Attach it again.',
    notAReader: 'Someone named here no longer reads this channel. Write the name without @.',
    badReferences: 'The records named here couldn’t be read. Name them again, 20 at most.',
    recordNotReadable: 'A record named here can no longer be opened. Take it out.',
    badSaid: 'It needs who said it, where, and a day that is not after today.',
    badLastDay: 'The last day is from today to 14 days ahead.',
    tooManyAnnouncements: '3 announcements are on top. End one first.',
    notAnAnnouncement: 'This message is not an announcement.',
    tooManyPins: '10 messages are pinned. Unpin one first.',
    badTeamsLink: 'The link is one on teams.microsoft.com or teams.live.com, starting with https.',
    badChange: 'This couldn’t be changed. Open the channel’s details again.',
    tooManyAtOnce: 'That is a lot at once. Try again in a minute.',
  },
};
