import { GIVEN_UP, openEvents, type Events } from './events';

/** Without a stream, what changed is asked for this often. */
const POLL_MS = 15_000;
/** How long to wait before opening the stream again after the server refused it; the wait doubles each time, up to a minute. */
const REOPEN_FIRST_MS = 3_000;
const REOPEN_MAX_MS = 60_000;

export interface Heard {
  /** Everything from here on is heard, for the first time or again, so whatever was missed meanwhile is read. Without a stream, every 15 seconds. */
  again: () => void;
  /** What each event of the server's does, given what came with it. */
  on: Readonly<Record<string, (data: string) => void>>;
  /** Whether changes are heard as they happen. */
  live?: (on: boolean) => void;
}

/** Hears a page's changes from the server for as long as it is open. Gives back what closes it. */
export function listen(path: string, { again, on, live }: Heard): () => void {
  let ended = false;
  let source: Events | null = null;
  let poll: ReturnType<typeof setInterval> | null = null;
  let reopen: ReturnType<typeof setTimeout> | null = null;
  let wait = REOPEN_FIRST_MS;
  const connect = () => {
    reopen = null;
    if (ended) return;
    const current = openEvents(path);
    source = current;
    if (!current) {
      poll = setInterval(again, POLL_MS);
      return;
    }
    current.addEventListener('ready', () => {
      wait = REOPEN_FIRST_MS;
      live?.(true);
      again();
    });
    for (const [name, hear] of Object.entries(on)) current.addEventListener(name, (event) => hear(event.data));
    // After a dropped connection a browser reconnects by itself. When the server answers with an error instead (while it
    // restarts, or while its database is away) it gives up for good, and a phone does so after any of the two. So a new stream is
    // opened here, waiting longer each time.
    current.addEventListener('error', () => {
      live?.(false);
      if (ended || reopen || current.readyState !== GIVEN_UP) return;
      reopen = setTimeout(connect, wait);
      wait = Math.min(wait * 2, REOPEN_MAX_MS);
    });
  };
  connect();
  return () => {
    ended = true;
    if (reopen) clearTimeout(reopen);
    if (poll) clearInterval(poll);
    source?.close();
    live?.(false);
  };
}
