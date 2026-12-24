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
    goTo: 'Go to',
    documents: 'Documents',
    people: 'People',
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
    personal: 'Personal',
    about: 'About Almodeer',
  },
  /** The person's own settings, from the account menu (UX-59). */
  settings: {
    title: 'Settings',
    paletteDetail: 'Profile, language, appearance and keyboard shortcuts',
    paletteDetailPhone: 'Profile, language and appearance',
  },
  shell: {
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    switcher: 'Organisations and projects',
  },
};
