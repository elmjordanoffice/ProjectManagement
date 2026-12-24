/**
 * An OpenID Connect provider for tests alone: it lets in whoever `person` says, without a page, and checks
 * what a real one checks: the client, its secret, the address it returns to and the code's proof (PKCE).
 */
import { createHash, generateKeyPairSync, randomUUID, sign, type KeyObject } from 'node:crypto';
import { createServer, type RequestListener, type Server } from 'node:http';
import { createServer as createTlsServer } from 'node:https';
import type { AddressInfo } from 'node:net';

export interface Person {
  sub: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
}

const base64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');

export class OidcStandIn {
  readonly clientId = 'almodeer';
  readonly clientSecret = `secret-${randomUUID()}`;
  /** Who signs in next; null refuses, as somebody who presses Cancel. */
  person: Person | null = null;
  /** How the token endpoint takes the client's secret, as its discovery document says; undefined leaves the document silent. */
  methods: string[] | undefined = ['client_secret_basic', 'client_secret_post'];
  /** What an ID token says that a true one does not, for the tests that must refuse it. */
  claims: Record<string, unknown> = {};
  /** Signs with a key the provider does not publish. */
  forged = false;
  /** The requests to the token endpoint, by how the secret came. */
  readonly secretsBy: string[] = [];

  private readonly key = generateKeyPairSync('rsa', { modulusLength: 2048 });
  private readonly stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });
  private readonly codes = new Map<string, { person: Person; nonce: string | null; challenge: string | null; redirect: string }>();
  private readonly tokens = new Map<string, Person>();
  private server: Server;
  private readonly answer: RequestListener;
  issuer = '';

  constructor() {
    this.answer = (req, res) => {
      const url = new URL(req.url!, this.issuer);
      const json = (status: number, body: unknown) => void res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      if (url.pathname === '/.well-known/openid-configuration') {
        return json(200, {
          issuer: this.issuer,
          authorization_endpoint: `${this.issuer}/authorize`,
          token_endpoint: `${this.issuer}/token`,
          userinfo_endpoint: `${this.issuer}/userinfo`,
          jwks_uri: `${this.issuer}/keys`,
          id_token_signing_alg_values_supported: ['RS256'],
          ...(this.methods ? { token_endpoint_auth_methods_supported: this.methods } : {}),
        });
      }
      if (url.pathname === '/keys') return json(200, { keys: [{ ...this.key.publicKey.export({ format: 'jwk' }), kid: 'one', alg: 'RS256', use: 'sig' }] });
      if (url.pathname === '/authorize') {
        const q = url.searchParams;
        const back = new URL(q.get('redirect_uri')!);
        back.searchParams.set('state', q.get('state') ?? '');
        if (q.get('client_id') !== this.clientId || q.get('response_type') !== 'code' || !q.get('scope')?.split(' ').includes('openid')) return json(400, { error: 'invalid_request' });
        if (!this.person) back.searchParams.set('error', 'access_denied');
        else {
          const code = randomUUID();
          this.codes.set(code, { person: this.person, nonce: q.get('nonce'), challenge: q.get('code_challenge'), redirect: q.get('redirect_uri')! });
          back.searchParams.set('code', code);
        }
        return void res.writeHead(302, { location: back.href }).end();
      }
      if (url.pathname === '/token') {
        const parts: Buffer[] = [];
        req.on('data', (part: Buffer) => parts.push(part));
        req.on('end', () => {
          const form = new URLSearchParams(Buffer.concat(parts).toString());
          const basic = /^Basic (.+)$/.exec(req.headers.authorization ?? '')?.[1];
          const by = basic ? 'client_secret_basic' : 'client_secret_post';
          this.secretsBy.push(by);
          const [id, secret] = basic ? Buffer.from(basic, 'base64').toString().split(':').map(decodeURIComponent) : [form.get('client_id'), form.get('client_secret')];
          if (id !== this.clientId || secret !== this.clientSecret || !(this.methods ?? ['client_secret_basic']).includes(by)) return json(401, { error: 'invalid_client' });
          const code = this.codes.get(form.get('code') ?? '');
          this.codes.delete(form.get('code') ?? '');
          const proof = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
          if (!code || code.redirect !== form.get('redirect_uri') || code.challenge !== proof) return json(400, { error: 'invalid_grant' });
          const access = randomUUID();
          this.tokens.set(access, code.person);
          const now = Math.floor(Date.now() / 1000);
          const claims = { iss: this.issuer, aud: this.clientId, iat: now, exp: now + 300, ...(code.nonce ? { nonce: code.nonce } : {}), ...code.person, ...this.claims };
          json(200, { access_token: access, token_type: 'Bearer', expires_in: 300, id_token: this.token(claims, this.forged ? this.stranger.privateKey : this.key.privateKey) });
        });
        return;
      }
      if (url.pathname === '/userinfo') {
        const person = this.tokens.get(req.headers.authorization?.replace('Bearer ', '') ?? '');
        return person ? json(200, person) : json(401, { error: 'invalid_token' });
      }
      json(404, { error: 'not_found' });
    };
    this.server = createServer(this.answer);
  }

  private token(claims: Record<string, unknown>, key: KeyObject): string {
    const text = `${base64url(JSON.stringify({ alg: 'RS256', kid: 'one', typ: 'JWT' }))}.${base64url(JSON.stringify(claims))}`;
    return `${text}.${base64url(sign('sha256', Buffer.from(text), key))}`;
  }

  /** Listens at an address; with a certificate for it, over https, as every provider outside this machine must. */
  async start(port = 0, host = '127.0.0.1', tls?: { cert: string; key: string }): Promise<this> {
    if (tls) this.server = createTlsServer(tls, this.answer);
    await new Promise<void>((resolve) => this.server.listen(port, host, resolve));
    this.issuer = `${tls ? 'https' : 'http'}://${host}:${(this.server.address() as AddressInfo).port}`;
    return this;
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  /** The settings of a copy that signs in here. */
  settings(name = 'Example ID') {
    return { OIDC_ISSUER: this.issuer, OIDC_CLIENT_ID: this.clientId, OIDC_CLIENT_SECRET: this.clientSecret, OIDC_NAME: name };
  }
}
