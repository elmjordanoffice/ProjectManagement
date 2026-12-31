import { dayIn } from '@almodeer/domain/since';

const here = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The day it is for whoever starts a project. A new project has no time zone yet, so the server says its day in UTC, and in Riyadh that is
 * still yesterday until 3 in the morning. Where the device's own clock had that day in UTC as the answer `came`, no day is set on the
 * server, and it is the day that the person has now. Where it had another, the server's day is a set one, as on a demo copy, and stands.
 */
export function dayNow(said: string, came: number, now = new Date(), zone = here()): string {
  return said === dayIn('UTC', new Date(came)) ? dayIn(zone, now) : said;
}
