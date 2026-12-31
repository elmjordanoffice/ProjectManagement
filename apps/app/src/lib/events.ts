import { apiUrl } from './config';

/** What a page hears from the server as it happens, as a browser's own `EventSource` gives it. */
export interface Events {
  addEventListener: (name: string, hear: (event: { data: string }) => void) => void;
  readonly readyState: number;
  close: () => void;
}

/** Its `readyState` once it has given up and won't try again by itself. */
export const GIVEN_UP = 2;

/** Opens the server's stream of changes at a path, as whoever is signed in. Null where there is no way to hear one. The phones' is `events.native.ts`. */
export const openEvents = (path: string): Events | null => (typeof EventSource === 'undefined' ? null : new EventSource(`${apiUrl()}${path}`, { withCredentials: true }));
