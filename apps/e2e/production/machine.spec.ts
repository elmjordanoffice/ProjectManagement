/**
 * One machine, as docs/deploy.md describes it: the settings made by their script, the database, the app and
 * Caddy brought up together, and a backup that brings everything back after all of it is destroyed. The
 * folder `deploy` is used as it is; beside it stands only what a test machine lacks: other ports, a sign-in
 * provider of its own and the authority that provider's certificate comes from.
 */
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { OidcStandIn } from '../../server/test/oidcStandIn';
import { freePort, IMAGE } from './containers';
import { certificate } from './front';
import { CONTRACT, FIRST, SECOND, sha256, Visitor } from './people';

const contract = sha256(readFileSync(CONTRACT));
const dir = mkdtempSync(path.join(tmpdir(), 'almodeer-machine-'));
const project = `almodeer-walk-${randomBytes(3).toString('hex')}`;
/** Where containers reach the machine they run on: Docker's own bridge. */
const HOST = '172.17.0.1';

function run(command: string, ...args: string[]): Promise<{ code: number; out: string; said: string }> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { cwd: dir, env: { ...process.env, ALMODEER_IMAGE: IMAGE, COMPOSE_PROJECT_NAME: project }, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      const code = error ? (error as { code?: unknown }).code : 0;
      if (typeof code !== 'number') reject(error!);
      else resolve({ code, out: stdout.trim(), said: `${stdout}${stderr}` });
    });
  });
}
async function must(command: string, ...args: string[]): Promise<string> {
  const { code, out, said } = await run(command, ...args);
  expect(code, `${command} ${args.join(' ')}\n${said.slice(-4_000)}`).toBe(0);
  return out;
}

test.describe('one machine', () => {
  test.describe.configure({ mode: 'serial' });
  const provider = new OidcStandIn();
  const made = {} as { origin: string; person: Visitor; project: string; document: string; backup: string };

  test.beforeAll(async () => {
    const tls = certificate(HOST);
    await provider.start(0, HOST, tls);
    writeFileSync(path.join(dir, 'provider-ca.pem'), tls.ca);
  });
  test.afterAll(async () => {
    await provider.stop();
    if (existsSync(path.join(dir, 'compose.yaml'))) await must('docker', 'compose', 'down', '--volumes', '--timeout', '5');
    rmSync(dir, { recursive: true, force: true });
  });

  test('its settings are made once, for its owner alone to read, and never overwritten', async () => {
    cpSync(fileURLToPath(new URL('../../../deploy', import.meta.url)), dir, { recursive: true, filter: (from) => !/\/(\.env|backups)$/.test(from) });
    await must('./make-settings.sh', 'localhost', FIRST.email!);
    const file = path.join(dir, '.env');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    const first = readFileSync(file, 'utf8');
    expect((await run('./make-settings.sh', 'localhost', FIRST.email!)).code).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe(first);

    const [port, plain] = [await freePort(), await freePort()];
    made.origin = `https://localhost:${port}`;
    const asked: Record<string, string> = { BETTER_AUTH_URL: made.origin, ...provider.settings() };
    let settings = first;
    for (const [name, value] of Object.entries(asked)) {
      expect(settings, name).toMatch(new RegExp(`^${name}=`, 'm'));
      settings = settings.replace(new RegExp(`^${name}=.*$`, 'm'), `${name}='${value}'`);
    }
    writeFileSync(file, settings);
    writeFileSync(
      path.join(dir, 'compose.override.yaml'),
      `services:
  app:
    environment: { NODE_EXTRA_CA_CERTS: /provider-ca.pem }
    volumes: ["./provider-ca.pem:/provider-ca.pem:ro"]
  front:
    ports: !override ["127.0.0.1:${port}:443", "127.0.0.1:${plain}:80"]
`,
    );
  });

  const up = () => must('docker', 'compose', 'up', '--detach', '--no-build', '--wait', '--quiet-pull');

  test('one command brings it up, and the first person begins', async () => {
    await up();
    const person = await Visitor.at(made.origin);
    await person.signIn(provider, FIRST);
    await person.nameOrganisation('One Machine');
    const project = await person.newProject('Clinic portal', 'CP');
    Object.assign(made, { person, project, document: await person.addContract(project) });
    expect(sha256(await person.original(made.document))).toBe(contract);
    // The app has its own part of the machine's memory and knows it, and leaves the rest to the database.
    expect(await must('docker', 'compose', 'exec', '--no-TTY', 'app', 'node', '--print', 'process.constrainedMemory() / 2 ** 30')).toBe('2');
    // The database is reached by the app alone, and the app by Caddy alone.
    expect((await must('docker', 'compose', 'ps', '--format', '{{.Service}} {{.Publishers}}')).split('\n').filter((line) => /127\.0\.0\.1|0\.0\.0\.0/.test(line)).map((line) => line.split(' ')[0])).toEqual(['front']);
  });

  test('a backup brings back the database and the files after all of it is destroyed', async () => {
    made.backup = (await must('./backup.sh')).split('\n').at(-1)!;
    expect(readdirSync(path.join(dir, made.backup)).sort()).toEqual(['SHA256SUMS', 'database.dump', 'files.tar']);
    // What comes after the backup is not in it.
    await made.person.newProject('Made too late', 'LT');

    await must('docker', 'compose', 'down', '--volumes');
    expect(await must('docker', 'volume', 'ls', '--quiet', '--filter', `label=com.docker.compose.project=${project}`)).toBe('');

    await must('./restore.sh', made.backup, '--yes');
    expect(await made.person.me()).toMatchObject({ organisations: [{ name: 'One Machine' }] });
    expect((await made.person.ask<{ name: string }[]>('projects.list')).map((p) => p.name)).toEqual(['Clinic portal']);
    expect(sha256(await made.person.original(made.document))).toBe(contract);
    // And work goes on: a new file, and an invitation for somebody new.
    await made.person.addContract(await made.person.newProject('After the restore', 'AR'));
    await made.person.invite(made.project, SECOND.email!);
    await (await Visitor.at(made.origin)).signIn(provider, SECOND);
  });

  test('a damaged backup is refused before anything is touched', async () => {
    writeFileSync(path.join(dir, made.backup, 'files.tar'), 'not what it was');
    const refused = await run('./restore.sh', made.backup, '--yes');
    expect(refused.said).toContain('The backup is damaged. Nothing was changed.');
    expect(refused.code).toBe(1);
    expect((await made.person.ask<unknown[]>('projects.list')).length).toBe(2);
  });
});
