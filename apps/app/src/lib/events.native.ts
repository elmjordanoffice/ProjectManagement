import { AppState } from 'react-native';
import { eventLines } from './eventLines';
import { GIVEN_UP, type Events } from './events';
import { request } from './request.native';

/**
 * The server says that it is still there every 25 seconds (apps/server/src/live.ts). After twice that without a word the line is
 * dead, which a phone isn't told as it goes from one network to another.
 */
const SILENT_MS = 60_000;

/**
 * The server's stream of changes in the phone apps, which have no `EventSource`: an answer that never ends, read as it comes. While
 * the app isn't in front nothing is heard, and nothing is asked of the phone or the server. As it comes back the stream opens
 * again, and the page reads what it missed.
 */
export function openEvents(path: string): Events {
  const hears = new Map<string, ((event: { data: string }) => void)[]>();
  const say = (name: string, data = '') => hears.get(name)?.forEach((hear) => hear({ data }));
  let readyState = 0;
  let going: AbortController | null = null;

  const stop = () => {
    const was = going;
    going = null;
    was?.abort();
  };

  const hear = async () => {
    const mine = new AbortController();
    going = mine;
    let silence: ReturnType<typeof setTimeout> | undefined;
    const alive = () => {
      clearTimeout(silence);
      silence = setTimeout(() => mine.abort(), SILENT_MS);
    };
    try {
      alive();
      const answer = await request(path, { headers: { accept: 'text/event-stream' }, signal: mine.signal });
      const reader = answer.ok ? answer.body?.getReader() : undefined;
      if (reader) readyState = 1;
      const take = eventLines(say);
      while (reader) {
        const { done, value } = await reader.read();
        if (done || going !== mine) break;
        alive();
        take(value);
      }
    } catch {
      // The line broke, or it was let go: either way there is nothing more to hear on it.
    }
    clearTimeout(silence);
    // Closed, or left while the app isn't in front.
    if (going !== mine) return;
    // Whoever opened it opens another after a while (`stream.ts`).
    readyState = GIVEN_UP;
    going = null;
    inFront.remove();
    say('error');
  };

  const inFront = AppState.addEventListener('change', (state) => {
    if (state === 'background') stop();
    else if (state === 'active' && !going) void hear();
  });
  if (AppState.currentState !== 'background') void hear();

  return {
    addEventListener: (name, heard) => void hears.set(name, [...(hears.get(name) ?? []), heard]),
    get readyState() {
      return readyState;
    },
    close() {
      readyState = GIVEN_UP;
      inFront.remove();
      stop();
    },
  };
}
