import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import superjson from 'superjson';
import { setRequestOrg } from '../lib/trpc';
import { startIn } from './project';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

/** Starting a project is one request, and belongs where the project was begun, wherever the person is by then. */
const HERE = '01a2309e-0000-7000-8000-00000000000a';
const ELSEWHERE = '01a2309e-0000-7000-8000-00000000000b';
const input = { name: 'Refill app', files: ['contract'], people: [{ name: 'Dana' }, { name: 'Omar' }] } as unknown as Parameters<typeof startIn>[1];

let sent: { what: string; org: string | null; files: unknown }[];
const server = (answer: object, status = 200) =>
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Record<string, { json: { files: unknown } }>;
    sent.push({ what: new URL(url, 'http://app').pathname.split('/').pop()!, org: new Headers(init.headers).get('x-almodeer-org'), files: body['0']!.json.files });
    return Response.json([answer], { status });
  });

beforeEach(() => {
  sent = [];
  // Another organisation is opened as soon as the project was begun here.
  setRequestOrg(ELSEWHERE);
});
afterEach(() => {
  setRequestOrg(null);
  vi.unstubAllGlobals();
});

describe('starting a project', () => {
  it('is one request, in the organisation it was begun in, with the contract that waits there', async () => {
    server({ result: { data: superjson.serialize({ projectId: 'p', joined: true, invited: ['Dana'], notInvited: ['Omar'], already: false }) } });
    expect(await startIn(HERE, input)).toEqual({ id: 'p', name: 'Refill app', joined: true, notInvited: ['Omar'], already: false });
    expect(sent).toEqual([{ what: 'newProject.create', org: HERE, files: ['contract'] }]);
  });

  it('says why it was refused, and sends nothing else', async () => {
    server({ error: superjson.serialize({ message: 'filesChanged', code: -32600, data: { code: 'CONFLICT', httpStatus: 409 } }) }, 409);
    await expect(startIn(HERE, input)).rejects.toThrow('filesChanged');
    expect(sent).toHaveLength(1);
  });
});
