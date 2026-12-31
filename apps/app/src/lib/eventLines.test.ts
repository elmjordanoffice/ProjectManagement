import { describe, expect, it } from 'vitest';
import { eventLines } from './eventLines';

/** What is heard of these words where they arrive in pieces of so many bytes. */
function heard(text: string, size: number): [string, string][] {
  const said: [string, string][] = [];
  const take = eventLines((name, data) => said.push([name, data]));
  const bytes = new TextEncoder().encode(text);
  for (let at = 0; at < bytes.length; at += size) take(bytes.slice(at, at + size));
  return said;
}

const STREAM = 'event: ready\ndata: {}\n\n: still here\n\nevent: presence\ndata: {"viewers":[{"name":"نادية كرم"}]}\n\nevent: plan\ndata: {"version":4}\n\n';

describe('events from the server, read by hand', () => {
  it.each([1, 2, 3, 7, 1000])('are whole however the bytes arrive (%i at a time), and its sign of life says nothing', (size) => {
    expect(heard(STREAM, size)).toEqual([
      ['ready', '{}'],
      ['presence', '{"viewers":[{"name":"نادية كرم"}]}'],
      ['plan', '{"version":4}'],
    ]);
  });

  it('are said once they are whole, and not before', () => {
    expect(heard('event: plan\ndata: {"version":4}\n', 5)).toEqual([]);
  });

  it('may hold several lines, end their lines as Windows does, and have no name', () => {
    expect(heard('data: one\r\ndata: two\r\n\r\n', 4)).toEqual([['message', 'one\ntwo']]);
  });
});
