/**
 * How large a request may be, on the routes that read what they are sent whole before they check any of it
 * (docs/architecture.md section 9). An upload's route has the limit of its own file instead.
 */
import type { Context, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';

const KB = 1024;
const MB = 1024 * KB;

export const REQUEST_LIMITS = {
  /** From anybody, signed in or not. What the app sends without an account, and nearly all it sends with one, is a few kilobytes. */
  anybody: 100 * KB,
  signedIn: 4 * MB,
  /** A plan that a file held, of at most 10 MB itself, or rows pasted from a spreadsheet. */
  plan: 16 * MB,
} as const;

const PLANS: ReadonlySet<string> = new Set(['transfer.readPaste', 'transfer.previewImport', 'transfer.applyImport']);

/** The most a request may hold for somebody signed in, by the routes its address names, of which there can be several. */
export const limitFor = (path: string): number => (path.slice('/trpc/'.length).split(',').some((route) => PLANS.has(route)) ? REQUEST_LIMITS.plan : REQUEST_LIMITS.signedIn);

/**
 * Refuses a larger request before it is read, by the size it says it has, or once more than that has come where
 * it says none. `most` is asked only for one that is larger than anybody may send.
 */
export function requestLimit(most: (c: Context) => number | Promise<number>, refuse: (c: Context) => Response): MiddlewareHandler {
  return async (c, next) => {
    // Nothing is sent with these, and finding out who asks costs a question of the database.
    if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
    const size = c.req.header('transfer-encoding') ? NaN : Number(c.req.header('content-length') ?? NaN);
    const maxSize = size <= REQUEST_LIMITS.anybody ? REQUEST_LIMITS.anybody : await most(c);
    return bodyLimit({ maxSize, onError: refuse })(c, next);
  };
}
