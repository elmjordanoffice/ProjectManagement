/**
 * New projects and how the work runs (docs/delivery-and-agile.md sections 3, 4 and 5), in English: the
 * approaches with the line under each, the built-in templates, the card that asks for the approach
 * with Deputy's suggestion or the passages code finds, and the navigation words each approach adds.
 * `projectsAr.ts` has exactly the same shape. "How the work runs" replaces "Delivery approach"
 * (decision E46). Code fills every name, clause and count.
 */
import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

export const projectsEn = {
  howTheWorkRuns: 'How the work runs',
  /** The New project sheet's choice, and the card's question. */
  howTheWorkWillRun: 'How the work will run',
  approaches: {
    step_by_step: 'Step by step',
    sprints: 'Sprints',
    mixed: 'Mixed',
    flow: 'Continuous flow',
    /** Offered when a contract was added with Deputy on: the suggestion comes from the reading. */
    later: 'Decide after the contract is read',
  },
  approachLines: {
    step_by_step: 'Phases and milestones in order, planned ahead.',
    sprints: 'The team builds in short sprints from an ordered backlog, and the plan is refined each sprint.',
    mixed: 'Phases and contract milestones outside; sprints inside the phases you choose.',
    flow: 'Work is pulled through a board with limits, with no sprints.',
    later: 'The project reads as Step by step until you choose.',
  },
  templates: {
    blank: { name: 'Blank', line: 'Choose how the work runs in the next step.' },
    step_by_step: { name: 'Step by step', line: 'Phases and milestones in order, like a contract schedule.' },
    sprints: { name: 'Sprints', line: 'Work in short sprints from an ordered backlog.' },
    mixed: { name: 'Mixed', line: 'Phases and milestones outside, sprints inside the phases you choose.' },
    flow: { name: 'Continuous flow', line: 'Pull work through a board with limits, with no sprints.' },
  },
  /** The definition of done's lines a template sets. */
  doneLines: { meets_criteria: 'Meets its acceptance criteria.' },
  fromTemplate: 'From the template',
  fromTemplateNamed: 'From the template {name}',
  suggestion: {
    title: 'Choose how the work will run.',
    suggests: 'Deputy suggests: {approach}.',
    suggested: 'Suggested',
    choose: 'Choose',
    nothingKept: 'Deputy’s suggestion did not pass its checks, so nothing is suggested.',
    /** With Deputy off: the passages code found by its list of words. */
    passages: 'Passages that bear on it',
    noPassages: 'No passage of the contract uses the words that bear on how the work runs.',
  },
  /** The project's short code, made from its name. */
  code: { label: 'Short code', hint: 'Two to five capital letters, unique in the organisation.' },

  /** The card that asks the project manager to choose, on Today and in Project settings (section 4.4). */
  choose: {
    reading: 'Deputy suggests once the contract is read.',
    suggesting: 'Deputy is reading the contract for how the work could run.',
    stopped: 'Deputy’s suggestion stopped before it finished, so nothing is suggested.',
    nothing: 'Nothing is suggested. Choose the way that fits the contract.',
    clause: 'Clause {clause}',
    passage: 'Clause {clause} of {document}',
    passageUnnumbered: 'A passage of {document}',
    quoteLabel: 'The words cited',
    chooseNamed: 'Choose {approach}',
    chosen: 'How the work runs: {approach}.',
    later: 'You can choose later in Project settings.',
  },

  /** The New project sheet (section 4.2). */
  newProject: {
    title: 'New project',
    stepOf: 'Step {step} of 3',
    steps: { start: 'Start from', about: 'About the project', people: 'Who is on it' },
    next: 'Next',
    create: 'Create the project',
    templates: 'A template',
    contract: 'The contract',
    addContract: 'Add the contract and its annexes',
    noContract: 'No contract yet',
    contractHelp: 'Word or PDF files with their text, not scans. They are added once the project is created, and Deputy reads them.',
    fileKinds: { contract: 'Contract', annex: 'Annex' },
    fileKind: 'What it is: {name}',
    removeFile: 'Remove {name}',
    name: 'Name',
    client: 'Client',
    clientHelp: 'The organisation the contract is with.',
    ourParty: 'Our side',
    start: 'Start',
    contractDate: 'Contract date',
    contractDateHelp: 'The date the contract sets for the whole of the work.',
    approachFromTemplate: 'From the template {name}',
    laterOffered: 'Offered once a contract is added and Deputy is on, because the suggestion comes from reading it.',
    nameNeeded: 'Give the project a name.',
    codeNeeded: 'Two to five capital letters, A to Z.',
    codeTaken: 'Another project here uses {code}. Choose another.',
    finishBeforeStart: 'The contract date is before the start.',
    manager: 'Project manager',
    me: 'Me',
    someoneElse: 'Someone else',
    chooseManager: 'Who manages it',
    managerAdds: 'The project manager adds the contract and the rest of the team once the project is created. You hold no role on it.',
    people: 'People',
    peopleHelp: 'Each person with an email gets an invitation link for you to send. Someone without an email joins with no account.',
    addPerson: 'Add someone',
    personName: 'Name',
    personEmail: 'Email (optional)',
    personTitle: 'Job title (optional)',
    personRole: 'Role',
    removePerson: 'Remove {name}',
    personNeedsName: 'Give their name.',
    emailInvalid: 'Check the email address.',
    approachNeeded: 'Choose how the work will run.',
    added: '{name} is on the list.',
    edit: 'Change {name}',
    personTitleSheet: 'Someone on the project',
    addToList: 'Add to the list',
    template: 'Template: {name}',
    clientNeeded: 'Give the client’s name in step 2 to add its representatives.',
    duplicateEmail: 'Someone else here has this email.',
    clientPart: 'Does the client take part in the sprints?',
    rolesLater: 'Choose the product owner and the team lead in Project settings, under How the work runs, once they have joined.',
    readyReading: '{name} is ready. The contract is being read.',
    ready: '{name} is ready.',
    invitationsMade: plural({ one: '1 invitation is ready to send, on Team and roles.', other: '{count} invitations are ready to send, on Team and roles.' }),
    invitationFailed: 'The invitation for {email} was not made. Invite them from Team and roles.',
    uploadFailed: '{file} was not added. Add it again from Documents.',
    notAllowed: 'Your organisation lists who creates projects, and you are not on its list. Ask an owner or administrator.',
    guestNever: 'Guests do not create projects.',
    noProjectsBody: 'Start a project from its contract, or from a template.',
  },

  /** How the work runs, in Project settings (section 5.4); the settings' own names are in agile.settings. */
  settings: {
    body: 'How the team plans and delivers the work.',
    approach: 'The approach',
    notChosen: 'Not chosen yet, so the project reads as Step by step.',
    chosenBy: 'Chosen by {name}, {date}',
    change: 'Change',
    changeTitle: 'How the work runs',
    conversion: 'Work already runs this way, so another approach needs a conversion.',
    weeks: plural({ one: '1 week', other: '{count} weeks' }),
    none: 'Not named yet',
    clientRep: '{name}, for the client',
    noLines: 'No lines yet.',
    linesHelp: 'Up to 12 lines, each a condition every item meets to be done.',
    addLine: 'Add a line',
    lineLabel: 'Line {number}',
    removeLine: 'Remove line {number}',
    save: 'Save',
    saved: 'Saved.',
    pmOnly: 'Only the project manager changes how the work runs.',
    linesWho: 'The managers and the team lead change the definition of done.',
    changedElsewhere: 'Someone changed this meanwhile. It now shows their change.',
    refused: {
      productOwner: 'That person cannot be the product owner: they need an account and a role on the team, or to represent the client while the client takes part.',
      teamLead: 'That person cannot lead the team: they need an account on our side and a role of team member, co-manager or project manager.',
      conversionNeeded: 'Work already runs this way, so another approach needs a conversion: choose Convert to see what moves before it does.',
      scheduleNeedsConversion:
        'The Schedule already holds tasks, and in Sprints or Continuous flow they would move into the backlog, which is a conversion. Keep Step by step and choose Convert to see what moves before it does, or choose Mixed to keep them in the Schedule and run new phases in sprints.',
      badLines: 'Each line holds 1 to 200 characters, and there are at most 12.',
    },
  },

  /** The Organisation area (section 4.7; UX-42). */
  organisation: {
    title: 'Organisation',
    pages: { members: 'Members', projects: 'Projects', templates: 'Templates', settings: 'Settings' },
    members: plural({ one: '1 member', other: '{count} members' }),
    guests: plural({ one: '1 guest', other: '{count} guests' }),
    memberList: {
      roleChanged: '{name} is now {role}.',
      removeTitle: 'Remove {name}?',
      removeBody: '{name}’s roles on every project here end. What they wrote stays, under their name.',
      removed: '{name} was removed.',
      guestsTitle: 'Guests',
      guestsBody: 'Guests represent a client or vendor, and are invited to a project for their side.',
      refused: {
        lastOwner: 'The organisation keeps at least one owner. Make someone else an owner first.',
        ownerOnly: 'Only an owner changes an owner.',
        alreadyMember: 'That person is already a member.',
        alreadyInvited: 'That person is already invited.',
        notYourself: 'You cannot remove yourself.',
      },
    },
    templateList: {
      saveBody: 'A template keeps the project’s outline, its durations and links, and how its work runs. Never its people, dates, deadlines, progress, notes or entries.',
      name: 'Name',
      line: 'When to use it',
      saved: '{name} is saved as a template.',
      madeFrom: 'From {project}, saved by {name} on {date}',
      madeBy: 'Saved by {name} on {date}',
      retireTitle: 'Retire {name}?',
      retireBody: 'It is no longer offered for new projects. Projects made from it keep what it gave them.',
      retired: '{name} is retired.',
    },
    settingsForm: {
      changedElsewhere: 'Someone changed these meanwhile. They now show their change.',
    },
  },

  /** "Add the contract's milestones" on Plan → Schedule (section 4.6). */
  milestones: {
    add: 'Add the contract’s milestones',
    title: 'Add the contract’s milestones',
    body: 'One milestone for each confirmed milestone of the contract, with its date and clause, owed to {party}.',
    bodyNoClient: 'One milestone for each confirmed milestone of the contract, with its date and clause.',
    onSchedule: 'On the Schedule',
    needsRule: 'Needs a date from its rule',
    needsRuleBody: 'These are added once their rule is confirmed and gives a date.',
    addCount: plural({ one: 'Add 1 milestone', other: 'Add {count} milestones' }),
    added: plural({ one: '1 milestone added.', other: '{count} milestones added.' }),
    undo: 'Undo',
    undone: 'The milestones were taken out again.',
    nothing: 'Every confirmed milestone with a date is on the Schedule.',
    clause: 'Clause {clause}',
  },
};
