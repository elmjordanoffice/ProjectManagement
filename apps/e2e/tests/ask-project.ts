/**
 * Ask's journeys and shots read the demo with Qamar lab results app as its fixture plays it
 * (docs/knowledge-and-archive.md sections 21.1 and 21.2), with its lessons L1 to L3 shared with the
 * organisation and L4 kept to the project, as Hana Aziz sets them. The fixture is played once, through
 * the server's routes; who may learn from each lesson is written through the database as its owner,
 * as the lessons' own fixture module sets it, since this part of the build has no screen for it. Demo
 * data, fictional and written by us.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { E2E_DB } from '../server-env';
import { DEMO, USERS } from './helpers';
import { playQamarLab, QLR } from './qamar-lab';

type Client = { connect(): Promise<void>; query(text: string, params?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>; end(): Promise<void> };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const pg = createRequire(path.join(root, 'packages/db/package.json'))('pg') as { Client: new (o: { connectionString: string }) => Client };

/** The lessons Hana shares with the organisation (section 21.2): L1 to L3. */
const SHARED = ['Hosting approval took seven weeks, not ten working days.', 'Arabic test scripts came late.', 'Training clinic staff in groups of eight worked.'];

async function owner<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: `postgres://almodeer_owner:almodeer_owner@${process.env.PG_HOST ?? 'localhost:5432'}/${E2E_DB}` });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

const projectId = () => owner(async (c) => ((await c.query('select id from project where org_id = $1 and code = $2', [DEMO.org, QLR])).rows[0]?.id as string | undefined) ?? null);

/** Qamar lab results app's id, played the first time it is needed, with L1 to L3 shared with the organisation. */
export async function ensureAskProject(): Promise<string> {
  let id = await projectId();
  if (!id) {
    playQamarLab();
    id = (await projectId())!;
  }
  await owner((c) =>
    c.query(
      `update register_entry set scope = 'organisation', scope_set_by = (select u.id from app_user u where u.email = $3), scope_set_at = now()
       where project_id = $1 and kind = 'lesson' and title = any($2::text[]) and scope <> 'organisation'`,
      [id, SHARED, USERS.hana.email],
    ),
  );
  return id;
}
