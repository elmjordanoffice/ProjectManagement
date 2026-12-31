import { isWeb } from '../ui/web';

/** Without a stream, as in the apps, what changed is asked for this often. */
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
export function listen(url: string, { again, on, live }: Heard): () => void {
  if (typeof EventSource === 'undefined') {
    const poll = setInterval(again, POLL_MS);
    return () => clearInterval(poll);
  }
  let ended = false;
  let source: EventSource | null = null;
  let reopen: ReturnType<typeof setTimeout> | null = null;
  let wait = REOPEN_FIRST_MS;
  const connect = () => {
    reopen = null;
    if (ended) return;
    const current = new EventSource(url, { withCredentials: true });
    source = current;
    current.addEventListener('ready', () => {
      wait = REOPEN_FIRST_MS;
      live?.(isWeb);
      again();
    });
    for (const [name, hear] of Object.entries(on)) current.addEventListener(name, (event) => hear((event as MessageEvent<string>).data));
    // After a dropped connection the browser reconnects by itself. When the server answers with an error instead (while it
    // restarts, or while its database is away) the browser gives up for good, so a new stream is opened here, waiting longer
    // each time.
    current.addEventListener('error', () => {
      live?.(false);
      if (ended || reopen || current.readyState !== EventSource.CLOSED) return;
      reopen = setTimeout(connect, wait);
      wait = Math.min(wait * 2, REOPEN_MAX_MS);
    });
  };
  connect();
  return () => {
    ended = true;
    if (reopen) clearTimeout(reopen);
    source?.close();
    live?.(false);
  };
}
