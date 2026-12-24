/**
 * A new project's details from its contract (docs/delivery-and-agile.md sections 4.2 and 4.5).
 * The contract is the page's first step and the details its second, and nothing is created until the
 * last: so when a contract is added and Deputy is on, the page sends the files here, and the reading
 * runs on them as they are, holding nothing. No file, passage or fact is stored and no project exists
 * yet; once "Start the project" is pressed the files are uploaded to the new project and read again
 * there, as any contract is, for the project manager to review.
 *
 * The details are the reading's own facts: the project's name is what the agreement says it is for, the
 * client is the party it names as the client, the start is the day it starts and the contract date the
 * day its work must be complete. Each is offered only when the very words or date are in a quote the
 * reading cites, checked word for word against its passage, and carries that passage's clause. What the
 * reading does not hold stays empty, for the person to type.
 *
 * Beside them go the clauses that speak of how the work is to run, found by code in a fixed list of words
 * (section 4.4): they are shown where the way of working is chosen, and suggest nothing.
 */
import { randomUUID } from 'node:crypto';
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db } from '@almodeer/db';
import { approachPassages } from '@almodeer/domain';
import { dateAppears, foldPlain, MAX_BYTES, parseDocument } from '@almodeer/documents';
import { AiError, extractContract, renderDocuments, type AiSetup, type RenderedDocuments, type SourceDocument, type VerifiedItem } from '@almodeer/ai';
import type { Env } from '../env';
import { log } from '../logger';
import { titleFromFileName } from '../uploads';

/** Words of the contract, with the clause and the document they stand in. `text` is the whole clause, so that the quote can be read in it. */
export interface ReadClause {
  clause: string | null;
  quote: string;
  text: string;
  document: string;
}

/** One detail as the reading holds it: the value, and the words it is quoted from. */
export interface ReadDetail extends ReadClause {
  value: string;
}

export interface ReadDetails {
  name: ReadDetail | null;
  client: ReadDetail | null;
  startsOn: ReadDetail | null;
  finishesOn: ReadDetail | null;
}

/** At most a contract and its annexes, as the page's first step takes them. */
const MAX_FILES = 10;

/** The clauses shown beside the way of working: those that say the most of it. The whole contract is read again once the project exists. */
const MAX_WAYS = 2;

/**
 * The details the reading's verified facts hold, each with the quote that holds it word for word, or
 * null. A name is found in a quote whatever its case and spacing; a date in any way a contract writes
 * it, as the reading's own check finds dates.
 */
export function detailsFrom(items: readonly VerifiedItem[], rendered: RenderedDocuments, titles: ReadonlyMap<string, string>): ReadDetails {
  const passages = new Map(Array.from(rendered.passages.values(), (p) => [p.id, p]));
  const fold = (s: string) => foldPlain(s).toLocaleLowerCase();
  const quoted = (item: VerifiedItem, holds: (quote: string) => boolean, value: string): ReadDetail | null => {
    const c = item.citations.find((x) => holds(x.quote));
    if (!c) return null;
    const passage = passages.get(c.passageId);
    return { value, clause: passage?.clauseRef ?? null, quote: c.quote, text: passage?.text ?? c.quote, document: titles.get(c.documentId) ?? '' };
  };
  const text = (item: VerifiedItem, value: string | null) => (value && value.trim() ? quoted(item, (q) => fold(q).includes(fold(value.trim())), value.trim()) : null);
  const date = (item: VerifiedItem, value: string | null) => (value ? quoted(item, (q) => dateAppears(value, [q]), value) : null);
  const agreements = items.flatMap((i) => (i.kind === 'agreement' ? [{ item: i, fields: i.fields }] : []));
  const clients = items.flatMap((i) => (i.kind === 'party' && i.fields.side === 'client' ? [{ item: i, name: i.fields.name }] : []));
  // The first fact that holds the detail in its own quotes; with none, the detail stays empty.
  const pick = <T>(list: readonly T[], find: (x: T) => ReadDetail | null) => list.map(find).find((d) => d !== null) ?? null;
  return {
    name: pick(agreements, (a) => text(a.item, a.fields.subject)),
    client: pick(clients, (p) => text(p.item, p.name)),
    startsOn: pick(agreements, (a) => date(a.item, a.fields.startDate)),
    finishesOn: pick(agreements, (a) => date(a.item, a.fields.finishDate)),
  };
}

/** The clauses that speak of how the work is to run, those that use the most words of the list first, each with the first of its words as its quote. */
export function waysFrom(documents: readonly SourceDocument[]): ReadClause[] {
  return documents
    .flatMap((d) => approachPassages(d.passages.map((p) => ({ id: p.id, clause: p.clauseRef, text: p.text }))).map((found) => ({ ...found, document: d.title })))
    .sort((a, b) => b.words.length - a.words.length)
    .slice(0, MAX_WAYS)
    .map(({ passage, quote, document }) => ({ clause: passage.clause, quote, text: passage.text, document }));
}

interface Deps {
  env: Env;
  db: Db;
  ai: () => AiSetup;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const refuse = (c: HonoContext, status: 400 | 401 | 403 | 409 | 413 | 502, error: string) => c.json({ error }, status);

export function readDetailsRoutes({ env, db, ai, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);
  routes.post(
    '/api/new-project/details',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_FILES * MAX_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      if (!orgId || !UUID.test(orgId)) return refuse(c, 400, 'invalid');
      // Only those who may create a project here have a contract read for one; nothing is read for anyone else.
      const allowed = await withContext(db, { userId: who.userId, orgId }, async (tx) => (await tx.execute<{ ok: boolean }>(sql`select app.can_create_project() as ok`)).rows[0]?.ok);
      if (!allowed) return refuse(c, 403, 'not_allowed');
      const setup = ai();
      if (!setup.available) return refuse(c, 409, 'deputy_off');

      const body = await c.req.parseBody({ all: true });
      // Each file keeps the kind sent beside it, before an empty one is left out.
      const kinds = ([] as unknown[]).concat(body.kind ?? []).map(String);
      const sent = ([] as unknown[]).concat(body.file ?? []).map((file, i) => ({ file, kind: kinds[i] }));
      const given = sent.filter((s): s is { file: File; kind: string | undefined } => s.file instanceof File && s.file.size > 0);
      const files = given.map((s) => s.file);
      if (files.length === 0) return refuse(c, 400, 'no_file');
      if (files.length > MAX_FILES || files.some((f) => f.size > MAX_BYTES)) return refuse(c, 413, 'too_large');

      // Read in memory only: what a file holds never leaves this request.
      const documents: SourceDocument[] = [];
      const refused: { name: string; reason: string }[] = [];
      for (const [i, file] of files.entries()) {
        const name = (file.name || 'document').split(/[\\/]/).pop()!.slice(0, 255);
        const parsed = await parseDocument(new Uint8Array(await file.arrayBuffer()));
        if (!parsed.ok) {
          refused.push({ name, reason: parsed.refused });
          continue;
        }
        documents.push({
          id: randomUUID(),
          title: titleFromFileName(name),
          kind: given[i]!.kind === 'annex' ? 'annex' : 'contract',
          language: parsed.language,
          passages: parsed.passages.map((p) => ({ id: randomUUID(), clauseRef: p.clauseRef, heading: p.heading, pageStart: p.pageStart, text: p.text })),
        });
      }
      const empty: ReadDetails = { name: null, client: null, startsOn: null, finishesOn: null };
      if (documents.length === 0) return c.json({ details: empty, ways: [], refused });
      const rendered = renderDocuments(documents);
      try {
        const read = await extractContract(setup.provider, rendered, { effort: setup.effort });
        // Usage and outcome only, never what was read.
        log('info', 'new_project.details_read', { documents: documents.length, facts: read.results.length, rejected: read.rejected.length, ...read.usage });
        return c.json({ details: detailsFrom(read.results, rendered, new Map(documents.map((d) => [d.id, d.title]))), ways: waysFrom(documents), refused });
      } catch (error) {
        log('error', 'new_project.details_failed', { error: error instanceof AiError ? error.code : 'unexpected' });
        return refuse(c, 502, 'reading_failed');
      }
    },
  );
  return routes;
}
