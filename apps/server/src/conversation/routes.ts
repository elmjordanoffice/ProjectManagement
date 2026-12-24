/**
 * The conversation's files and its live stream (docs/conversation.md sections 5.1, 5.7 and 13.5), as plain
 * HTTP. A file is sent before its message and is seen by who sent it alone until then; it is read through a
 * link signed for one person, which is checked again as that person. The stream says which channel changed
 * and nothing else: no words, no names, nobody's presence.
 *
 * A failed query's text holds what it was given, a file's name among it, so an error here is caught and
 * logged by its name alone (section 10).
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { streamSSE } from 'hono/streaming';
import { sql, withContext, type Db } from '@almodeer/db';
import { ARCHIVE_MEDIA_TYPES, archiveFormat } from '@almodeer/documents';
import { CONVERSATION_LIMITS, messageFileKind, type TalkEvent } from '@almodeer/domain';
import { pinDay } from '../archive/routes';
import type { Env } from '../env';
import type { FileStore } from '../files';
import { holdOpen, type PlanEvents } from '../live';
import { log } from '../logger';
import { verifyLink } from '../transfer/links';
import { fromDatabase } from '../trpc';
import { conversationPaths } from './paths';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** What a file's name may not hold: control characters, and those that change the direction it reads in, so "gnp.exe" never reads as "exe.png". */
const NOT_IN_A_NAME = /[\u0000-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
  events: PlanEvents;
  /** How often an open stream beats, in milliseconds; tests make it short. */
  liveBeatMs?: number;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 404 | 409 | 413 | 500, error: string) => c.json({ error }, status);

/** A file's name as it is kept: its last part, as sent, without what could make it read as another. */
export function fileNameOf(name: string): string {
  const base = name.replace(NOT_IN_A_NAME, '').split(/[\\/]/).pop()!.trim();
  return [...base].slice(0, 255).join('') || 'file';
}

export function conversationRoutes({ env, db, files, session, orgHeader, events, liveBeatMs }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.onError((error, c) => {
    log('error', 'conversation.error', { error: error.name });
    return refuse(c, 500, 'internal');
  });

  routes.post(
    '/api/projects/:projectId/conversation/files',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: CONVERSATION_LIMITS.fileBytes + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      const projectId = c.req.param('projectId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(projectId)) return refuse(c, 400, 'invalid');
      const ctx = { userId: who.userId, orgId };

      // Who may write first, so nothing is stored for someone who may not. Someone who does not read the conversation is told of none.
      const may = await withContext(db, ctx, async (tx) =>
        (await tx.execute<{ reads: boolean; archived: boolean }>(sql`select app.reads_team_channel(${projectId}) as reads, app.project_archived(${projectId}) as archived`)).rows[0],
      );
      if (!may?.reads) return refuse(c, 404, 'not_found');
      if (may.archived) return refuse(c, 403, 'project_archived');

      const body = await c.req.parseBody();
      const file = body.file;
      const channelId = body.channel === undefined || body.channel === '' ? null : String(body.channel);
      if (channelId !== null && !UUID.test(channelId)) return refuse(c, 400, 'invalid');
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > CONVERSATION_LIMITS.fileBytes) return refuse(c, 413, 'too_large');
      if (channelId !== null) {
        const there = await withContext(db, ctx, async (tx) => (await tx.execute(sql`select 1 from conversation_channel where id = ${channelId} and project_id = ${projectId}`)).rows.length > 0);
        if (!there) return refuse(c, 404, 'not_found');
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      // Its kind is what its bytes are, never what its name or the browser says.
      const format = archiveFormat(bytes);
      const contentType = format ? ARCHIVE_MEDIA_TYPES[format] : 'application/octet-stream';
      const kind = messageFileKind(contentType);
      const name = fileNameOf(file.name);
      const stored = await files.put(orgId, bytes);
      try {
        const saved = await withContext(db, ctx, async (tx) => {
          await pinDay(tx, env);
          const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
          const channel = (
            await tx.execute<{ id: string }>(
              sql`select app.add_message_file(${projectId}, ${channelId}::uuid, ${id}, ${kind}, ${stored.key}, ${stored.sha256}, ${name}, ${bytes.byteLength}, ${contentType}) as id`,
            )
          ).rows[0]!.id;
          // Drawn once by the worker, as the person who sent it: the queue shows a job to that person alone.
          if (kind === 'photo') await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${orgId}, 'message_thumbnail', ${id}, app.user_id())`);
          return { id, channel };
        });
        log('info', 'conversation.file', { kind, bytes: bytes.byteLength });
        return c.json({ id: saved.id, channelId: saved.channel, name, size: bytes.byteLength, kind, contentType }, 201);
      } catch (error) {
        // Stored, and no row took it: the sweep takes it out of storage, unless another row uses the same file by then.
        await db.execute(sql`select app.let_file_go(${stored.key})`);
        const refused = fromDatabase(error);
        if (refused?.code === 'NOT_FOUND') return refuse(c, 404, 'not_found');
        if (refused?.message === 'projectArchived') return refuse(c, 403, 'project_archived');
        if (refused) return refuse(c, 409, refused.message);
        throw error;
      }
    },
  );

  /** Checks a link and reads the file's row again as the person it names: they may have left the project, or the message may be gone. */
  const read = async (c: HonoContext, id: string, path: string, names: readonly string[]) => {
    if (!UUID.test(id)) return { refused: refuse(c, 404, 'not_found') };
    const link = verifyLink(env.FILE_SIGNING_SECRET, path, c.req.query(), names);
    if (!link) return { refused: refuse(c, 403, 'link_expired') };
    const file = await withContext(db, link.grant, async (tx) =>
      (
        await tx.execute<{ file_key: string; file_name: string; kind: string; content_type: string; thumbnail_key: string | null }>(
          sql`select file_key, file_name, kind, content_type, thumbnail_key from message_file where id = ${id}`,
        )
      ).rows[0],
    );
    return file ? { file, params: link.params } : { refused: refuse(c, 404, 'not_found') };
  };
  const send = (c: HonoContext, bytes: Uint8Array, type: string, name: string | null) =>
    c.body(Buffer.from(bytes), 200, {
      'content-type': type,
      'content-disposition': name ? `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(name)}` : 'inline',
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
    });

  // A photo is shown with the type its bytes gave it; anything else, or a photo asked for as a file, is only ever downloaded.
  routes.get('/api/conversation/files/:fileId', async (c) => {
    const id = c.req.param('fileId');
    const found = await read(c, id, conversationPaths.file(id), ['save']);
    if (found.refused) return found.refused;
    const shown = found.file.kind === 'photo' && found.params.save === undefined;
    return send(c, await files.get(found.file.file_key), shown ? found.file.content_type : 'application/octet-stream', shown ? null : found.file.file_name);
  });

  routes.get('/api/conversation/files/:fileId/thumbnail', async (c) => {
    const id = c.req.param('fileId');
    const found = await read(c, id, conversationPaths.thumbnail(id), []);
    if (found.refused) return found.refused;
    if (!found.file.thumbnail_key) return refuse(c, 404, 'not_found');
    return send(c, await files.get(found.file.thumbnail_key), 'image/png', null);
  });

  // Live updates while the conversation is open. A browser's EventSource sends no headers, so the organisation
  // comes in the query string. The channels the person reads are kept for the stream and asked again about once
  // a minute (holdOpen), so someone taken off the project stops hearing of it, and only those channels' ids are
  // passed on. `ready` says that everything from here on will be heard, and a `channel` of null that something
  // may have been missed: at either, the browser asks for what is newer.
  routes.get('/api/projects/:projectId/conversation/events', async (c) => {
    const who = await session(c.req.raw.headers);
    if (!who) return refuse(c, 401, 'sign_in_required');
    const projectId = c.req.param('projectId');
    const orgId = c.req.query('org') ?? '';
    if (!UUID.test(projectId) || !UUID.test(orgId)) return refuse(c, 400, 'invalid');

    let channels = new Set<string>();
    /** Reads which channels this person hears; false when they read none of the project's conversation. */
    const reads = () =>
      withContext(db, { userId: who.userId, orgId }, async (tx) => {
        const r = (
          await tx.execute<{ reads: boolean; ids: string[] }>(
            sql`select app.reads_team_channel(${projectId}) as reads, array(select id from conversation_channel where project_id = ${projectId})::text[] as ids`,
          )
        ).rows[0]!;
        channels = new Set(r.ids);
        return r.reads || channels.size > 0;
      });
    if (!(await reads())) return refuse(c, 404, 'not_found');

    return streamSSE(c, async (stream) => {
      const pass = (channel: string | null, proposal: boolean) => void stream.writeSSE({ event: proposal ? 'proposal' : 'talk', data: JSON.stringify({ channel }) });
      const hear = (e: TalkEvent | null) => {
        if (!e) return pass(null, false);
        if (channels.has(e.channel)) return pass(e.channel, e.proposal === true);
        // A channel made since, by its first message. Whether this person reads it is the database's to say.
        reads().then(
          () => channels.has(e.channel) && pass(e.channel, e.proposal === true),
          () => log('warn', 'conversation.stream_check_failed'),
        );
      };
      try {
        const unsubscribe = await events.subscribeTalk(orgId, projectId, hear);
        stream.onAbort(unsubscribe);
        await stream.writeSSE({ event: 'ready', data: '{}' });
        await holdOpen(stream, reads, liveBeatMs, events.ended);
        unsubscribe();
      } catch (error) {
        log('warn', 'conversation.stream_failed', { error: error instanceof Error ? error.name : 'unknown' });
      }
    });
  });

  return routes;
}
