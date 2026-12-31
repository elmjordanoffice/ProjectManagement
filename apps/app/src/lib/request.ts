import { apiUrl } from './config';

/** Asks the server something at a path of its own, as whoever is signed in: a browser sends its cookie by itself. The phones' is `request.native.ts`. */
export const request = (path: string, init?: RequestInit): Promise<Response> => fetch(`${apiUrl()}${path}`, { ...init, credentials: 'include' });
