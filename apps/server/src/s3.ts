/**
 * The little of the S3 interface that keeping files needs: put, get, delete and list, signed with AWS
 * Signature Version 4. AWS S3 speaks it, and so do most object stores (Cloudflare R2, Google Cloud
 * Storage's interoperable endpoint, MinIO, DigitalOcean Spaces and others), so one store works on any of
 * them. Written here and not taken from the AWS SDK, which would bring a great many packages for four requests.
 */
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { MB } from './memory';

export interface S3Settings {
  bucket: string;
  region: string;
  /** The store's address when it is not AWS, such as https://storage.example.com. */
  endpoint?: string;
  /** Whether the bucket is named in the path (endpoint/bucket/key) and not in the host (bucket.endpoint/key). */
  pathStyle: boolean;
}

export interface Credentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  /** When temporary credentials run out, in milliseconds; never, for a key of one's own. */
  expires?: number;
}

/** The store answered with a refusal or a fault. The message holds its status and code, never what was stored. */
export class S3Error extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`The object store answered ${status} ${code}`);
  }
}

const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

/** RFC 3986: every byte but the unreserved characters is percent-encoded, in upper case. */
const encode = (text: string) => encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export interface Unsigned {
  method: string;
  host: string;
  /** The path with each part already percent-encoded, starting with a slash. */
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: Uint8Array;
}

/** The headers that sign a request, and its encoded query (AWS Signature Version 4, in the Authorization header). */
export function sign(request: Unsigned, credentials: Credentials, region: string, at: Date): { headers: Record<string, string>; query: string } {
  const time = at.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = time.slice(0, 8);
  const payload = hash(request.body ?? '');
  const headers: Record<string, string> = {
    ...request.headers,
    host: request.host,
    'x-amz-content-sha256': payload,
    'x-amz-date': time,
    ...(credentials.sessionToken ? { 'x-amz-security-token': credentials.sessionToken } : {}),
  };
  const names = Object.keys(headers).sort();
  const query = Object.entries(request.query ?? {})
    .map(([k, v]) => `${encode(k)}=${encode(v)}`)
    .sort()
    .join('&');
  const canonical = [request.method, request.path, query, ...names.map((n) => `${n}:${headers[n]!.trim()}`), '', names.join(';'), payload].join('\n');
  const scope = `${day}/${region}/s3/aws4_request`;
  const key = hmac(hmac(hmac(hmac(`AWS4${credentials.secretAccessKey}`, day), region), 's3'), 'aws4_request');
  const signature = hmac(key, ['AWS4-HMAC-SHA256', time, scope, hash(canonical)].join('\n')).toString('hex');
  const { host: _host, ...sent } = headers;
  return { headers: { ...sent, authorization: `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}` }, query };
}

/** Temporary credentials are renewed this long before they run out. */
const RENEW_MS = 5 * 60 * 1000;
const ASK_MS = 3_000;

/** Keeps credentials until shortly before they run out, and asks for them once however many requests wait. */
function kept(find: () => Promise<Credentials>): () => Promise<Credentials> {
  let known: Credentials | null = null;
  let asking: Promise<Credentials> | null = null;
  return async () => {
    if (known && (known.expires === undefined || known.expires - RENEW_MS > Date.now())) return known;
    asking ??= find()
      .then((found) => (known = found))
      .finally(() => {
        asking = null;
      });
    // Credentials that still work outlast a moment when new ones can't be had.
    return asking.catch((error: unknown) => {
      if (known?.expires !== undefined && known.expires > Date.now()) return known;
      throw error;
    });
  };
}

interface Role {
  AccessKeyId?: string;
  SecretAccessKey?: string;
  Token?: string;
  Expiration?: string;
}

async function askRole(url: string, init: RequestInit): Promise<string> {
  const answer = await fetch(url, { ...init, signal: AbortSignal.timeout(ASK_MS) });
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`);
  return answer.text();
}

function fromRole(text: string): Credentials {
  const role = JSON.parse(text) as Role;
  if (!role.AccessKeyId || !role.SecretAccessKey || !role.Token || !role.Expiration) throw new Error('the answer holds no credentials');
  return { accessKeyId: role.AccessKeyId, secretAccessKey: role.SecretAccessKey, sessionToken: role.Token, expires: Date.parse(role.Expiration) };
}

/** The container's own endpoint for its role: a loopback or link-local address of ECS or EKS, or any over https. */
function roleEndpoint(env: Record<string, string | undefined>): string | null {
  if (env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI) return `http://169.254.170.2${env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI}`;
  const full = env.AWS_CONTAINER_CREDENTIALS_FULL_URI;
  if (!full) return null;
  const { protocol, hostname } = new URL(full);
  if (protocol !== 'https:' && !/^(localhost|127(\.\d+){3}|\[::1\]|169\.254\.170\.(2|23)|\[fd00:ec2::23\])$/.test(hostname)) {
    throw new Error('AWS_CONTAINER_CREDENTIALS_FULL_URI must use https, or name the container’s own host');
  }
  return full;
}

const INSTANCE = 'http://169.254.169.254/latest';

/**
 * Where the store's credentials come from: a key given in the settings, else the role AWS gives the
 * container (ECS tasks, EKS Pod Identity), else the role of the EC2 machine. With a role there is no key
 * to keep: the credentials are temporary and renewed here.
 */
export function credentialsFrom(env: Record<string, string | undefined>): () => Promise<Credentials> {
  const { AWS_ACCESS_KEY_ID: accessKeyId, AWS_SECRET_ACCESS_KEY: secretAccessKey, AWS_SESSION_TOKEN: sessionToken } = env;
  if (accessKeyId && secretAccessKey) return async () => ({ accessKeyId, secretAccessKey, ...(sessionToken ? { sessionToken } : {}) });
  const endpoint = roleEndpoint(env);
  if (endpoint) {
    return kept(async () => {
      const file = env.AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE;
      const token = file ? (await readFile(file, 'utf8')).trim() : env.AWS_CONTAINER_AUTHORIZATION_TOKEN;
      return fromRole(await askRole(endpoint, { headers: token ? { authorization: token } : {} }));
    });
  }
  return kept(async () => {
    const token = await askRole(`${INSTANCE}/api/token`, { method: 'PUT', headers: { 'x-aws-ec2-metadata-token-ttl-seconds': '300' } });
    const headers = { 'x-aws-ec2-metadata-token': token };
    const roles = `${INSTANCE}/meta-data/iam/security-credentials/`;
    const role = (await askRole(roles, { headers })).trim().split('\n')[0]!;
    return fromRole(await askRole(`${roles}${encode(role)}`, { headers }));
  });
}

const ATTEMPTS = 4;
/** How long one request may take: a minute, and more for a large file on a slow line. */
const allowed = (bytes: number) => 60_000 + Math.ceil(bytes / 256);

const xml = (text: string) => text.replace(/&(amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-fA-F]+));/g, (_all, name: string, dec?: string, hex?: string) =>
  dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name]!,
);
const tag = (text: string, name: string) => {
  const m = new RegExp(`<${name}>([^<]*)</${name}>`).exec(text);
  return m ? xml(m[1]!) : null;
};

export interface Listed {
  name: string;
  modified: number;
  bytes: number;
}

/** A large body a piece at a time: `fetch` makes a copy of one it is given whole. */
async function* inPieces(body: Uint8Array): AsyncGenerator<Uint8Array> {
  for (let at = 0; at < body.byteLength; at += MB) yield body.subarray(at, at + MB);
}

export class S3 {
  private readonly base: URL;

  constructor(
    private readonly settings: S3Settings,
    private readonly credentials: () => Promise<Credentials>,
    /** Waits between attempts; tests make it short. */
    private readonly waitMs = 200,
  ) {
    const { bucket, region, endpoint, pathStyle } = settings;
    const address = new URL(endpoint ?? `https://s3.${region}.${region.startsWith('cn-') ? 'amazonaws.com.cn' : 'amazonaws.com'}`);
    if (!pathStyle) address.hostname = `${bucket}.${address.hostname}`;
    this.base = address;
  }

  /** One request, tried again when the line fails or the store asks for patience: every request here may be sent twice without harm. */
  private async send(method: string, name: string, query: Record<string, string> = {}, body?: Uint8Array, range?: string): Promise<Response> {
    const folder = this.base.pathname.replace(/\/$/, '');
    const path = `${folder}${this.settings.pathStyle ? `/${encode(this.settings.bucket)}` : ''}/${name.split('/').map(encode).join('/')}`;
    for (let attempt = 1; ; attempt++) {
      let failure: unknown;
      try {
        const signed = sign({ method, host: this.base.host, path, query, body }, await this.credentials(), this.settings.region, new Date());
        const large = body && body.byteLength > MB;
        const answer = await fetch(`${this.base.origin}${path}${signed.query ? `?${signed.query}` : ''}`, {
          method,
          headers: { ...signed.headers, ...(range ? { range } : {}), ...(large ? { 'content-length': String(body.byteLength) } : {}) },
          body: (large ? inPieces(body) : body) as BodyInit | undefined,
          ...(large ? { duplex: 'half' as const } : {}),
          redirect: 'manual',
          signal: AbortSignal.timeout(allowed(body?.byteLength ?? 64 * 1024 * 1024)),
        });
        if (answer.ok) return answer;
        const said = await answer.text().catch(() => '');
        failure = new S3Error(answer.status, tag(said, 'Code') ?? (answer.status === 404 ? 'NotFound' : 'Refused'));
        if (answer.status < 500 && answer.status !== 429) throw failure;
      } catch (error) {
        if (error instanceof S3Error && error.status < 500 && error.status !== 429) throw error;
        failure = error;
      }
      if (attempt === ATTEMPTS) throw failure;
      await new Promise((r) => setTimeout(r, this.waitMs * 2 ** (attempt - 1) * (0.5 + Math.random())));
    }
  }

  async put(name: string, body: Uint8Array): Promise<void> {
    await (await this.send('PUT', name, {}, body)).arrayBuffer();
  }

  /** The answer with what is under a name, or null when nothing is. */
  private async found(name: string, range?: string): Promise<Response | null> {
    try {
      return await this.send('GET', name, {}, undefined, range);
    } catch (error) {
      if (error instanceof S3Error && error.status === 404 && error.code !== 'NoSuchBucket') return null;
      throw error;
    }
  }

  /** The bytes under a name, all of them or those from one place to another, or null when there are none. */
  async get(name: string, part?: { from: number; to: number }): Promise<Buffer | null> {
    const answer = await this.found(name, part && `bytes=${part.from}-${part.to - 1}`);
    if (!answer) return null;
    const bytes = Buffer.from(await answer.arrayBuffer());
    // A store that gives all of it where a part was asked for.
    return part && answer.status === 200 ? bytes.subarray(part.from, part.to) : bytes;
  }

  /** The bytes under a name as they come, or null when there are none. */
  async stream(name: string): Promise<AsyncIterable<Buffer> | null> {
    const answer = await this.found(name);
    if (!answer) return null;
    const body = answer.body as unknown as AsyncIterable<Uint8Array> | null;
    return (async function* () {
      for await (const piece of body ?? []) yield Buffer.from(piece.buffer, piece.byteOffset, piece.byteLength);
    })();
  }

  /** Deletes a name; one already gone is not an error. */
  async delete(name: string): Promise<void> {
    try {
      await (await this.send('DELETE', name)).arrayBuffer();
    } catch (error) {
      if (!(error instanceof S3Error && error.status === 404 && error.code !== 'NoSuchBucket')) throw error;
    }
  }

  /** Every name that starts with `prefix`, in order, with when each was written and its size. */
  async *list(prefix: string): AsyncIterable<Listed> {
    let from: string | null = null;
    do {
      const text: string = await (await this.send('GET', '', { 'list-type': '2', prefix, ...(from ? { 'continuation-token': from } : {}) })).text();
      for (const [, one] of text.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) yield { name: tag(one!, 'Key')!, modified: Date.parse(tag(one!, 'LastModified')!), bytes: Number(tag(one!, 'Size')) };
      from = tag(text, 'IsTruncated') === 'true' ? tag(text, 'NextContinuationToken') : null;
    } while (from);
  }
}
