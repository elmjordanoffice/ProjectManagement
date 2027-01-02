/** Running the real image, and the PostgreSQL beside it, for the production walk. Everything it starts carries one label and is removed at the end. */
import { execFile } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import type { Certificate } from './front';

export const IMAGE = process.env.ALMODEER_IMAGE ?? 'almodeer';
/** Two walks on one machine each need a label of their own, because a walk begins by removing what an earlier one left. */
const LABEL = process.env.ALMODEER_WALK_LABEL ?? 'almodeer-walk';

export interface Said {
  code: number;
  /** Everything it printed, both streams. */
  text: string;
}

function docker(args: string[], env: Record<string, string> = {}): Promise<Said> {
  return new Promise((resolve, reject) => {
    execFile('docker', args, { env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      const code = error ? (error as { code?: unknown }).code : 0;
      if (typeof code !== 'number') reject(error!);
      else resolve({ code, text: stdout + stderr });
    });
  });
}

async function mustDocker(args: string[], env?: Record<string, string>): Promise<string> {
  const { code, text } = await docker(args, env);
  if (code !== 0) throw new Error(`docker ${args[0]} ended with ${code}: ${text.slice(-2_000)}`);
  return text.trim();
}

export async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

export type Settings = Record<string, string>;

export interface RunOptions {
  settings: Settings;
  /** The words after the image's name: prepare, serve, worker, copy-files disk s3, seal-again, unused-files. */
  command?: string[];
  /** The volume the uploaded files are kept in. */
  volume?: string;
  /** Another user than the image's root, as many hosts ask. */
  user?: string;
}

/** Settings by their names alone on the command line, so that no secret shows in the list of processes. */
function runArgs({ settings, command = [], volume, user }: RunOptions): string[] {
  return [
    ...['--label', LABEL, '--network', 'host', '--read-only', '--tmpfs', '/tmp'],
    ...(user ? ['--user', user, '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'] : []),
    ...(volume ? ['--volume', `${volume}:/var/data`] : []),
    ...Object.keys(settings).flatMap((name) => ['--env', name]),
    IMAGE,
    ...command,
  ];
}

/** Runs the image until it ends, as a refusal or a command does. */
export const runOnce = (options: RunOptions): Promise<Said> => docker(['run', '--rm', ...runArgs(options)], options.settings);

/** Looks inside the image, past its own command. */
export const inside = (script: string): Promise<string> => mustDocker(['run', '--rm', '--label', LABEL, '--entrypoint', 'sh', IMAGE, '-c', script]);

/** One container of the image that keeps running. */
export class Running {
  private constructor(
    readonly name: string,
    readonly port: number,
  ) {}

  static async start(name: string, options: RunOptions): Promise<Running> {
    const port = await freePort();
    const settings = { ...options.settings, PORT: String(port) };
    await mustDocker(['run', '--detach', '--name', name, ...runArgs({ ...options, settings })], settings);
    return new Running(name, port);
  }

  logs = async (): Promise<string> => (await docker(['logs', this.name])).text;

  /** What each process in it is and the user it runs as. */
  processes = (): Promise<string> => mustDocker(['top', this.name, '-eo', 'pid,uid,args']);

  /** Asks it to stop as a host does, and says how it ended and how long that took. */
  async stop(): Promise<{ code: number; ms: number; logs: string }> {
    const began = Date.now();
    await mustDocker(['stop', '--timeout', '40', this.name]);
    const ms = Date.now() - began;
    const code = Number(await mustDocker(['inspect', '--format', '{{.State.ExitCode}}', this.name]));
    const logs = await this.logs();
    await mustDocker(['rm', this.name]);
    return { code, ms, logs };
  }
}

/**
 * An empty PostgreSQL server; with a certificate it takes encrypted connections alone, as a managed one does.
 * `ask` answers as its superuser, a line for each row.
 */
export async function postgres(name: string, superPassword: string, tls?: Certificate): Promise<{ port: number; ask: (sql: string, database?: string) => Promise<string[]> }> {
  const port = await freePort();
  const settings: Settings = { POSTGRES_PASSWORD: superPassword, ...(tls ? { TLS_KEY: tls.key, TLS_CERT: tls.cert } : {}) };
  // The image lets in whoever comes from its own machine without a password, which on the host's network is
  // everyone here, so its rules are replaced before it opens to the network.
  const script = `printf 'local all all trust\n${tls ? 'hostssl' : 'host'} all all all scram-sha-256\n' > /tmp/hba
    echo 'cp /tmp/hba "$PGDATA/pg_hba.conf"' > /docker-entrypoint-initdb.d/rules.sh
    ${tls ? 'printf %s "$TLS_KEY" > /tmp/key; printf %s "$TLS_CERT" > /tmp/crt; chmod 600 /tmp/key; chown postgres /tmp/key /tmp/crt' : ''}
    exec docker-entrypoint.sh postgres -c port=${port} ${tls ? '-c ssl=on -c ssl_key_file=/tmp/key -c ssl_cert_file=/tmp/crt' : ''}`;
  await mustDocker(
    [
      ...['run', '--detach', '--name', name, '--label', LABEL, '--network', 'host', '--tmpfs', '/var/lib/postgresql/data'],
      ...Object.keys(settings).flatMap((setting) => ['--env', setting]),
      ...['--entrypoint', 'bash', 'postgres:16', '-ec', script],
    ],
    settings,
  );
  for (const until = Date.now() + 120_000; (await docker(['exec', name, 'pg_isready', '--host', 'localhost', '--port', String(port)])).code !== 0; ) {
    if (Date.now() > until) throw new Error(`PostgreSQL did not start: ${(await docker(['logs', name])).text.slice(-2_000)}`);
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  const ask = async (sql: string, database = 'postgres') =>
    (await mustDocker(['exec', name, 'psql', '--username', 'postgres', '--port', String(port), '--dbname', database, '--no-align', '--tuples-only', '--quiet', '--set', 'ON_ERROR_STOP=1', '--command', sql])).split('\n').filter(Boolean);
  return { port, ask };
}

export const makeVolume = (name: string) => mustDocker(['volume', 'create', '--label', LABEL, name]);

/** Gives all that a volume holds to another user, as an earlier image had one of its own. */
export const giveVolume = (name: string, user: string) => mustDocker(['run', '--rm', '--label', LABEL, '--volume', `${name}:/var/data`, '--entrypoint', 'chown', IMAGE, '-R', user, '/var/data']);

/** Removes every container and volume a walk made, also those of a walk that was cut short. */
export async function removeAll(): Promise<void> {
  for (const [list, remove] of [
    [['ps', '--all', '--quiet'], ['rm', '--force', '--volumes']],
    [['volume', 'ls', '--quiet'], ['volume', 'rm', '--force']],
  ] as const) {
    const found = (await mustDocker([...list, '--filter', `label=${LABEL}`])).split('\n').filter(Boolean);
    if (found.length) await mustDocker([...remove, ...found]);
  }
}
