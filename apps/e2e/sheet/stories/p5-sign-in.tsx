import { useState } from 'react';
import type { ServerConfig } from '@/lib/auth';
import { NotLoaded } from '@/kit';
import { local } from '@/lib/local';
import { Centered, Launch } from '@/shell/Launch';
import SignInRoute from '../../../app/app/sign-in';
import { playServer } from '../net';
import { served } from '../served';
import type { Stories } from '../story';

/** Signing in, on a server that has Google's and Microsoft's accounts set up, and on one for development. */

type Person = ServerConfig['devUsers'][number];
const person = (name: string, orgRole: Person['orgRole'], projectRole: Person['projectRole'] = null): Person => ({ email: `${name.split(' ')[0]!.toLowerCase()}@sarab.example`, name, orgRole, projectRole });
const PEOPLE = [
  person('Faris Nasser', 'owner'),
  person('Noura Al-Faisal', 'portfolio_lead'),
  person('Layla Haddad', 'member', 'manager'),
  person('Hana Aziz', 'member', 'co_manager'),
  person('Yousef Karim', 'member', 'team'),
  person('Omar Saleh', 'member', 'sponsor'),
  person('Maha Qasim', 'admin'),
  person('Salma Rahman', 'guest', 'client_rep'),
  person('Rami Aoun', 'guest', 'vendor_rep'),
  person('Reem Khatib', 'guest'),
  person('Lina Farouk', 'member'),
];

const LIVE: ServerConfig = { providers: { google: true, microsoft: true, oidc: null }, devSignIn: false, devUsers: [] };
/** A copy whose organisation has a sign-in service of its own. */
const OWN: ServerConfig = { providers: { google: false, microsoft: true, oidc: 'Sarab ID' }, devSignIn: false, devUsers: [] };
/** Nobody has set a way in up yet. */
const NONE: ServerConfig = { ...LIVE, providers: { google: false, microsoft: false, oidc: null } };
const DEV: ServerConfig = { providers: { google: false, microsoft: false, oidc: null }, devSignIn: true, devUsers: PEOPLE };

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

/** The server's part: what it has set up, that nobody is signed in, and what it says to a sign-in. */
function answer(config: ServerConfig | 'down' | 'slow', signsIn: 'fails' | 'slow') {
  playServer((asked) => {
    const url = asked instanceof Request ? asked.url : String(asked);
    if (/\/api\/config/.test(url)) return config === 'slow' ? new Promise(() => undefined) : config === 'down' ? json(503, {}) : json(200, config);
    if (/get-session/.test(url)) return json(200, null);
    return signsIn === 'slow' ? new Promise(() => undefined) : json(500, { message: 'failed' });
  });
}

function page(config: ServerConfig | 'down' | 'slow', { params, last, signsIn = 'fails' }: { params?: Record<string, string>; last?: 'google' | 'microsoft'; signsIn?: 'fails' | 'slow' } = {}) {
  return served({ at: '/sign-in', params, outside: true, answers: {} }, function Page() {
    useState(() => {
      answer(config, signsIn);
      local.set('lastWayIn', last ?? null);
    });
    return <SignInRoute />;
  });
}

const stories: Stories = {
  /** Nobody signed in on this device before. */
  first: page(LIVE),
  /** Microsoft was the last way in here, so it stands first. */
  last: page(LIVE, { last: 'microsoft' }),
  going: page(LIVE, { last: 'google', signsIn: 'slow' }),
  failed: page(LIVE, { last: 'google', params: { error: 'state_mismatch' } }),
  cancelled: page(LIVE, { last: 'google', params: { error: 'access_denied' } }),
  joined: page(LIVE, { params: { error: 'account_not_linked' } }),
  own: page(OWN),
  none: page(NONE),
  notInvited: page(OWN, { params: { error: 'not_invited' } }),
  notConfirmed: page(OWN, { params: { error: 'email_not_confirmed' } }),
  invited: page(LIVE, { params: { next: '/invite/01a2b000-0000-7000-8000-000000000001' } }),
  /** The demo: no account is set up, so its people are the only way in and stand open. */
  dev: page(DEV),
  /** For development beside a work account: its people stand folded. */
  folded: page({ ...LIVE, devSignIn: true, devUsers: PEOPLE }, { last: 'google' }),
  loading: page('slow'),
  down: page('down'),
  /** While the app opens for somebody who is signed in. */
  opening: served({ at: '/', outside: true, answers: {} }, () => <Launch />),
  /** It couldn't be opened. */
  notOpened: served({ at: '/', outside: true, answers: {} }, () => (
    <Centered>
      <NotLoaded error={new Error('Failed to fetch')} onRetry={() => undefined} />
    </Centered>
  )),
};

export default stories;
