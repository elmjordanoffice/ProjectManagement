/**
 * What stands in front of a copy on a real host, for the production walk alone: it answers HTTPS with a
 * certificate made for the run, asks every server whether it is ready, sends each request to the next one
 * that is, and says in X-Forwarded-For where the request came from.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

export interface Certificate {
  ca: string;
  cert: string;
  key: string;
}

/** An authority made on the spot and a certificate it signs for `localhost` or an IP address, as a managed database or a load balancer has one. */
export function certificate(address?: string): Certificate {
  const dir = mkdtempSync(path.join(tmpdir(), 'walk-tls-'));
  const at = (name: string) => path.join(dir, name);
  const openssl = (...args: string[]) => execFileSync('openssl', args, { stdio: 'pipe' });
  try {
    openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=Walk authority', '-keyout', at('ca.key'), '-out', at('ca.crt'));
    openssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=Walk', '-addext', `subjectAltName=${address ? `IP:${address}` : 'DNS:localhost'}`, '-keyout', at('key'), '-out', at('csr'));
    openssl('x509', '-req', '-in', at('csr'), '-CA', at('ca.crt'), '-CAkey', at('ca.key'), '-days', '2', '-copy_extensions', 'copy', '-out', at('crt'));
    return { ca: readFileSync(at('ca.crt'), 'utf8'), cert: readFileSync(at('crt'), 'utf8'), key: readFileSync(at('key'), 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export class Front {
  /** The ports of the servers behind it. */
  servers: number[] = [];
  /** How many requests each port answered. */
  readonly sent = new Map<number, number>();
  private ready = new Set<number>();
  private turn = 0;
  private readonly server: Server;
  private readonly asking: NodeJS.Timeout;

  constructor({ cert, key }: Certificate) {
    this.server = createServer({ cert, key }, (req, res) => {
      const able = this.servers.filter((p) => this.ready.has(p));
      const port = able[this.turn++ % Math.max(1, able.length)];
      if (port === undefined) return void res.writeHead(503).end('No server is ready.');
      const from = req.socket.remoteAddress!;
      const forwarded = [req.headers['x-forwarded-for'], from].filter(Boolean).join(', ');
      const on = request({ port, host: '127.0.0.1', method: req.method, path: req.url, headers: { ...req.headers, 'x-forwarded-for': forwarded, 'x-forwarded-proto': 'https' } }, (answer) => {
        this.sent.set(port, (this.sent.get(port) ?? 0) + 1);
        res.writeHead(answer.statusCode!, answer.headers);
        answer.pipe(res);
        answer.on('error', () => res.destroy());
      });
      on.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end('The server did not answer.')));
      res.on('close', () => on.destroy());
      req.pipe(on);
    });
    this.asking = setInterval(() => void this.ask(), 500);
  }

  private async ask(): Promise<void> {
    for (const port of this.servers) {
      const answer = await fetch(`http://127.0.0.1:${port}/readyz`, { signal: AbortSignal.timeout(2_000) }).catch(() => null);
      if (answer?.status === 200) this.ready.add(port);
      else this.ready.delete(port);
    }
  }

  async start(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return `https://localhost:${(this.server.address() as AddressInfo).port}`;
  }

  /** From now on requests go to these servers and no other, as a host takes a server out before it stops it. Waits until each is ready. */
  async serves(...ports: number[]): Promise<void> {
    this.servers = ports;
    for (const until = Date.now() + 120_000; !ports.every((p) => this.ready.has(p)); ) {
      if (Date.now() > until) throw new Error(`Ready: ${ports.filter((p) => this.ready.has(p)).join(', ') || 'none'}; expected ${ports.join(', ')}.`);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  async stop(): Promise<void> {
    clearInterval(this.asking);
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }
}
