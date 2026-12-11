import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type APIRequestContext } from '@playwright/test';
import { DEMO, trpc } from './helpers';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');

/** The organisation template and logo fixtures of docs/reports-and-sponsor.md section 18.2. */
export const TEMPLATE = (name: string) => path.resolve(here, '../fixtures/templates', name);

export interface ReportFiles {
  client: string;
  monthly: string;
  steering: string;
  draft: string;
  tokens: { live: string; expired: string };
}

/**
 * The HAND-WRITTEN approved reports and live links of packages/db/test/report-files-fixture.ts, written
 * to the journeys' database once (they carry the organisation's logo when one is uploaded first), with
 * their ids and tokens. Until report preparation is merged, nothing in the app composes a report.
 */
export function reportFilesFixture(): ReportFiles {
  const out = execFileSync('pnpm', ['--filter', '@almodeer/db', 'exec', 'tsx', 'scripts/report-files.ts'], {
    cwd: root,
    env: { ...process.env, PG_DATABASE: 'almodeer_e2e' },
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').at(-1)!) as ReportFiles;
}

/** Uploads a fixture to Organisation settings as the person signed in on this request context, as the sheet does. */
export async function uploadToOrganisation(request: APIRequestContext, kind: 'templates' | 'logo', name: string, fields: Record<string, string> = {}): Promise<number> {
  const res = await request.post(`/api/organisation/${kind}`, {
    headers: { 'x-almodeer-org': DEMO.org },
    multipart: { file: { name, mimeType: 'application/octet-stream', buffer: readFileSync(TEMPLATE(name)) }, ...fields },
  });
  return res.status();
}

/** Maha Qasim's logo and two templates, uploaded once, as C4 has them: the request context must be signed in as an owner or admin. */
export async function organisationUploads(request: APIRequestContext): Promise<void> {
  const settings = await trpc<{ templates: { name: string }[]; logo: unknown }>(request, 'organisation.settings', undefined, 'query');
  if (!settings.logo) expect(await uploadToOrganisation(request, 'logo', 'sarab-logo.png')).toBe(201);
  for (const name of ['sarab-report.docx', 'sarab-steering.pptx']) {
    if (!settings.templates.some((t) => `${t.name}.${name.split('.')[1]}` === name)) expect(await uploadToOrganisation(request, 'templates', name, { language: 'en' })).toBe(201);
  }
}
