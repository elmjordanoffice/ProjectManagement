import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import superjson from 'superjson';
import type { PickedFile } from '../lib/files';
import { changesGoing } from '../lib/heard';
import { setRequestOrg } from '../lib/trpc';
import type { FileRow } from './form';
import { projectIn } from './project';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
vi.mock('expo-document-picker', () => ({}));

/** What follows a new project goes on while the person is somewhere else in the app, and belongs where it was begun. */
const HERE = '01a2309e-0000-7000-8000-00000000000a';
const ELSEWHERE = '01a2309e-0000-7000-8000-00000000000b';
const file = (name: string): FileRow<PickedFile> => ({ key: name, kind: 'annex', name, file: { name, size: 1, uri: '', mimeType: null, file: new File(['.'], name) } });
const person = (name: string) => ({ personId: name, email: `${name}@example.com`, role: 'consultant' as const, partyId: null });
const input = { name: 'Refill app', people: [{ name: 'dana' }, { name: 'omar' }] } as unknown as Parameters<ReturnType<typeof projectIn>['start']>[0];

let sent: { what: string; org: string | null }[];
/** For each file, whether it was said that an earlier press for it had no good answer. */
let again: boolean[];
/** `refuses`: what the server doesn't take. */
function server(refuses: (what: string) => boolean = () => false) {
  sent = [];
  again = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const what = new URL(url, 'http://app').pathname.split('/').pop()!;
    sent.push({ what, org: new Headers(init.headers).get('x-almodeer-org') });
    if (what === 'documents') again.push((init.body as FormData).get('again') === '1');
    // Another organisation is opened as soon as the project is asked for.
    setRequestOrg(ELSEWHERE);
    const no = refuses(what);
    if (what === 'documents') return Response.json(no ? { error: 'too_large' } : { id: 'd' }, { status: no ? 413 : 201 });
    const made = what === 'newProject.create' ? { projectId: 'p', joined: true, people: [person('dana'), person('omar')] } : { id: 'i' };
    return Response.json([no ? { error: superjson.serialize({ message: 'notAllowed', code: -32600, data: { code: 'FORBIDDEN', httpStatus: 403 } }) } : { result: { data: superjson.serialize(made) } }], { status: no ? 403 : 200 });
  });
}

beforeEach(() => setRequestOrg(HERE));
afterEach(() => {
  setRequestOrg(null);
  vi.unstubAllGlobals();
});

describe('a new project whose person opens another organisation meanwhile', () => {
  it('has its people invited and its files sent in the one it was begun in', async () => {
    server();
    const made = await projectIn(HERE).start(input, [file('contract.pdf'), file('scope.pdf')], () => undefined);
    expect(sent).toEqual(['newProject.create', 'invitations.create', 'invitations.create', 'documents', 'documents'].map((what) => ({ what, org: HERE })));
    expect(made).toMatchObject({ invited: ['dana', 'omar'], notInvited: [], uploaded: 2, notUploaded: [] });
    expect(again).toEqual([false, false]);
  });

  it('has what was left out tried again there too', async () => {
    server((what) => what !== 'newProject.create');
    const { start, invite, upload } = projectIn(HERE);
    const left = await start(input, [file('contract.pdf')], () => undefined);
    expect([left.notInvited.length, left.notUploaded.length]).toEqual([2, 1]);
    server();
    const invited = await invite(left, left.notInvited[0]!);
    const whole = await upload(invited, invited.notUploaded[0]!);
    expect(sent).toEqual([{ what: 'invitations.create', org: HERE }, { what: 'documents', org: HERE }]);
    expect(whole).toMatchObject({ invited: ['dana'], uploaded: 1, notUploaded: [] });
    // The file may be there after all, where only the answer was lost.
    expect(again).toEqual([true]);
  });

  it('is one change on its way until the last of it has gone', async () => {
    server();
    let there = false;
    const all = projectIn(HERE).start(input, [file('contract.pdf')], () => (there = true));
    while (!there) await new Promise((resolve) => setTimeout(resolve, 0));
    // Its project exists, and everything that follows it is still to come.
    const still: boolean[] = [];
    for (let i = 0; i < 3; i++) await Promise.resolve().then(() => still.push(changesGoing()));
    expect(still).toEqual([true, true, true]);
    await all;
    expect(changesGoing()).toBe(false);
  });
});
