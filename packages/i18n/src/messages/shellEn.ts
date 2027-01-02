/** The words every page shares: the common buttons, invitations, search, the app's frame, the account and settings, in English. `shellAr.ts` has exactly the same shape; `en.ts` spreads it in, so its keys are the messages' own. */
export const shellEn = {
  common: {
    appName: 'Almodeer',
    /** Under an empty date field: the forms it reads. */
    dateHint: 'For example 24 March 2027 or 2027-03-24',
    cancel: 'Cancel',
    close: 'Close',
    /** How much of Deputy’s draft passed code’s checks (`keptDroppedText`): the second part only when something was dropped. */
    kept: 'Kept {kept}',
    keptDropped: 'Kept {kept}, dropped {dropped}',
    done: 'Done',
    retry: 'Try again',
    /** A button repeated on every row of a list, named with its row: "Set the date: Production release". */
    rowAction: '{action}: {label}',
    loading: 'Loading',
    errorTitle: 'This didn’t load',
    /** Only when the server could not be reached: `readErrorText` chooses between these. */
    errorBody: 'Check your connection and try again.',
    errorOurs: 'Something went wrong on our side.',
    /** Other people's files are being made, read or sent, and there is no room for one more. */
    errorBusy: 'The server is busy just now. Try again in a moment.',
    offline: 'You’re offline. Pages you’ve already opened stay readable, and an answer about a task is kept and goes later. Nothing else can be saved until you’re back online.',
    saveOffline: 'You’re offline. Nothing was saved.',
    /** The same press, once the connection is back. */
    saveStayed: 'You were offline, so nothing was saved. Try again now.',
    saveUnanswered: 'No answer came back. Check your connection, then look whether this was saved.',
    /** More at once than the server takes in, such as a very large plan pasted or imported. */
    saveTooLarge: 'This is too much to send at once. Nothing was saved. Send it in smaller parts.',
    notAllowed: 'Your role doesn’t allow this.',
    notFound: 'This isn’t here, or it isn’t shared with you.',
  },
  /** An address that is no page of Almodeer: what looks for it, and the pages this person had open last. */
  unknownPage: {
    search: 'Search for it',
    were: 'Where you were',
    today: 'Back to Today',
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
    light: 'Light',
    dark: 'Dark',
    signOut: 'Sign out',
    personal: 'Personal',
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
