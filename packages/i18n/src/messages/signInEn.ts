/** The words of signing in (docs/ui/pages/sheets-states.md section 13). Its large thing is `headlines.signIn`. */
export const signInEn = {
  title: 'Sign in to Almodeer',
  work: 'Sign in with your work account',
  invited: 'You’ve been invited. Sign in with the address the invitation was sent to.',
  google: 'Continue with Google',
  microsoft: 'Continue with Microsoft',
  /** Beside the way in that was used last on this device; the short one is a phone's. */
  last: { other: 'Last used here', phone: 'Last used' },
  /** Why somebody is still here: what happened, and what to do. */
  wrong: {
    failed: { what: 'Sign-in didn’t work.', next: 'Choose an account and try again.' },
    cancelled: { what: 'Sign-in was cancelled.', next: 'Choose an account to continue.' },
    /** The address has an account that was opened with the other way in. */
    notLinked: { what: 'This address already has an account here, opened with a different sign-in.', next: 'Sign in the way you did before.' },
    notSetUp: { what: '{provider} sign-in isn’t set up on this server yet.', next: 'Ask your administrator.' },
    dev: { what: 'Sign-in didn’t work.', next: 'Try again.' },
  },
  /** Only where the server allows it: the people of the demo organisation. */
  dev: {
    title: 'Development sign-in',
    other: 'Another address',
    address: 'Email address',
    help: 'A new address gets an account, as a first sign-in with Google or Microsoft would.',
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
