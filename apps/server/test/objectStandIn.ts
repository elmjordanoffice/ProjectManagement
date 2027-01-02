/**
 * An S3-compatible store for the tests, in memory: put, get, delete and list as AWS documents them, with
 * every request's signature checked by a reading of its own. It never leaves the tests (scripts/build.ts
 * bundles only src/, and the image's walk looks for it there).
 */
import { createHash, createHmac } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

export interface StandInOptions {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  /** How many names one page of a list holds. */
  page?: number;
}

export class ObjectStandIn {
  readonly objects = new Map<string, { body: Buffer; at: number }>();
  /** Every request answered, as `METHOD name`, in order. */
  readonly asked: string[] = [];
  /** Answers the next this many requests with 503, as a busy store does. */
  busy = 0;
  /** Called before a request is answered, so that a test can do something else in between. */
  before: ((method: string, name: string) => Promise<void> | void) | null = null;
  private readonly server: Server;

  constructor(private readonly options: StandInOptions) {
    this.server = createServer((req, res) => {
      void this.answer(req).then(({ status, body }) => {
        res.writeHead(status, { 'content-type': typeof body === 'string' ? 'application/xml' : 'application/octet-stream' });
        res.end(body);
      });
    });
  }

  async start(): Promise<string> {
    await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((r) => this.server.close(r));
  }

  /** The code of what is wrong with a request's signature, or null. */
  private refused(req: IncomingMessage, body: Buffer): string | null {
    const { accessKeyId, secretAccessKey, sessionToken, region } = this.options;
    const said = /^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request, SignedHeaders=([^,]+), Signature=([0-9a-f]{64})$/.exec(req.headers.authorization ?? '');
    if (!said) return 'AccessDenied';
    const [, id, day, named, signed, signature] = said;
    if (id !== accessKeyId) return 'InvalidAccessKeyId';
    if (named !== region) return 'AuthorizationHeaderMalformed';
    if ((req.headers['x-amz-security-token'] ?? undefined) !== sessionToken) return 'InvalidToken';
    if (req.headers['x-amz-content-sha256'] !== hash(body)) return 'XAmzContentSHA256Mismatch';
    if (!signed!.split(';').includes('host')) return 'AccessDenied';
    const [path, search = ''] = req.url!.split('?') as [string, string?];
    const canonical = `${req.method}\n${path}\n${search.split('&').sort().join('&')}\n${signed!
      .split(';')
      .map((n) => `${n}:${String(req.headers[n]).trim()}\n`)
      .join('')}\n${signed}\n${hash(body)}`;
    const text = `AWS4-HMAC-SHA256\n${String(req.headers['x-amz-date'])}\n${day}/${region}/s3/aws4_request\n${hash(canonical)}`;
    const key = ['s3', 'aws4_request'].reduce((k, part) => hmac(k, part), hmac(hmac(`AWS4${secretAccessKey}`, day!), region));
    return hmac(key, text).toString('hex') === signature ? null : 'SignatureDoesNotMatch';
  }

  private async answer(req: IncomingMessage): Promise<{ status: number; body: string | Buffer }> {
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part as Buffer);
    const body = Buffer.concat(parts);
    const fault = (status: number, code: string) => ({ status, body: `<?xml version="1.0"?><Error><Code>${code}</Code><Message>Refused.</Message></Error>` });
    const url = new URL(req.url!, 'http://store');
    const [, bucket, ...rest] = url.pathname.split('/').map(decodeURIComponent);
    const name = rest.join('/');
    if (this.busy > 0) {
      this.busy -= 1;
      return fault(503, 'SlowDown');
    }
    const wrong = this.refused(req, body);
    if (wrong) return fault(403, wrong);
    if (bucket !== this.options.bucket) return fault(404, 'NoSuchBucket');
    await this.before?.(req.method!, name);
    this.asked.push(`${req.method} ${name}`);
    const now = Date.now();
    // Nor does the true one take a file that doesn't say how large it is.
    if (req.method === 'PUT' && req.headers['content-length'] === undefined) return fault(411, 'MissingContentLength');
    if (req.method === 'PUT') this.objects.set(name, { body, at: now });
    else if (req.method === 'DELETE') this.objects.delete(name);
    else if (name) {
      const found = this.objects.get(name)?.body;
      if (!found) return fault(404, 'NoSuchKey');
      const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range ?? '');
      if (!range) return { status: 200, body: found };
      if (Number(range[1]) >= found.length) return fault(416, 'InvalidRange');
      return { status: 206, body: found.subarray(Number(range[1]), Number(range[2]) + 1) };
    }
    else {
      const prefix = url.searchParams.get('prefix') ?? '';
      const after = url.searchParams.get('continuation-token') ?? '';
      const names = [...this.objects.keys()].filter((n) => n.startsWith(prefix) && `${n}&` > after).sort();
      const shown = names.slice(0, this.options.page ?? 1000);
      const more = shown.length < names.length;
      const contents = shown.map((n) => `<Contents><Key>${n}</Key><LastModified>${new Date(Math.floor(this.objects.get(n)!.at / 1000) * 1000).toISOString()}</LastModified><Size>${this.objects.get(n)!.body.length}</Size></Contents>`);
      // A token is opaque, and may hold what XML writes otherwise.
      const next = more ? `<NextContinuationToken>${shown.at(-1)}&amp;</NextContinuationToken>` : '';
      return { status: 200, body: `<?xml version="1.0"?><ListBucketResult><IsTruncated>${more}</IsTruncated>${contents.join('')}${next}</ListBucketResult>` };
    }
    return { status: req.method === 'DELETE' ? 204 : 200, body: '' };
  }
}
