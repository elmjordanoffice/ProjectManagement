/**
 * Where the API lives. Production serves the app and the API from one origin, so this is empty.
 * The development web server sets EXPO_PUBLIC_API_URL to the API's own port.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
