import type { Context } from 'hono';
import type { Outgoing } from './files';

/** Answers with a file: one made just now as it is, and one that is kept piece by piece, as fast as whoever asked takes it. */
export async function give(c: Context, file: Uint8Array | Outgoing, headers: Record<string, string>): Promise<Response> {
  if (file instanceof Uint8Array) return c.body(Buffer.from(file.buffer, file.byteOffset, file.byteLength) as Buffer<ArrayBuffer>, 200, headers);
  const all = { ...headers, 'content-length': String(file.bytes) };
  if (c.req.method !== 'HEAD') return c.body(file.body, 200, all);
  await file.body.cancel();
  return c.body(null, 200, all);
}
