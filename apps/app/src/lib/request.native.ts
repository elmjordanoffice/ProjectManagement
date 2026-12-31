import { asks } from '../phone/opened.native';
import { apiUrl } from './config.native';
import { signedInAs } from './safe.native';

/**
 * Asks the server something at a path of its own, as whoever is signed in. The session is in the phone's safe, so it is put in by
 * hand, and the system's own cookies are left out of it. Where no answer comes, that is said as a browser says it: what a phone
 * says differs with the system and its version, and a page tells a person from it that the server wasn't reached.
 */
export async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const answered = asks(path);
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(await signedInAs())) headers.set(name, value);
  try {
    const answer = await fetch(`${apiUrl()}${path}`, { ...init, headers, credentials: 'omit' });
    answered();
    return answer;
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new TypeError('Failed to fetch', { cause: error });
  }
}
