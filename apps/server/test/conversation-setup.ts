/**
 * Shared setup for the project conversation's tests (docs/conversation.md section 18): the app over the test
 * database with the confirmed registers, an observer and guests given our own side's roles, everyone signed
 * in, the server's log captured, and an upload, a signed link and a live stream as a browser would use them.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { vi } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { addGuests, GUESTS } from '../../../packages/db/test/conversation-fixture';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, insertRegisterFixture, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp, ORG_HEADER } from '../src/app';
import { conversationPaths } from '../src/conversation/paths';
import { loadEnv, type Env } from '../src/env';
import { baseEnv, client, signIn } from './helpers';

export const P = DEMO.project;
/** Monday 8 March 2027, the day most of the demo's conversation is written on. */
export const DAY = '2027-03-08';

/** The three who read the team channel. */
export const READERS = ['layla', 'hana', 'yousef'] as const;
/** Everyone who does not: the sponsor, both representatives, an observer, the organisation's leaders, a member with no role on the project, and guests given a role of ours. */
export const OTHERS = ['omar', 'salma', 'rami', 'observer', 'faris', 'maha', 'noura', 'lina', 'guestTeam', 'guestCoManager', 'guestManager'] as const;
export type Who = (typeof READERS)[number] | (typeof OTHERS)[number];

const EMAIL: Record<Who, string> = {
  layla: DEMO.users.layla.email,
  hana: DEMO.users.hana.email,
  yousef: DEMO.users.yousef.email,
  omar: DEMO.users.omar.email,
  salma: DEMO.users.salma.email,
  rami: DEMO.users.rami.email,
  faris: DEMO.users.faris.email,
  maha: DEMO.users.maha.email,
  noura: DEMO.users.noura.email,
  lina: DEMO.users.lina.email,
  observer: OBSERVER.email,
  guestTeam: 'team@guest.example',
  guestCoManager: 'comanager@guest.example',
  guestManager: 'manager@guest.example',
};

export const USER: Record<Who, string> = {
  layla: DEMO.users.layla.id,
  hana: DEMO.users.hana.id,
  yousef: DEMO.users.yousef.id,
  omar: DEMO.users.omar.id,
  salma: DEMO.users.salma.id,
  rami: DEMO.users.rami.id,
  faris: DEMO.users.faris.id,
  maha: DEMO.users.maha.id,
  noura: DEMO.users.noura.id,
  lina: DEMO.users.lina.id,
  observer: OBSERVER.id,
  guestTeam: GUESTS.team.id,
  guestCoManager: GUESTS.coManager.id,
  guestManager: GUESTS.manager.id,
};

const BASE = 'http://localhost:8787';
const archived = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, '../../e2e/fixtures/archive', name)));
/** Fictional files the archive's tests already use: a picture, a photo and a document. */
export const FILES = { png: archived('qlr-results-screen.png'), jpeg: archived('qlr-go-live.jpg'), pdf: archived('qlr-user-guide.pdf') };

export interface StreamEvent {
  event: string;
  data: string;
}

/** An open live stream, read as it comes. */
export class OpenStream {
  readonly events: StreamEvent[] = [];
  ended = false;
  private readonly reading: Promise<void>;

  constructor(
    readonly status: number,
    private readonly reader: ReadableStreamDefaultReader<Uint8Array>,
  ) {
    this.reading = this.read();
  }

  private async read(): Promise<void> {
    const decode = new TextDecoder();
    let text = '';
    for (;;) {
      const { done, value } = await this.reader.read().catch(() => ({ done: true as const, value: undefined }));
      if (done) break;
      text += decode.decode(value, { stream: true });
      const blocks = text.split('\n\n');
      text = blocks.pop()!;
      for (const block of blocks) {
        const field = (name: string) => block.split('\n').find((l) => l.startsWith(`${name}: `))?.slice(name.length + 2);
        const event = field('event');
        if (event) this.events.push({ event, data: field('data') ?? '' });
      }
    }
    this.ended = true;
  }

  async close(): Promise<void> {
    await this.reader.cancel().catch(() => undefined);
    await this.reading;
  }
}

export async function startConversation() {
  await prepareTestDatabase();
  const logs: string[] = [];
  const keep = (chunk: string | Uint8Array) => {
    logs.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
    return true;
  };
  vi.spyOn(process.stdout, 'write').mockImplementation(keep);
  vi.spyOn(process.stderr, 'write').mockImplementation(keep);
  for (const level of ['log', 'info', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logs.push(args.map(String).join(' ')));
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await insertRegisterFixture(owner);
  await addObserver(owner);
  await addGuests(owner);
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const env: Env = loadEnv({ ...baseEnv, ALMODEER_TODAY: DAY });
  const built = createApp(env, pools, { liveBeatMs: 50 });
  const cookies = {} as Record<Who, string>;
  for (const who of [...READERS, ...OTHERS]) cookies[who] = await signIn(built.app, EMAIL[who]);
  const api = (who: Who) => client(built.app, cookies[who]);
  return {
    env,
    built,
    owner,
    pools,
    logs,
    cookies,
    api,
    talk: (who: Who) => api(who).conversation,
    setToday: (on: string) => {
      (env as { ALMODEER_TODAY?: string }).ALMODEER_TODAY = on;
    },
    /** Sends a file as the writing box does, before its message. */
    upload: (who: Who | null, bytes: Uint8Array, name: string, o: { projectId?: string; channel?: string; origin?: string } = {}) => {
      const form = new FormData();
      form.set('file', new File([Buffer.from(bytes)], name));
      if (o.channel !== undefined) form.set('channel', o.channel);
      return built.app.fetch(
        new Request(`${BASE}${conversationPaths.upload(o.projectId ?? P)}`, {
          method: 'POST',
          headers: { [ORG_HEADER]: DEMO.org, ...(who ? { cookie: cookies[who] } : {}), ...(o.origin ? { origin: o.origin } : {}) },
          body: form,
        }),
      );
    },
    /** Follows a signed link with nothing but the link, as a browser's picture does. */
    follow: (link: string) => built.app.fetch(new Request(`${BASE}${link}`)),
    stream: async (who: Who | null, projectId: string = P, org: string = DEMO.org) => {
      const res = await built.app.fetch(new Request(`${BASE}/api/projects/${projectId}/conversation/events?org=${org}`, { headers: who ? { cookie: cookies[who] } : {} }));
      return new OpenStream(res.status, res.body!.getReader());
    },
    close: async () => {
      vi.useRealTimers();
      vi.restoreAllMocks();
      await built.events.stop();
      await built.pdf.stop();
      await owner.end();
      await pools.app.end();
      await pools.auth.end();
    },
  };
}
export type Conversation = Awaited<ReturnType<typeof startConversation>>;
