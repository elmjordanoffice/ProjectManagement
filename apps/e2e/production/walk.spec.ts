/**
 * The production walk: the image that is deployed, in production mode, from an empty database to a project
 * with its contract and its exports, twice over. First as a managed host runs it: the database and the
 * object store elsewhere, the database prepared by its own command, two servers and a worker, each as a
 * user of the host's choosing. Then as one machine runs it: one container that does everything, with the
 * files on its disk. The sign-in provider and the object store are stand-ins, which run here and are in no image.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { readDocx, readDocxLayout, readPdf } from '../../../packages/documents/src/index';
import { ObjectStandIn } from '../../server/test/objectStandIn';
import { OidcStandIn, type Person } from '../../server/test/oidcStandIn';
import { giveVolume, inside, makeVolume, postgres, removeAll, runOnce, Running, type Settings } from './containers';
import { certificate, Front } from './front';
import { CONTRACT, GUIDE, FIRST, GUEST, HELPER, OWNER, SECOND, sha256, STRANGER, Visitor, type Report } from './people';

const ORGANISATION = 'Home Projects';
const PROJECT = 'Clinic portal';
const contract = readFileSync(CONTRACT);

const secret = () => randomBytes(32).toString('hex');

test.beforeAll(removeAll);
test.afterAll(removeAll);

test('the image holds the app and nothing of its tests or its demo', async () => {
  const files = (await inside('find /app /home /var/data /etc/almodeer -type f 2>/dev/null | grep -v node_modules || true')).split('\n');
  expect(files.filter((f) => /add-samples|fixture|sample-|stand-?ins?\b|\.test\.|\.spec\.|\.env|recording|\.ts$/i.test(f))).toEqual([]);
  expect(files.some((f) => f.endsWith('/dist/start.js'))).toBe(true);
  expect(await inside('grep -lE "OidcStandIn|ObjectStandIn|demo-fixtures" -r /app/apps || true')).toBe('');
});

/** What the report's two files say, read back. */
async function checkExports(by: Visitor, report: Report): Promise<void> {
  for (const [format, read, finish] of [
    ['pdf', readPdf, 'The finish'],
    ['docx', readDocx, 'Finish'],
  ] as const) {
    const file = new Uint8Array(await by.exported(report, format));
    const told = await read(file);
    if (!('paragraphs' in told)) throw new Error(`The ${format} could not be read back: ${JSON.stringify(told)}`);
    // Who approved it stands at the foot of the sheet, which a Word file keeps apart from its text.
    const foot = format === 'docx' ? readDocxLayout(file).footers.flat() : [];
    const text = [...told.paragraphs, ...foot].map((p) => p.text).join('\n');
    expect(text, format).toContain('Weekly status');
    // The project has no Schedule, so nothing speaks for a status or against one. The heading comes back in whole words: the sheet's
    // over what it says of the status, and in Word the finish's own.
    expect(text, format).toContain('No status yet.');
    expect(text, format).toContain(finish);
    expect(text, format).toContain('Approved by First Person on ');
  }
}

/** Signs in in a browser as whoever the provider lets in, by the one button this copy offers. */
async function signIn(page: Page, provider: OidcStandIn, person: Person): Promise<void> {
  provider.person = person;
  await expect(page.getByRole('button', { name: /^Continue with/ })).toHaveText(['Continue with Example ID']);
  await page.getByRole('button', { name: 'Continue with Example ID' }).click();
}

for (const { name, managed } of [
  { name: 'a managed database, an object store, two servers and a worker', managed: true },
  { name: 'one container with its files on disk', managed: false },
]) {
  test.describe(name, () => {
    test.describe.configure({ mode: 'serial' });
    const tls = certificate();
    const tag = `almodeer-walk-${randomBytes(3).toString('hex')}`;
    const provider = new OidcStandIn();
    const keys = { accessKeyId: 'walk', secretAccessKey: secret() };
    const store = new ObjectStandIn({ bucket: 'uploads', region: 'eu-west-1', ...keys });
    const front = new Front(tls);
    const passwords = { owner: secret(), app: secret(), auth: secret() };
    /** What every server and the worker are given. */
    let settings: Settings;
    /** What prepares the database, which only the prepare command or the one container has. */
    let owner: Settings;
    let objectStore: Settings;
    let origin: string;
    let database: Awaited<ReturnType<typeof postgres>>;
    let servers: Running[] = [];
    let worker: Running | null = null;
    /** The first person, the second, and what the first one made. */
    const made = {} as { first: Visitor; second: Visitor; project: string; document: string; report: Report };
    const volume = `${tag}-files`;
    let started = 0;
    /** What every server and worker that stopped had logged. */
    const logged: string[] = [];

    const options = (): Omit<Parameters<typeof Running.start>[1], 'settings'> => (managed ? { user: '10001:10001' } : { volume });
    const server = () => Running.start(`${tag}-server-${++started}`, { settings: managed ? { ...settings, ALMODEER_WORKER: '0' } : { ...settings, ...owner }, ...options(), command: managed ? ['serve'] : [] });
    /** Every server and the worker stop as a host stops them: in good order, and well within the 30 seconds a host allows. */
    const stopAll = async () => {
      for (const { code, ms, logs } of await Promise.all([...servers, ...(worker ? [worker] : [])].map((s) => s.stop()))) {
        expect(code, logs).toBe(0);
        expect(ms).toBeLessThan(25_000);
        logged.push(logs);
      }
    };

    test.beforeAll(async () => {
      test.setTimeout(300_000);
      origin = await front.start();
      await provider.start();
      const endpoint = await store.start();
      database = await postgres(`${tag}-db`, secret(), managed ? tls : undefined);
      // The user a managed database gives: it may make databases and users, and is no superuser.
      await database.ask(`create role almodeer_admin login createdb createrole password '${passwords.owner}'`);
      await database.ask('create database almodeer owner almodeer_admin');
      const address = (user: string, password: string) => `postgres://${user}:${password}@localhost:${database.port}/almodeer${managed ? '?sslmode=verify-full' : ''}`;
      objectStore = { FILE_STORAGE: 's3', S3_BUCKET: 'uploads', S3_REGION: 'eu-west-1', S3_ENDPOINT: endpoint, AWS_ACCESS_KEY_ID: keys.accessKeyId, AWS_SECRET_ACCESS_KEY: keys.secretAccessKey };
      settings = {
        BETTER_AUTH_URL: origin,
        BETTER_AUTH_SECRET: secret(),
        FILE_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
        FILE_SIGNING_SECRET: secret(),
        ALMODEER_SIGN_UP_EMAILS: `${FIRST.email}, @office.example`,
        TRUSTED_PROXIES: '127.0.0.1',
        ...provider.settings(),
        ...(managed ? { ...objectStore, DATABASE_CA_CERT: tls.ca, DATABASE_URL: address('almodeer_app', passwords.app), AUTH_DATABASE_URL: address('almodeer_auth', passwords.auth) } : {}),
      };
      owner = managed
        ? { DATABASE_CA_CERT: tls.ca, DATABASE_OWNER_URL: address('almodeer_admin', passwords.owner), ALMODEER_APP_DB_PASSWORD: passwords.app, ALMODEER_AUTH_DB_PASSWORD: passwords.auth }
        : { DATABASE_OWNER_URL: address('almodeer_admin', passwords.owner), ALMODEER_APP_DB_PASSWORD: passwords.app, ALMODEER_AUTH_DB_PASSWORD: passwords.auth };
      if (!managed) await makeVolume(volume);
    });
    test.afterAll(async () => {
      await Promise.all([front.stop(), provider.stop(), store.stop()]);
      await removeAll();
    });

    test('refuses what belongs to the demo or a developer, and what could not work, each by its name', async () => {
      const refused = async (change: Settings, words: RegExp, command: string[] = managed ? ['serve'] : []) => {
        const { code, text } = await runOnce({ settings: { ...settings, ...(managed ? {} : owner), ...change }, command, ...options() });
        expect(text).toMatch(words);
        expect(code, text).toBe(1);
        // One plain message: no stack, and no secret.
        expect(text).not.toMatch(/^\s+at /m);
        for (const value of [...Object.values(passwords), settings.BETTER_AUTH_SECRET!, settings.FILE_ENCRYPTION_KEY!]) expect(text).not.toContain(value);
      };
      await refused({ ALMODEER_DEV_SIGNIN: '1' }, /^ALMODEER_DEV_SIGNIN is set in production\./m);
      await refused({ ALMODEER_TODAY: '2027-03-10' }, /^ALMODEER_TODAY is set in production\./m);
      await refused({ ALMODEER_DEV_CLOCK: '1' }, /^ALMODEER_DEV_CLOCK is set in production\./m);
      await refused({ ALMODEER_DEMO_SEED: '1' }, /^ALMODEER_DEMO_SEED is set in production\./m);
      await refused({ AI_PROVIDER: 'fixture' }, /^AI_PROVIDER=fixture is set in production\./m);
      await refused({ AI_RECORD: '1' }, /^AI_RECORD is set in production\./m);
      await refused({ OIDC_ISSUER: '', OIDC_CLIENT_ID: '', OIDC_CLIENT_SECRET: '' }, /^Nobody could sign in: no sign-in provider is set\./m);
      await refused({ BETTER_AUTH_URL: 'http://almodeer.example.com' }, /^BETTER_AUTH_URL must start with https:/m);
      if (managed) await refused({}, /^The database is not ready for this version of Almodeer: \d+ of its changes are still to be made\.|does not accept the password of the user almodeer_app/m);
      // Nothing above touched the database.
      expect(await database.ask("select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema')", 'almodeer')).toEqual(['0']);
    });

    test('starts on an empty database, as a user that is not root', async () => {
      if (managed) {
        const prepared = await runOnce({ settings: owner, command: ['prepare'], ...options() });
        expect(prepared.code, prepared.text).toBe(0);
        servers = await Promise.all([server(), server()]);
        worker = await Running.start(`${tag}-worker`, { settings, command: ['worker'], ...options() });
      } else {
        servers = [await server()];
      }
      await front.serves(...servers.map((s) => s.port)).catch(async (error: Error) => {
        throw new Error(`${error.message}\n${(await Promise.all(servers.map((s) => s.logs()))).join('\n')}`);
      });
      for (const s of worker ? [...servers, worker] : servers) {
        const users = (await s.processes()).split('\n').slice(1).filter((line) => /dist\/start\.js/.test(line) && !/tini/.test(line)).map((line) => line.trim().split(/\s+/)[1]);
        expect(users).toEqual(['10001']);
      }
      // No server signs in to the database as its owner, and with a managed one every connection is encrypted.
      const users = await database.ask("select distinct usename || ' ' || coalesce(ssl, false) from pg_stat_activity join pg_stat_ssl using (pid) where datname = 'almodeer'");
      expect(users.length).toBeGreaterThan(0);
      for (const user of users) expect([`almodeer_app ${managed}`, `almodeer_auth ${managed}`]).toContain(user);
      expect(await database.ask("select rolname from pg_roles where rolname like 'almodeer_%' and (rolsuper or rolbypassrls)")).toEqual([]);
    });

    test('the first person signs in, names the organisation, makes a project, adds its contract and exports a report', async () => {
      const first = await Visitor.at(origin);
      await first.signIn(provider, FIRST);
      expect(await first.me()).toMatchObject({ organisations: [{ kind: 'personal' }], pending: [] });
      await first.nameOrganisation(ORGANISATION);
      expect(await first.me()).toMatchObject({ organisations: [{ id: first.org, name: ORGANISATION, kind: 'company' }] });
      const project = await first.newProject(PROJECT, 'CP');
      const document = await first.addContract(project);
      Object.assign(made, { first, project, document, report: await first.approvedReport(project) });
      expect(sha256(await first.original(document))).toBe(sha256(contract));
      await checkExports(first, made.report);
      // A document's pages are drawn by a browser of their own, which the image has to hold.
      expect((await first.firstPageOf(project, GUIDE)).subarray(1, 4).toString()).toBe('PNG');
      if (managed) {
        // What the object store holds is encrypted, and each server had its part of the requests.
        expect(store.objects.size).toBeGreaterThan(0);
        for (const { body } of store.objects.values()) expect(body.subarray(0, 2).toString('latin1')).not.toBe('PK');
        for (const s of servers) expect(front.sent.get(s.port)).toBeGreaterThan(0);
      }
    });

    test('an invitation lets one more person in, by its link alone, and nobody else', async () => {
      const second = await Visitor.at(origin);
      const refused = await second.comeIn(provider, SECOND);
      expect([refused.pathname, refused.searchParams.get('error')]).toEqual(['/sign-in', 'not_invited']);

      const link = new URL(await made.first.invite(made.project, SECOND.email!));
      expect([link.origin, link.pathname.split('/')[1]]).toEqual([origin, 'invite']);
      await second.signIn(provider, SECOND);
      const { pending } = await second.me();
      expect(pending.map((p) => p.id)).toEqual([link.pathname.split('/')[2]]);
      second.org = (await second.ask<{ orgId: string }>('invitations.accept', { id: pending[0]!.id }, 'mutation')).orgId;
      expect(second.org).toBe(made.first.org);
      expect(sha256(await second.original(made.document))).toBe(sha256(contract));
      made.second = second;

      const stranger = await (await Visitor.at(origin)).comeIn(provider, STRANGER);
      expect([stranger.pathname, stranger.searchParams.get('error')]).toEqual(['/sign-in', 'not_invited']);
      expect(await (await Visitor.at(origin)).status('me.get')).toBe(401);
    });

    if (managed) {
      test('what one server is told reaches the people on the other, and one server can go while people work', async () => {
        const [one, two] = servers as [Running, Running];
        const session = (await made.first.request.storageState()).cookies.map((c) => `${c.name}=${c.value}`).join('; ');
        // Straight to the second server, past what stands in front.
        const stream = await fetch(`http://127.0.0.1:${two.port}/api/live?org=${made.first.org}`, { headers: { cookie: session } });
        expect(stream.status).toBe(200);
        const heard: string[] = [];
        const listening = (async () => {
          for await (const part of stream.body!) heard.push(Buffer.from(part).toString());
        })();
        await expect.poll(() => heard.join('')).toContain('event: ready');
        const change = await fetch(`http://127.0.0.1:${one.port}/trpc/plan.addTask`, {
          method: 'POST',
          headers: { cookie: session, 'content-type': 'application/json', origin, 'x-almodeer-org': made.first.org },
          body: JSON.stringify({ json: { projectId: made.project, name: 'Hand over the portal' } }),
        });
        expect(change.status, await change.clone().text()).toBe(200);
        await expect.poll(() => heard.join('')).toContain('event: changed');

        // The host takes the second server out and stops it while requests keep coming.
        const statuses: number[] = [];
        let asking = true;
        const people = Promise.all([made.first, made.second].map(async (by) => {
          while (asking) statuses.push(await by.status('projects.documents', { projectId: made.project }));
        }));
        await front.serves(one.port);
        const { code, ms, logs } = await two.stop();
        await listening;
        asking = false;
        await people;
        expect(code, logs).toBe(0);
        expect(ms).toBeLessThan(25_000);
        logged.push(logs);
        expect(statuses.length).toBeGreaterThan(10);
        expect(new Set(statuses)).toEqual(new Set([200]));
        servers = [one, await server()];
        await front.serves(...servers.map((s) => s.port));
      });

      test('the worker alone does the background work, and what waits is done when it is back', async () => {
        const stopped = await worker!.stop();
        expect(stopped.code, stopped.logs).toBe(0);
        logged.push(stopped.logs);
        const project = await made.first.newProject('Second portal', 'SP');
        const reading = made.first.addContract(project);
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await made.first.ask<{ status: string }[]>('projects.documents', { projectId: project })).toMatchObject([{ status: 'uploaded' }]);
        worker = await Running.start(`${tag}-worker-2`, { settings, command: ['worker'], ...options() });
        await reading;
      });
    }

    test('after everything stops and starts again, everyone is still signed in and nothing is gone', async () => {
      await stopAll();
      // The files are another user's, as they are where a copy was started from an image that numbered its own differently.
      if (!managed) await giveVolume(volume, '999:999');
      servers = await Promise.all(managed ? [server(), server()] : [server()]);
      if (managed) worker = await Running.start(`${tag}-worker-3`, { settings, command: ['worker'], ...options() });
      await front.serves(...servers.map((s) => s.port));
      await stillThere();
      // A file can be added beside those that are there.
      await made.first.addContract(await made.first.newProject('Third portal', 'TP'));
    });

    /** Both people's sessions, the project, the contract as it was uploaded, and the report's files. */
    async function stillThere(): Promise<void> {
      expect(await made.second.me()).toMatchObject({ pending: [] });
      expect(await made.first.me()).toMatchObject({ organisations: [{ id: made.first.org, name: ORGANISATION }] });
      expect(sha256(await made.second.original(made.document))).toBe(sha256(contract));
      await checkExports(made.first, made.report);
    }

    test(managed ? 'the files in the object store are copied to a disk, as a backup is' : 'the files move from the disk to an object store, and the copy goes on from there', async () => {
      if (managed) {
        await makeVolume(volume);
        const copied = await runOnce({ settings, command: ['copy-files', 's3', 'disk'], ...options(), volume });
        expect(copied.code, copied.text).toBe(0);
        expect(copied.text).toContain(`Files copied: ${store.objects.size}. There already: 0.`);
        // They are sealed with a new key, and then with the first again, which the running servers have.
        const first = settings.FILE_ENCRYPTION_KEY!;
        const second = randomBytes(32).toString('base64');
        for (const [key, other] of [[second, first], [first, second]] as const) {
          const sealed = await runOnce({ settings: { ...settings, FILE_ENCRYPTION_KEY: key, FILE_ENCRYPTION_OTHER_KEY: other }, command: ['seal-again'], ...options() });
          expect(sealed.code, sealed.text).toBe(0);
          expect(sealed.text).toContain(`Files sealed with the new key: ${store.objects.size}. Already: 0.`);
        }
        expect(sha256(await made.second.original(made.document))).toBe(sha256(contract));
        // The stored files that nothing here names are asked about with the server's own settings, and one of another copy's is seen.
        const unused = (...words: string[]) => runOnce({ settings, command: ['unused-files', ...words], ...options() });
        const stored = store.objects.size === 1 ? '1 file' : `${store.objects.size} files`;
        expect(await unused()).toEqual({ code: 0, text: expect.stringContaining(`${stored} stored, and each is in use, or was stored within the last day.`) });
        const theirs = `${randomUUID()}/${sha256(Buffer.from('theirs'))}/${randomUUID()}.bin`;
        store.objects.set(theirs, { body: Buffer.from('theirs'), at: 0 });
        expect(await unused('remove')).toEqual({ code: 1, text: expect.stringContaining('Another copy of Almodeer keeps its files here too.') });
        expect(store.objects.delete(theirs)).toBe(true);
        return;
      }
      const both = { ...settings, ...owner, ...objectStore, FILE_STORAGE: 'disk' };
      const copy = () => runOnce({ settings: both, command: ['copy-files', 'disk', 's3'], volume });
      const copied = await copy();
      expect(copied.code, copied.text).toBe(0);
      expect(store.objects.size).toBeGreaterThan(0);
      expect(copied.text).toContain(`Files copied: ${store.objects.size}. There already: 0.`);
      expect((await copy()).text).toContain(`Files copied: 0. There already: ${store.objects.size}.`);
      await stopAll();
      settings = { ...settings, ...objectStore };
      const elsewhere = await Running.start(`${tag}-server-${++started}`, { settings: { ...settings, ...owner } });
      servers = [elsewhere];
      await front.serves(elsewhere.port);
      await stillThere();
    });

    test('what nobody foresaw is answered by a word and logged by its code, and no log holds what people wrote', async () => {
      const { status, words } = await made.first.breaks('Zanzibar');
      expect([status, words]).toEqual([500, expect.stringContaining('"message":"internal"')]);
      expect(words).not.toMatch(/Zanzibar|Failed query/);
      const all = [...logged, ...(await Promise.all([...servers, ...(worker ? [worker] : [])].map((s) => s.logs())))].join('\n');
      expect(all).toMatch(/"event":"api\.error","path":"organisation\.updateGeneral","error":"error","code":"22021"/);
      for (const said of ['Zanzibar', ORGANISATION, PROJECT, 'Qamar', 'contract.docx', ...[FIRST, SECOND, STRANGER].flatMap((p) => [p.name!, p.email!])]) expect(all).not.toContain(said);
      // Every line is an event of the server's own logger, but for what the PDF reader says as it is loaded: it
      // can't draw here, and nobody asks it to.
      const loading = /Warning: Cannot load "@napi-rs\/canvas"[^\n]*\n(Require stack:\n- [^\n]*\n)?|Warning: Cannot polyfill `\w+`[^\n]*\n/g;
      for (const line of all.replace(loading, '').split('\n').filter(Boolean)) expect(line).toMatch(/^\{"at":"[^"]+","level":"(info|warn|error)","event":"[\w.]+"/);
    });

    test('in a browser: someone of the named domain begins from nothing, starts the plans from the contract and invites a colleague', async ({ browser }) => {
      const shot = async (page: Page, n: string) => void (process.env.SHOTS && (await page.screenshot({ path: `${process.env.SHOTS}/${managed ? 's3' : 'disk'}-${n}.png` })));
      const wrong: string[] = [];
      const open = async () => {
        const page = await (await browser.newContext()).newPage();
        // The app asks who is signed in and is told nobody, before anybody is.
        page.on('console', (m) => m.type() === 'error' && !/status of 401/.test(m.text()) && wrong.push(m.text()));
        page.on('pageerror', (e) => wrong.push(e.message));
        return page;
      };
      const page = await open();
      const main = page.getByRole('main');
      const says = (on: Page, name: string) => expect(on.getByRole('heading', { name, exact: true }).first()).toBeVisible();
      await page.goto(origin);
      await expect(page.getByRole('button', { name: /^Continue with/ })).toBeVisible();
      await shot(page, '1-sign-in');
      await signIn(page, provider, OWNER);
      // An owner with no project lands where the first one starts, and so does any page that only a project fills.
      const start = main.getByRole('button', { name: 'Choose the contract' });
      await expect(page).toHaveURL(`${origin}/organisation/projects`);
      await expect(start).toBeVisible();
      await shot(page, '2-first');
      // The next of that domain, on a phone and in Arabic, begins from the same page.
      const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-SA' })).newPage();
      await phone.goto(origin);
      provider.person = HELPER;
      await phone.getByRole('button', { name: /^المتابعة عبر/ }).click();
      await expect(phone).toHaveURL(`${origin}/organisation/projects`);
      const begin = phone.getByRole('main').getByRole('button', { name: 'اختيار ملف العقد', exact: true });
      await expect(begin).toBeInViewport({ ratio: 1 });
      await expect(phone.locator('html')).toHaveAttribute('dir', 'rtl');
      await shot(phone, '2-phone');
      const theirs = phone.waitForEvent('filechooser');
      await begin.click();
      await (await theirs).setFiles(CONTRACT);
      await expect(phone).toHaveURL(`${origin}/projects/new`);
      await says(phone, 'يذكر العقد موعدين');
      await shot(phone, '2-phone-new');
      // Whoever starts over has deleted it.
      await phone.getByRole('button', { name: 'البدء من جديد', exact: true }).click();
      await phone.getByRole('button', { name: 'الحذف والبدء من جديد', exact: true }).click();
      await says(phone, 'البداية من العقد');
      // The same person at another computer, who has no project yet there either.
      const elsewhere = await open();
      await elsewhere.goto(origin);
      await signIn(elsewhere, provider, OWNER);
      await expect(elsewhere).toHaveURL(`${origin}/organisation/projects`);
      await page.goto(`${origin}/plan/team`);
      await expect(page).toHaveURL(`${origin}/organisation/projects`);
      await expect(start).toBeVisible();

      await page.goto(`${origin}/organisation/settings`);
      const name = main.getByRole('textbox', { name: 'Name' });
      await name.fill('Office');
      await name.press('Enter');
      await expect(main.getByText('Saved', { exact: true })).toBeVisible();
      await shot(page, '3-named');

      await page.goto(origin);
      // Two presses and the file: its dates are there before anything is filled in, and they are its own.
      const chooser = page.waitForEvent('filechooser');
      await start.click();
      await (await chooser).setFiles(CONTRACT);
      await says(page, 'The contract names 2 dates');
      await expect(page.getByText('They are the contract’s own dates and nothing more, because Deputy isn’t set up here.')).toBeVisible();
      await shot(page, '4-new-project');
      await page.getByRole('button', { name: 'Go on to the details' }).click();
      await says(page, 'Check the name and the dates');
      await page.getByRole('textbox', { name: 'Name' }).fill('Lab move');
      await expect(page.getByRole('textbox', { name: 'Client' })).toHaveValue('Qamar Health Cluster');
      await shot(page, '5-details');
      await page.getByRole('button', { name: 'Go on to people' }).click();
      await says(page, 'Who is on it?');
      await page.getByRole('button', { name: 'Start the project' }).click();
      // It opens on its own Today, and its contract is where the dates of it stand.
      await expect(page).toHaveURL(`${origin}/today`);
      await expect(page.getByText('Lab move').first()).toBeVisible();
      await shot(page, '6-today');
      await page.goto(`${origin}/plan/contract`);
      await says(page, 'The contract names 2 dates');
      await shot(page, '6-contract');
      await page.goto(`${origin}/plan/documents`);
      await expect(page.getByText('qamar-lab-contract', { exact: false }).first()).toBeVisible();
      await shot(page, '6-documents');
      // What that computer kept from before the project doesn't send them away from it.
      await elsewhere.goto(`${origin}/plan/documents`);
      await expect(elsewhere.getByText('qamar-lab-contract', { exact: false }).first()).toBeVisible();

      // Without Deputy the contract's own dates still lead to its plans, and nothing offered on the way only fails.
      await page.goto(`${origin}/plan/plans`);
      await page.getByRole('link', { name: 'Go to the contract’s dates' }).click();
      await expect(page).toHaveURL(`${origin}/plan/contract`);
      await page.getByRole('button', { name: 'Go through the dates' }).click();
      // The copy keeps the real date, and a day of another year is said with its year.
      const date = page.getByRole('dialog', { name: /^What is due on 30\sSeptember(\s2026)?\?$/ });
      await date.getByRole('radio', { name: 'A milestone' }).click();
      await date.getByRole('button', { name: 'Keep this date' }).click();
      await expect(date).toBeHidden();
      await page.keyboard.press('Escape');
      await says(page, 'One fact kept so far');
      await shot(page, '7-dates');
      await page.goto(`${origin}/plan/plans`);
      await page.getByRole('button', { name: 'Start them from the contract' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Start them from the contract' }).click();
      await says(page, '7 plans are not approved yet');
      await shot(page, '8-plans');
      // The first plan is checked by rules alone where Deputy is off, and the others still wait.
      const unchecked = main.getByText('No second opinion yet', { exact: true });
      await expect(unchecked.first()).toBeVisible();
      const waiting = await unchecked.count();
      await page.getByRole('button', { name: 'Check it for gaps' }).click();
      await expect(unchecked).toHaveCount(waiting - 1, { timeout: 60_000 });
      await shot(page, '8-checked');

      await page.goto(`${origin}/plan/team`);
      await page.getByRole('button', { name: 'Add someone' }).first().click();
      const invite = page.getByRole('dialog', { name: 'Add someone' });
      await invite.getByRole('textbox', { name: 'Name' }).fill(GUEST.name!);
      // Our own side comes first.
      await invite.getByRole('radiogroup').first().getByRole('radio').first().click();
      await invite.getByRole('button', { name: 'Yes', exact: true }).click();
      await invite.getByRole('textbox', { name: 'Work email' }).fill(GUEST.email!);
      await invite.getByRole('radio', { name: /^Co-\u2060?manager/ }).click();
      await shot(page, '9-invite');
      await invite.getByRole('button', { name: 'Add them and make the invitation' }).click();
      const link = (await page.getByText(/\/invite\//).textContent())!.trim();

      const guest = await open();
      await guest.goto(link);
      await signIn(guest, provider, GUEST);
      await says(guest, 'You’re invited to a project');
      await guest.getByRole('button', { name: 'Join the project' }).click();
      await expect(guest).toHaveURL(/\/today/);
      await expect(guest.getByText('Lab move').first()).toBeVisible();
      // Nothing is planned yet, so Today leads to the Schedule, where the date kept from the contract waits to be added.
      await says(guest, 'No task in the Schedule yet');
      await expect(guest.getByText('Nothing needs you today')).toHaveCount(0);
      await shot(guest, '10-colleague');
      await guest.getByRole('link', { name: 'Open the Schedule' }).click();
      await expect(guest).toHaveURL(`${origin}/plan/schedule`);
      await expect(guest.getByText('1 date in the contract has no milestone here.')).toBeVisible();
      await shot(guest, '10-schedule');

      // Documents that can't be read are never taken for a project without a contract.
      const unread = await (await browser.newContext()).newPage();
      await unread.route(/projects\.documents/, async (r) => {
        const asked = new URL(r.request().url()).pathname.split('/').pop()!.split(',');
        const answered = await r.fetch();
        const answers = (await answered.json()) as unknown[];
        answers[asked.indexOf('projects.documents')] = { error: { json: { message: 'internal', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500 } } } };
        await r.fulfill({ response: answered, json: answers });
      });
      await unread.goto(origin);
      await signIn(unread, provider, GUEST);
      await says(unread, 'No task in the Schedule yet');
      await expect(unread.getByText(/No\s+contract/)).toHaveCount(0);

      // While the list of projects can't be read, nobody is told that they have none: the page says so and reads it again.
      const cut = await (await browser.newContext()).newPage();
      await cut.route(/projects\.list/, (r) => r.fulfill({ status: 503, body: '' }));
      await cut.goto(origin);
      await signIn(cut, provider, GUEST);
      const again = cut.getByRole('alert').getByRole('button', { name: 'Try again' });
      await expect(again).toBeVisible();
      await expect(cut.getByText('No projects yet')).toHaveCount(0);
      await shot(cut, '11-no-list');
      await cut.unroute(/projects\.list/);
      await again.click();
      await says(cut, 'No task in the Schedule yet');

      const stranger = await open();
      await stranger.goto(origin);
      await signIn(stranger, provider, STRANGER);
      await expect(stranger.getByText(/Almodeer is open to invited people here/)).toBeVisible();
      await shot(stranger, '12-stranger');
      expect(wrong).toEqual([]);
      for (const p of [page, phone, elsewhere, guest, unread, cut, stranger]) await p.context().close();
    });
  });
}
