/**
 * The screens of work in sprints (docs/delivery-and-agile.md sections 6 to 9 and 13), in English:
 * Plan → Backlog with its epics and releases, an item's sheet, Run → Sprint and its board, planning,
 * the close sheet, a release's page and the client's product owner's backlog. The sentences the
 * charts and figures make are in `agileEn.ts`; these are the labels, the buttons and the lines around
 * them. `sprintsAr.ts` has exactly the same shape. Code fills every count, date and name.
 */
export const sprintsEn = {

  item: {
    name: 'Name',
    answer: {
      acceptedBy: 'Accepted by {name}',
    },
  },

  request: {
    offered: 'Decided in scope: it can become a backlog item, shared with the party it came from.',
    add: 'Add to the backlog',
    added: 'Added to the backlog: {name}',
    addedToast: 'Added to the backlog.',
  },

  errors: {
    notInScope: 'Decide the request in scope first.',
    alreadyAdded: 'This request is already in the backlog.',
    sprintNotOpen: 'That sprint is closed or cancelled, so items no longer join or leave it.',
    badEstimate: 'An estimate is from 0 to 100, with one decimal.',
    notEnded: 'A sprint closes on or after its last day.',
    anotherActive: 'Another sprint is running. Close it first.',
    choicesDontMatch: 'The items changed since the sheet opened. Open it again.',
    noNextSprint: 'No sprint is planned after this one.',
    notDone: 'Only a done item is accepted or returned.',
    alreadyAccepted: 'This item is accepted already.',
    reasonRequired: 'Say why it is returned.',
    alreadyDelivered: 'This release is delivered already.',
    milestoneDelivered: 'The milestone this release delivers is delivered already.',
    dateInFuture: 'Choose a day that has come.',
    notAMilestone: 'Choose a milestone of the project.',
    boardShape: 'A board has 2 to 8 columns: the first for work not started, the last for work done, and one for work in progress.',
    columnHoldsItems: 'This column holds items. Choose a column of the same kind for them first.',
    changedElsewhere: 'Someone changed this meanwhile. It now shows as it is.',
    decisionOpen: 'A decision on this request is already open.',
    noSprints: 'Sprints and releases belong to a project whose work runs in sprints.',
    generic: 'That didn’t work. Try again.',
  },
};
