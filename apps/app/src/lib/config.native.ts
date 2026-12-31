import { local } from './local';

/**
 * Which copy of Almodeer the phone app talks to: the one the person named (`server.native.ts`), or else the one the app was built
 * for. Empty where there is neither, and the app then asks before anything else. The server gives the pages too, so a link to one
 * begins as a question to the server does.
 */
const BUILT_FOR = process.env.EXPO_PUBLIC_API_URL ?? '';

export const apiUrl = (): string => local.get('server') ?? BUILT_FOR;
export const siteUrl = apiUrl;
