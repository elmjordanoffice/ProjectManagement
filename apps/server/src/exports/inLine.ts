/**
 * Files that are made when somebody asks for them are made in turns (docs/architecture.md section 9): each is laid out
 * in a page of a browser. Whoever waits has taken nothing yet but their place, and everybody has a fair share of the
 * turns: a person by their name in the link, and a link that needs no account by itself.
 */
import type { MiddlewareHandler } from 'hono';
import { inTheRoom } from '../memory';
import { PAPER_MB } from './render';

const WAIT_MS = 45_000;

/** Every address a file is made at: an export, a closure pack or one of its items, and a report or a pack through its link. */
const MADE = /^\/api\/(?:.+\/export|(closure|p|r)\/([^/]+)\/(?:file|items\/[^/]+))$/;

export const madeInLine: MiddlewareHandler = async (c, next) => {
  const made = MADE.exec(c.req.path);
  if (!made) return next();
  const [, kind, token] = made;
  const who = kind === 'p' || kind === 'r' ? `link ${token}` : (c.req.query('u') ?? '');
  return inTheRoom('paper', who, PAPER_MB, WAIT_MS, async () => {
    // Whoever has gone away meanwhile leaves their turn to the next.
    if (c.req.raw.signal.aborted) return c.body(null, 408);
    await next();
  });
};
