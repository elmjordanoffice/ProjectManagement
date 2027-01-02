import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appStateStandIn } from './phoneStandIn';

const phone = appStateStandIn();
/** The answers the server has begun, each with what writes to it and ends it. */
let streams: { path: string; say: (text: string) => void; end: () => void; gone: () => boolean }[];
let refuses = false;

vi.mock('react-native', () => ({ AppState: phone.AppState }));
vi.mock('./request.native', () => ({
  request: async (path: string, { signal }: { signal: AbortSignal }) => {
    if (refuses) return new Response('', { status: 503 });
    let writer!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (it) => void (writer = it) });
    signal.addEventListener('abort', () => writer.error(new Error('Aborted')));
    streams.push({ path, say: (text) => writer.enqueue(new TextEncoder().encode(text)), end: () => writer.close(), gone: () => signal.aborted });
    return new Response(body);
  },
}));
const { openEvents } = await import('./events.native');
// What Metro gives a phone in its place.
vi.mock('./events', () => ({ GIVEN_UP: 2, openEvents: (path: string) => openEvents(path) }));
const { listen } = await import('./stream');

const settled = () => vi.advanceTimersByTimeAsync(0);
let heard: string[];
let close: () => void;

beforeEach(async () => {
  vi.useFakeTimers();
  phone.AppState.currentState = 'active';
  streams = [];
  heard = [];
  refuses = false;
  close = listen('/api/live?org=one', { ready: (quiet) => heard.push(`quiet for ${quiet}`), refused: () => heard.push('refused'), on: { changed: (data) => heard.push(`changed ${data}`) } });
  await settled();
});
afterEach(() => {
  close();
  vi.useRealTimers();
});

const ready = async (at: number) => {
  streams[at]!.say('event: ready\ndata: {"quiet":40}\n\n');
  await settled();
};

describe('hearing changes in the phone app', () => {
  it('hears them as they happen', async () => {
    await ready(0);
    streams[0]!.say('event: changed\ndata: {"project":null}\n\n');
    await settled();
    expect(streams[0]!.path).toBe('/api/live?org=one');
    expect(heard).toEqual(['quiet for 40', 'changed {"project":null}']);
  });

  it('lets go while the app isn’t in front, and reads what it missed as it comes back', async () => {
    await ready(0);
    phone.goes('inactive');
    expect(streams[0]!.gone()).toBe(false);
    phone.goes('background');
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(streams[0]!.gone()).toBe(true);
    expect(streams).toHaveLength(1);
    phone.goes('active');
    await settled();
    await ready(1);
    expect(heard).toEqual(['quiet for 40', 'quiet for 40']);
  });

  it('opens it again after a while where it broke, or where the server refused', async () => {
    await ready(0);
    refuses = true;
    streams[0]!.end();
    await settled();
    expect(heard).toEqual(['quiet for 40', 'refused']);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(streams).toHaveLength(1);
    refuses = false;
    await vi.advanceTimersByTimeAsync(6_000);
    expect(streams).toHaveLength(2);
  });

  it('takes a line for dead on which even the server’s sign of life has stopped', async () => {
    await ready(0);
    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(25_000);
      streams[0]!.say(': still here\n\n');
      await settled();
    }
    expect(streams[0]!.gone()).toBe(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(streams[0]!.gone()).toBe(true);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(streams).toHaveLength(2);
  });

  it('leaves nothing behind once the page is closed', async () => {
    await ready(0);
    close();
    await settled();
    expect(streams[0]!.gone()).toBe(true);
    expect(phone.listeners.size).toBe(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(streams).toHaveLength(1);
  });
});
