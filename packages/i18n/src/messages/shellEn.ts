import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** The words every page shares: the common buttons, invitations, search, the app's frame, the account and settings, in English. `shellAr.ts` has exactly the same shape; `en.ts` spreads it in, so its keys are the messages' own. */
export const shellEn = {
  common: {
    appName: 'Almodeer',
    /** Under an empty date field: the forms it reads. */
    dateHint: 'For example 24 March 2027 or 2027-03-24',
    tagline: 'Every project needs a manager.',
    cancel: 'Cancel',
    close: 'Close',
    /** How much of Deputy’s draft passed code’s checks (`keptDroppedText`): the second part only when something was dropped. */
    kept: 'Kept {kept}',
    keptDropped: 'Kept {kept}, dropped {dropped}',
    copy: 'Copy',
    done: 'Done',
    back: 'Back',
    retry: 'Try again',
    /** A button repeated on every row of a list, named with its row: "Set the date: Production release". */
    rowAction: '{action}: {label}',
    loading: 'Loading',
    details: 'Details',
    errorTitle: 'This didn’t load',
    /** Only when the server could not be reached: `readErrorText` chooses between these three. */
    errorBody: 'Check your connection and try again.',
    errorOurs: 'Something went wrong on our side. Try again in a moment.',
    errorAgain: 'Try again in a moment.',
    offline: 'You’re offline. Pages you’ve already opened stay readable. Changes can’t be saved until you’re back online.',
    saveOffline: 'You’re offline. Nothing was saved.',
    saveUnanswered: 'No answer came back. Check your connection, then look whether this was saved.',
    titleNeeded: 'Write a title.',
    notAllowed: 'Your role doesn’t allow this.',
    notFound: 'This isn’t here, or it isn’t shared with you.',
  },
  /** An address that is no page of Almodeer. */
  unknownPage: {
    title: 'There is no page at this address',
    body: 'The link may be old, or mistyped.',
    open: 'Go to Today',
  },
  invitation: {
    title: 'You’ve been invited',
    toProject: '{name} invited you to {project} as {role}.',
    toOrg: '{name} invited you to join {org}.',
    accept: 'Accept invitation',
    notFound: 'This invitation isn’t for this account, or it has expired or been withdrawn.',
    unconfirmed: 'Your sign-in didn’t confirm that {email} is yours, so invitations sent to it can’t be opened. Ask the person who invited you to send the invitation to another address, one your Google or Microsoft sign-in confirms.',
    staysGuest: 'You take part in this organisation for a client or vendor, so you can’t join it as a member. Ask {name} to invite you as a representative of your own organisation.',
    /** An invitation that names no one here, has ended or was withdrawn: the page claims no invitation, and leads nowhere in particular. */
    cannotOpen: 'This invitation can’t be opened',
    toApp: 'Go to Almodeer',
  },
  palette: {
    label: 'Command palette',
    placeholder: 'Search or jump to…',
    goTo: 'Go to',
    documents: 'Documents',
    people: 'People',
    passages: 'Passages',
    actions: 'Actions',
    /** With nothing in the list, once the records were searched: where, what that search leaves out, and Ask while it is offered. */
    none: 'No record has all of these words in {scope}.',
    anyProject: 'any of your projects',
    tasksApart: 'Tasks and commitments are searched in one project at a time.',
    askMay: 'Ask may still find an answer.',
    tooShort: 'Write at least two letters to search the records.',
    failed: 'Search didn’t work. Try again.',
    hint: '↑↓ to move · ↵ to open · esc to close',
    projects: 'Switch project',
    organisations: 'Switch organisation',
  },
  account: {
    menu: 'Account and settings',
    language: 'Language',
    appearance: 'Appearance',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    signOut: 'Sign out',
    organisation: 'Organisation',
    /** What a client or vendor calls the supplier's organisation they are a guest in. */
    projectTeam: 'Project team',
    personal: 'Personal',
    about: 'About Almodeer',
  },
  /** The person's own settings, from the account menu (UX-59). */
  settings: {
    title: 'Settings',
    tagline: 'Your profile, language and appearance. They follow you to every project and device.',
    taglineKeys: 'Your profile, language and appearance, and keyboard shortcuts. They follow you to every project and device.',
    paletteDetail: 'Profile, language, appearance and keyboard shortcuts',
    paletteDetailPhone: 'Profile, language and appearance',
    profile: 'Profile',
    profileBody: 'Your name is shown with your comments, approvals and invitations. Each project’s team list keeps the name its project manager entered.',
    name: 'Name',
    email: 'Email',
    emailHelp: 'You sign in with this address.',
    saveName: 'Save name',
    nameSaved: 'Name saved.',
    nameNeeded: 'Write your name.',
    nameRefused: 'This name could not be used. Write it in up to 200 characters.',
    look: 'Language and appearance',
    lookBody: 'Saved to your account, so your other devices open the same way.',
    shortcuts: 'Keyboard shortcuts',
    shortcutsBody: 'Every shortcut on one sheet. Press ? anywhere to open it.',
    showShortcuts: 'Show keyboard shortcuts',
  },
  shell: {
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    darkAppearance: 'Dark appearance',
    projects: 'Projects',
    /** Under Projects in the sidebar, for someone on none yet who may start one. */
    noProject: 'No project yet',
    switcher: 'Organisations and projects',
    moreProjects: plural({ one: 'Show 1 more project', other: 'Show {count} more projects' }),
  },
};
