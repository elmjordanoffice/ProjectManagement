/**
 * Where the API lives. Production serves the app and the API from one origin, so this is empty.
 * The development web server sets EXPO_PUBLIC_API_URL to the API's own port. A phone is told it (`config.native.ts`).
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

/** What stands before the path of everything that is asked of the server, or shown from it. */
export const apiUrl = (): string => API_URL;

/** What stands before the path of a page, in a link that somebody else opens. */
export const siteUrl = (): string => window.location.origin;
