/** The people of the production walk, and what they do through the server's own routes, as the app does. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, request, type APIRequestContext } from '@playwright/test';
import type { OidcStandIn, Person } from '../../server/test/oidcStandIn';

export const GUIDE = fileURLToPath(new URL('../fixtures/archive/qlr-user-guide.pdf', import.meta.url));
export const CONTRACT = fileURLToPath(new URL('../fixtures/contracts/qamar-lab-contract.docx', import.meta.url));

const someone = (name: string, email: string): Person => ({ sub: email, email, email_verified: true, name });
/** The one address the copy lets open an account; the second is let in by an invitation alone. */
export const FIRST = someone('First Person', 'first@home.example');
export const SECOND = someone('Second Person', 'second@home.example');
/** Someone at the one domain the copy lets open accounts, for the steps in a browser. */
export const OWNER = someone('Office Owner', 'owner@office.example');
export const HELPER = someone('Office Helper', 'helper@office.example');
export const GUEST = someone('Invited Colleague', 'colleague@partner.example');
export const STRANGER = someone('A Stranger', 'stranger@elsewhere.example');

export const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

export interface Report {
  id: string;
  version: number;
}

/** One person's requests to the copy at one address. */
export class Visitor {
  org = '';

  private constructor(
    readonly request: APIRequestContext,
    readonly origin: string,
  ) {}

  static async at(origin: string): Promise<Visitor> {
    return new Visitor(await request.newContext({ ignoreHTTPSErrors: true }), origin);
  }

  private headers = (): Record<string, string> => ({ origin: this.origin, ...(this.org ? { 'x-almodeer-org': this.org } : {}) });

  private async asked(procedure: string, input: unknown, kind: 'query' | 'mutation') {
    return kind === 'query'
      ? this.request.get(`${this.origin}/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify({ json: input ?? null }))}`, { headers: this.headers() })
      : this.request.post(`${this.origin}/trpc/${procedure}`, { data: { json: input }, headers: this.headers() });
  }

  async ask<T>(procedure: string, input?: unknown, kind: 'query' | 'mutation' = 'query'): Promise<T> {
    const res = await this.asked(procedure, input, kind);
    expect(res.ok(), `${procedure}: ${res.status()} ${await res.text()}`).toBe(true);
    return ((await res.json()) as { result: { data: { json: T } } }).result.data.json;
  }

  /** The status a request ends with, for one that should be refused. */
  status = async (procedure: string, input?: unknown): Promise<number> => (await this.asked(procedure, input, 'query')).status();

  /** Renames the organisation to something the database refuses and no check foresees, and gives back the answer. */
  async breaks(name: string): Promise<{ status: number; words: string }> {
    const { version, projectCreation } = await this.ask<{ version: number; projectCreation: string }>('organisation.general');
    const res = await this.asked('organisation.updateGeneral', { name: `${name}\u0000`, projectCreation, version }, 'mutation');
    return { status: res.status(), words: await res.text() };
  }

  /** Goes to the provider and back as the sign-in screen does, and says where that led. */
  async comeIn(provider: OidcStandIn, person: Person): Promise<URL> {
    provider.person = person;
    const asked = await this.request.post(`${this.origin}/api/auth/sign-in/social`, { data: { provider: 'oidc', callbackURL: '/', errorCallbackURL: '/sign-in' }, headers: { origin: this.origin } });
    expect(asked.ok(), await asked.text()).toBe(true);
    return new URL((await this.request.get(((await asked.json()) as { url: string }).url)).url());
  }

  async signIn(provider: OidcStandIn, person: Person): Promise<void> {
    expect((await this.comeIn(provider, person)).pathname).toBe('/');
    this.org = (await this.me()).organisations[0]?.id ?? '';
  }

  me = () => this.ask<{ organisations: { id: string; name: string; kind: string }[]; pending: { id: string; orgId: string }[] }>('me.get');

  async nameOrganisation(name: string): Promise<void> {
    const { version, projectCreation } = await this.ask<{ version: number; projectCreation: string }>('organisation.general');
    await this.ask('organisation.updateGeneral', { name, projectCreation, version }, 'mutation');
  }

  async newProject(name: string, code: string): Promise<string> {
    const about = { name, code, client: 'Qamar Health Cluster', ourParty: null, startsOn: null, finishesOn: null, managerId: null, people: [] };
    const { projectId } = await this.ask<{ projectId: string }>('newProject.create', { ...about, template: 'step_by_step', approach: 'step_by_step', clientPart: 'our_side', language: 'en' }, 'mutation');
    return projectId;
  }

  /** Uploads the contract, and waits until the background worker has read its text. */
  async addContract(projectId: string): Promise<string> {
    const res = await this.request.post(`${this.origin}/api/projects/${projectId}/documents`, {
      headers: this.headers(),
      multipart: { file: { name: 'contract.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: readFileSync(CONTRACT) }, kind: 'contract' },
    });
    expect(res.status(), await res.text()).toBe(201);
    type Documents = { id: string; status: string }[];
    await expect.poll(async () => (await this.ask<Documents>('projects.documents', { projectId })).map((d) => d.status), { timeout: 90_000 }).toEqual(['parsed']);
    return (await this.ask<Documents>('projects.documents', { projectId }))[0]!.id;
  }

  /** Adds a PDF to the project's documents, and gives the first page of its preview, once the worker has drawn it. */
  async firstPageOf(projectId: string, pdf: string): Promise<Buffer> {
    const res = await this.request.post(`${this.origin}/api/projects/${projectId}/archive`, {
      headers: this.headers(),
      multipart: { file: { name: 'guide.pdf', mimeType: 'application/pdf', buffer: readFileSync(pdf) }, kind: 'deliverable', lifecycle: 'approved' },
    });
    expect(res.status(), await res.text()).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const pages = async () => (await this.ask<{ links: { pages: string[] } }>('archive.file', { id })).links.pages;
    await expect.poll(async () => (await pages()).length, { timeout: 90_000 }).toBeGreaterThan(0);
    return this.follow((await pages())[0]!);
  }

  /** The uploaded file as it comes back, by a link signed for this person. */
  async original(documentId: string): Promise<Buffer> {
    const { path } = await this.ask<{ path: string }>('projects.fileLink', { documentId }, 'mutation');
    return this.follow(path);
  }

  async approvedReport(projectId: string): Promise<Report> {
    const { id } = await this.ask<{ id: string }>('reports.create', { projectId, kind: 'weekly_status', language: 'en' }, 'mutation');
    const { version } = await this.ask<{ version: number }>('reports.get', { projectId, id, locale: 'en' });
    return { id, version: (await this.ask<{ version: number }>('reports.approve', { id, version, includeOnPurpose: true }, 'mutation')).version };
  }

  async exported(report: Report, format: 'pdf' | 'docx'): Promise<Buffer> {
    const { url } = await this.ask<{ url: string }>('reportDelivery.exportLink', { id: report.id, format, language: 'en', template: null }, 'mutation');
    return this.follow(url);
  }

  private async follow(link: string): Promise<Buffer> {
    const res = await this.request.get(new URL(link, this.origin).href);
    expect(res.status(), link.split('?')[0]).toBe(200);
    return res.body();
  }

  async invite(projectId: string, email: string): Promise<string> {
    const { link } = await this.ask<{ link: string }>('invitations.create', { email, orgRole: 'member', projectId, projectRole: 'co_manager' }, 'mutation');
    return link;
  }
}
