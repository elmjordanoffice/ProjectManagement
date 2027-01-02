/**
 * Takes in a form with a file (docs/architecture.md section 9). Nothing of it is read before there is room for it, and
 * then it is at hand once, with the file's bytes where they stand in it. The usual way makes a copy at each step, and a
 * file of 50 MB is then held four times over. What it took is given back once the request is answered (`filesGivenBack`).
 */
import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { Line } from './line';
import { between, letGo, MB, ROOM_MB } from './memory';

/** The largest file and some more. Whoever sends one over a slow line then keeps nobody else from sending theirs. */
const coming = new Line({ room: between(80, ROOM_MB / 6, 1024) * MB, each: 30, all: 200 });
const WAIT_MS = 2 * 60_000;
/** A file up to this size is taken in without anybody noticing. */
const SMALL = MB;

export interface ReceivedFile {
  name: string;
  /** What its sender says it is, which is never taken for what it is. */
  type: string;
  size: number;
  bytes: Uint8Array;
}

export interface Received {
  /** What was said with the file, each by its name. */
  said: Record<string, string>;
  file: ReceivedFile | null;
}

const held = new WeakMap<Request, (() => void)[]>();

/** Gives back what the request held, once it has its answer. */
export const filesGivenBack: MiddlewareHandler = async (c, next) => {
  const leaving: (() => void)[] = [];
  held.set(c.req.raw, leaving);
  try {
    await next();
  } finally {
    for (const leave of leaving.reverse()) leave();
  }
};

const tooLargeFor = (c: Context, word: string) => new HTTPException(413, { res: c.json({ error: word }, 413) });

/**
 * The form somebody sends, once they are known and may send it: what comes from anybody else is never read.
 * `most` is how large its file may be, and `tooLarge` the word a larger one is refused with.
 */
export async function receive(c: Context, who: string, most: number, tooLarge = 'too_large'): Promise<Received> {
  // What is said with a file is small.
  const limit = most + MB;
  const given = c.req.header('transfer-encoding') ? NaN : Number(c.req.header('content-length') ?? NaN);
  if (given > limit) throw tooLargeFor(c, tooLarge);
  const size = Number.isNaN(given) ? limit : given;
  const leaving = held.get(c.req.raw)!;
  if (size > SMALL) leaving.push(await coming.enter(who, size, WAIT_MS));
  const body = await bodyOf(c.req.raw, given, limit);
  if (!body) throw tooLargeFor(c, tooLarge);
  leaving.push(() => letGo(body));
  return formOf(body, c.req.header('content-type') ?? '');
}

/** All of a request's body: in one place from the start where it says how long it is. Null when it is longer than it may be. */
async function bodyOf(request: Request, size: number, limit: number): Promise<Buffer | null> {
  if (!request.body) return Buffer.alloc(0);
  const whole = Number.isNaN(size) ? null : Buffer.allocUnsafeSlow(size);
  const pieces: Uint8Array[] = [];
  let at = 0;
  for await (const piece of request.body as unknown as AsyncIterable<Uint8Array>) {
    if (at + piece.byteLength > (whole?.length ?? limit)) return null;
    if (whole) whole.set(piece, at);
    else pieces.push(piece);
    at += piece.byteLength;
  }
  return whole ?? Buffer.concat(pieces);
}

const BOUNDARY = /^multipart\/form-data\s*;(?:[^"]*;)?\s*boundary=(?:"([^"]{1,200})"|([^\s;"]{1,200}))/i;
/** As browsers write a name that holds what would end it. */
const unescaped = (name: string) => name.replace(/%(22|0A|0D)/gi, (_all, code: string) => String.fromCharCode(parseInt(code, 16)));
/** No form the app sends has more parts than this, or says more of one. */
const MOST_PARTS = 40;
const MOST_HEAD = 16 * 1024;

/** The parts of a form as it was sent (RFC 7578). One that isn't such a form, or breaks off, holds what was whole of it. */
export function formOf(body: Buffer, type: string): Received {
  const said = new Map<string, string>();
  let file: ReceivedFile | null = null;
  const found = BOUNDARY.exec(type);
  const line = Buffer.from(`--${found?.[1] ?? found?.[2] ?? ''}`);
  const end = Buffer.concat([Buffer.from('\r\n'), line]);
  let at = found ? body.indexOf(line) : -1;
  for (let part = 0; at >= 0 && part < MOST_PARTS; part++) {
    const head = at + line.length;
    // The last line of a form has two dashes more.
    if (body.subarray(head, head + 2).toString('latin1') !== '\r\n') break;
    const words = body.indexOf('\r\n\r\n', head);
    if (words < 0 || words - head > MOST_HEAD) break;
    const from = words + 4;
    const to = body.indexOf(end, from);
    if (to < 0) break;
    const heading = body.subarray(head, words).toString('utf8');
    const says = (what: string) => heading.split('\r\n').find((h) => h.toLowerCase().startsWith(`${what}:`)) ?? '';
    const about = says('content-disposition');
    const name = / name="([^"]*)"/i.exec(about)?.[1];
    const fileName = / filename="([^"]*)"/i.exec(about)?.[1];
    const content = body.subarray(from, to);
    if (name === 'file' && fileName !== undefined) file = { name: unescaped(fileName), type: says('content-type').slice('content-type:'.length).trim(), size: content.length, bytes: new Uint8Array(content.buffer, content.byteOffset, content.length) };
    else if (name !== undefined && fileName === undefined) said.set(unescaped(name), content.toString('utf8'));
    at = to + 2;
  }
  return { said: Object.fromEntries(said), file };
}
