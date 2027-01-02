/** The words of signing in (docs/ui/pages/sheets-states.md section 13). Its large thing is `headlines.signIn`. */
export const signInEn = {
  title: 'Sign in to Almodeer',
  work: 'Sign in with your work account',
  invited: 'You’ve been invited. Sign in with the address the invitation was sent to.',
  /** They didn't sign out: where signing in leads, to the page they were on where there is one, and what they had written. */
  ended: { same: 'Sign in again to carry on from the same page.', other: 'Sign in again to carry on.', kept: 'What you wrote and hadn’t sent is kept for you.' },
  /** No work account can be used: the people of the demo organisation are the only way in, or there is none at all. */
  noWay: {
    demo: 'Signing in with a work account isn’t set up on this server yet. Choose who to sign in as.',
    title: 'There is no way to sign in here yet',
    body: 'Whoever looks after Almodeer in your organisation can add one.',
    again: 'Look again',
  },
  google: 'Continue with Google',
  microsoft: 'Continue with Microsoft',
  /** A sign-in service of the organisation's own, by the name its administrator gave it. */
  oidc: 'Continue with {provider}',
  /** Beside the way in that was used last on this device; the short one is a phone's. */
  last: { other: 'Last used here', phone: 'Last used' },
  /** Beside the one way that worked last, where the session ended. */
  otherWays: 'Sign in another way',
  /** Why somebody is still here: what happened, and what to do. */
  wrong: {
    failed: { what: 'Sign-in didn’t work.', next: 'Choose an account and try again.' },
    cancelled: { what: 'Sign-in was cancelled.', next: 'Choose an account to continue.' },
    /** The address has an account that was opened with the other way in. */
    notLinked: { what: 'This address already has an account here, opened with a different sign-in.', next: 'Sign in the way you did before.' },
    /** This copy opens accounts for invited people alone. */
    notInvited: { what: 'Almodeer is open to invited people here, and this account isn’t among them.', next: 'Ask for an invitation to the address you just used, then sign in again.' },
    /** The service didn't say that the address is theirs. */
    notConfirmed: { what: 'The sign-in didn’t confirm that this address is yours, so no account was opened.', next: 'Confirm it with the service you sign in with, or ask your administrator.' },
    dev: { what: 'Sign-in didn’t work.', next: 'Try again.' },
  },
  /** Only where the server allows it: the people of the demo organisation. */
  dev: {
    title: 'Development sign-in',
    other: 'Another address',
    address: 'Email address',
    help: 'A new address gets an account, as a first sign-in with a work account would.',
    lacking: 'An email address has an @ in it',
    go: 'Sign in',
  },
  /** The drawing beside it: a promise, today and where it is heading. Its days belong to no project. */
  example: {
    name: 'An example',
    today: 'Today',
    said: 'An example: {due} in the contract, and {lands} {how}',
    how: '{basis}, {late}',
  },
};
