import { describe, expect, it } from 'vitest';
import { askServer, serverOf, shown } from './address';

describe('the address somebody types for their server', () => {
  it.each([
    ['almodeer.example.com', 'https://almodeer.example.com'],
    ['  Almodeer.Example.com/ ', 'https://almodeer.example.com'],
    ['https://almodeer.example.com/invite/01a2?x=1#top', 'https://almodeer.example.com'],
    ['almodeer.example.com:8443/sign-in', 'https://almodeer.example.com:8443'],
    ['192.0.2.7:8080', 'https://192.0.2.7:8080'],
    ['\u2066almodeer.example.com\u2069', 'https://almodeer.example.com'],
    // Nobody is sent over an open line, whatever they typed.
    ['http://almodeer.example.com', 'https://almodeer.example.com'],
  ])('%s is %s', (typed, server) => expect(serverOf(typed)).toBe(server));

  it.each(['', '   ', 'almodeer', 'layla@example.com', 'https://layla:word@example.com', 'ftp://almodeer.example.com', 'the one at work', '.com', 'https://'])('%j is none', (typed) => expect(serverOf(typed)).toBeNull());

  it('is asked over an open line only where that very one is allowed', () => {
    const open = (address: string) => address === 'http://10.0.2.2:8787';
    expect(serverOf('http://10.0.2.2:8787', open)).toBe('http://10.0.2.2:8787');
    expect(serverOf('10.0.2.2:8787', open)).toBe('https://10.0.2.2:8787');
    expect(serverOf('http://10.0.2.3:8787', open)).toBe('https://10.0.2.3:8787');
  });

  it('is shown without what a person needn’t read', () => expect(shown('https://almodeer.example.com:8443')).toBe('almodeer.example.com:8443'));
});

describe('what is at that address', () => {
  const at = (answer: () => Response | Promise<Response>) => askServer('https://almodeer.example.com', undefined, async () => answer());
  const json = (body: unknown, url = '') => Object.defineProperty(Response.json(body), 'url', { value: url });
  const CONFIG = { providers: { google: true, microsoft: false, oidc: null }, devSignIn: false, devUsers: [] };

  it('is Almodeer, by its own address where it sends us on to it', async () => {
    expect(await at(() => json(CONFIG))).toEqual({ server: 'https://almodeer.example.com' });
    expect(await at(() => json(CONFIG, 'https://app.almodeer.example.com/api/config'))).toEqual({ server: 'https://app.almodeer.example.com' });
  });

  it('is something else', async () => {
    expect(await at(() => new Response('<html>'))).toEqual({ why: 'other' });
    expect(await at(() => Response.json({ hello: 1 }))).toEqual({ why: 'other' });
    expect(await at(() => Response.json(null))).toEqual({ why: 'other' });
    expect(await at(() => new Response('', { status: 404 }))).toEqual({ why: 'other' });
  });

  it('is nothing that answers, or a server that is away', async () => {
    expect(await at(() => Promise.reject(new TypeError('no way there')))).toEqual({ why: 'silent' });
    expect(await at(() => new Response('', { status: 502 }))).toEqual({ why: 'silent' });
  });
});
