/**
 * Why the server took no change, for each word it refuses one with (`whyRefused` in `refusalWords.ts`), where the page that made the
 * change has no words of its own for it. Each says what is so and, where there is something to do about it, what. "Try again" is in
 * none of them: the same change would be refused again.
 */
export const refusalsEn = {
  why: {
    // What holds for any record.
    changedElsewhere: 'Someone changed this meanwhile. It now shows as it is, so look at it and save again.',
    duplicate: 'It is here already.',
    invalid: 'It can’t be kept as it is. Check what you entered.',
    invalidFields: 'One of the answers can’t be kept as it is. Check them, and save again.',
    reasonNeeded: 'Say why first.',
    reasonRequired: 'Say why first.',
    oneLineReason: 'Write the reason in one line.',
    noteRequired: 'Say in a line what you heard.',
    descriptionNeeded: 'The words in this file can’t be read, so say in a line what it is.',
    dateInPast: 'That day has passed. Enter today or a later one.',
    expectedInPast: 'That day has passed. Enter today or a later one.',
    finishBeforeStart: 'The project would end before it starts. Enter a later day.',
    sameDate: 'That is its date already.',
    tooMany: 'That is more than it takes at once. Make it smaller.',
    noFile: 'The file has nothing in it. Choose another one.',
    empty: 'The file has nothing in it. Choose another one.',
    unsupported: 'It takes no file of this kind. Choose another one.',
    tooLarge: 'The file is too large. Choose a smaller one.',
    unreadable: 'The file can’t be read. Save it again where it comes from, then choose it once more.',
    notOffered: 'It isn’t offered here any more.',
    readOnly: 'This can’t be changed now.',
    shareRefused: 'Someone chosen may not read everything it holds.',
    signInRequired: 'You’ve been signed out. Sign in again, and it is still here.',
    otherAccount: 'It was given by somebody else, who was signed in here then.',
    notOnProject: 'You don’t have a role on this project.',
    notAMember: 'You’re no longer in this organisation.',

    // An answer that waited for a connection.
    answerTooOld: 'It was given more than 30 days ago. Say how it stands now.',
    answeredSince: 'Something newer was recorded meanwhile, so that stands.',
    alreadyAnswered: 'It was answered already.',
    alreadyAsked: 'They were asked about this already.',

    // Whoever is on the project, and in the organisation.
    personNotFound: 'That person is no longer on the project.',
    alreadyJoined: 'They have joined by now, so adding them can’t be undone.',
    givenSomething: 'Something on the project is in their name by now, so adding them can’t be undone.',
    linkHandedOn: 'Their invitation was handed on by now, so adding them can’t be undone.',
    companyGiven: 'Something on the project is in this company’s name by now, so adding it can’t be undone.',
    othersFromThere: 'People from this company are on the project, so adding it can’t be undone.',
    companyHere: 'A company with this name is on the project already.',
    theirOwn: 'They have an account, so the address is theirs to change.',
    guestNeedsParty: 'Whoever comes from outside is invited with the company they come from. Choose it first.',
    guestRole: 'A guest’s role comes from the project they were invited to, and isn’t changed here.',
    representsThem: 'They speak for a client or a vendor, so they can’t join on your side.',
    managerNotMember: 'Whoever manages the project has to be a member of the organisation. Choose somebody who is.',
    managerNeeded: 'Choose who manages the project first.',
    managerNotOnProject: 'Whoever managed the project isn’t on it any more. Choose somebody who is.',
    lastManager: 'The project needs a project manager. Invite another one first.',
    keeperLeft: 'Whoever kept this has left, so nobody can be asked about it.',

    // The project itself.
    codeTaken: 'Another project has this code. Choose another one.',
    codeMismatch: 'That isn’t this project’s code. Copy it as it stands there.',
    templateApproach: 'The template works in another way than the one chosen. Choose the same, or no template.',
    noContractDate: 'No end date was agreed with a client, so there is none to change.',
    goLiveAsks: 'It is the contract’s date for the whole project. Say first whether both sides agreed to another day, or it was copied wrongly.',
    notSigned: 'Both sides haven’t signed this change yet, so nothing in it joins the project. Record their answer to it first.',
    noStatus: 'How the project stands hasn’t been worked out yet.',
    alreadyArchived: 'The project is archived already.',
    notArchived: 'The project isn’t archived.',
    notClosing: 'A project is archived once it has reached its last stage, closing.',
    alreadyRequested: 'Somebody asked for the project to be deleted already.',
    notDue: 'The day to delete the project hasn’t come yet.',
    noRequest: 'Nobody asks for the project to be deleted any more.',

    // The contract and its documents.
    noDocuments: 'There is no document here that Deputy can read yet.',
    readingInProgress: 'Deputy is reading the documents already.',
    questionsWaiting: 'Deputy is still answering five of your questions. Ask again when one is done.',
    deputyDayDone: 'Deputy has done all it may do for your organisation today. It goes on tomorrow.',
    packLive: 'A closure pack to them is still open. Finish that one before preparing another.',
    notOwed: 'No milestone is owed to them, so there is nothing to hand over.',
    itemChanged: 'Something in it changed after it was approved. Approve it again first.',
    notReturned: 'The next pack is prepared from one that was returned, and this one wasn’t.',
    notSent: 'It hasn’t been sent yet. Mark it as sent first.',
    alreadyReplaced: 'A newer version of this file is here already.',
    signedCopy: 'It is the signed copy of something that was sent, so it stays one.',
    badTags: 'A file has 10 labels at most, each of 40 characters at most and written once.',

    // Reports.
    notEditable: 'This figure comes from the records. Change it there, and the report follows.',
    cannotBeMade: 'No report can be made of what was chosen. Choose again.',

    // Work in sprints and in continuous flow.
    badCriteria: 'Write 12 lines at most, each of 300 characters at most.',
    clientNotInSprints: 'The client takes no part in this project’s sprints, so the backlog isn’t shared with them.',
    notASprintPhase: 'The work of this phase doesn’t run in sprints. Choose one where it does.',
    phaseNotEmpty: 'There are tasks in this phase already. Choose an empty one for the sprints.',
    phaseHoldsWork: 'Its sprints hold work already, so the phase goes on in sprints.',
    sprintsOverlap: 'Another sprint runs on some of those days. Choose other ones.',
    sprintDatesFixed: 'The sprint has started, so its days stay as they are.',
    sprintEnded: 'The sprint’s last day has passed. Give it other days first.',
    notPlanned: 'The sprint has started already, or was cancelled.',
    notActive: 'The sprint isn’t running any more.',
    notOpen: 'The sprint is over already.',
    recordsReadOnly: 'The sprint is over, so what was written in it stays as it is.',
    releaseMilestone: 'A release delivers this milestone, so it can’t become a task. Choose another milestone for the release first.',
    notClientProductOwner: 'This is only recorded where the client’s own product owner accepts the work.',
    notInSprints: 'This project doesn’t work in sprints.',
    notInFlow: 'This project doesn’t work in continuous flow any more.',
    nothingInProgress: 'Nothing of theirs is in progress, so there is nothing to answer about.',
    alreadyStopped: 'It isn’t shared any more.',
    alreadyHere: 'Everything in the file is in the project already.',
    alreadyUndone: 'It was undone already.',

    // Benefits.
    invalidMeasure: 'The measure can’t be kept as it is. Check its numbers and its days.',
    nothingToCorrect: 'There is no value here to correct any more.',
    nothingToImport: 'There is nothing in the file to bring in.',
  },
  /** Any other word: what the page showed isn't so any more. */
  since: 'What was shown here has changed meanwhile. It now shows as it is.',
  /** What was entered doesn't fit its field, by what the server takes there. */
  unfit: {
    tooLong: 'It’s too long. Shorten it to {most} characters, and save again.',
    empty: 'Something is still empty. Fill it in, and save again.',
    tooShort: 'It’s too short. Write at least {least} characters, and save again.',
    tooLarge: 'That number is too large. It can be {most} at most.',
    tooSmall: 'That number is too small. It can be no less than {least}.',
    tooManyOf: 'That is too many at once. It takes {most} at most.',
    tooFew: 'Choose at least {least}, and save again.',
    day: 'That isn’t a day on the calendar. Enter it again.',
    address: 'That isn’t an email address. Write it again.',
    link: 'That isn’t a web address. Copy it again, from https on.',
    /** The page asks for what the server doesn't know, as one that was open while a new version came. */
    other: 'This page may have been open since before an update. Load it again, then save.',
  },
};
