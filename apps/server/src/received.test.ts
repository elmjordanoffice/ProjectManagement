/** Files on their way in: the form they come in, who is kept from sending one, and how large it may be. */
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it } from 'vitest';
import { filesGivenBack, formOf, receive } from './received';

const MB = 1024 * 1024;
const sent = async (form: FormData) => {
  const request = new Request('http://here/', { method: 'POST', body: form });
  return { body: Buffer.from(await request.arrayBuffer()), type: request.headers.get('content-type')! };
};
const file = (bytes: Uint8Array | string, name: string, type = '') => new File([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)], name, { type });

describe('a form with a file', () => {
  it('is read as it was sent: its words in any script, its file byte for byte, and the name it has', async () => {
    const bytes = Uint8Array.from({ length: 5000 }, (_, i) => i % 256);
    const form = new FormData();
    form.append('title', 'عقد التوريد "الأول"\r\nوملحقه');
    form.append('empty', '');
    form.append('file', file(bytes, 'ملحق "أ" 100%.pdf', 'application/pdf'));
    form.append('after', '--not-the-end\r\n--');
    const { body, type } = await sent(form);
    const read = formOf(body, type);
    expect(read.said).toEqual({ title: 'عقد التوريد "الأول"\r\nوملحقه', empty: '', after: '--not-the-end\r\n--' });
    expect(read.file).toMatchObject({ name: 'ملحق "أ" 100%.pdf', type: 'application/pdf', size: 5000 });
    expect(Buffer.from(read.file!.bytes).equals(bytes)).toBe(true);
    // It stands where it came, and nowhere else.
    expect(read.file!.bytes.buffer).toBe(body.buffer);
  });

  it('is read the same with its boundary in quotes', async () => {
    const form = new FormData();
    form.append('file', file('words', 'a.txt', 'text/plain'));
    const { body, type } = await sent(form);
    expect(formOf(body, type.replace(/boundary=(.+)$/, 'boundary="$1"')).file?.size).toBe(5);
  });

  it('holds no file where a name is all there is, where it breaks off, or where it is no such form', async () => {
    const words = new FormData();
    words.append('file', 'only words');
    const said = await sent(words);
    expect(formOf(said.body, said.type)).toEqual({ said: { file: 'only words' }, file: null });
    const whole = new FormData();
    whole.append('kind', 'contract');
    whole.append('file', file('a'.repeat(100), 'a.txt'));
    const { body, type } = await sent(whole);
    expect(formOf(body.subarray(0, body.length - 80), type)).toEqual({ said: { kind: 'contract' }, file: null });
    for (const other of ['application/json', 'multipart/form-data', 'multipart/form-data; boundary=another', '']) expect(formOf(body, other).file).toBeNull();
    expect(Object.getPrototypeOf(formOf(body, type).said)).toBe(Object.prototype);
  });

  it('takes no name for anything but a name', async () => {
    const form = new FormData();
    form.append('__proto__', 'x');
    form.append('file', file('words', 'a.txt'));
    const { body, type } = await sent(form);
    const { said } = formOf(body, type);
    expect(Object.keys(said)).toEqual(['__proto__']);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe('a file that is sent', () => {
  const app = new Hono();
  app.use('*', filesGivenBack);
  app.onError((error, c) => (error instanceof HTTPException ? error.getResponse() : c.json({ error: 'internal' }, 500)));
  let taken: Uint8Array | null = null;
  app.post('/for/:who', async (c) => {
    if (c.req.param('who') === 'nobody') return c.json({ error: 'signInRequired' }, 401);
    const { file: received, said } = await receive(c, c.req.param('who'), 2 * MB);
    taken = received?.bytes ?? null;
    return c.json({ size: received?.size ?? null, said });
  });
  /** What is sent as it comes, without a word of how much it is, and how much of it was asked for. */
  const unsaid = (body: Uint8Array) => {
    let asked = 0;
    const stream = new ReadableStream<Uint8Array>(
      {
        pull: (to) => {
          if (asked >= body.length) return to.close();
          to.enqueue(body.subarray(asked, asked + 64 * 1024));
          asked += 64 * 1024;
        },
      },
      { highWaterMark: 0 },
    );
    return { stream, asked: () => asked };
  };
  const post = (who: string, body: BodyInit, headers: Record<string, string>) => app.request(`/for/${who}`, { method: 'POST', body, headers, duplex: 'half' } as RequestInit);
  const form = async (bytes: number) => {
    const made = new FormData();
    made.append('kind', 'contract');
    made.append('file', file(new Uint8Array(bytes).fill(7), 'a.pdf', 'application/pdf'));
    return sent(made);
  };

  it('comes in whole whether its length is said or not, and its memory is given back once it is answered', async () => {
    const { body, type } = await form(MB + 5);
    for (const answer of [await post('a', body, { 'content-type': type, 'content-length': String(body.length) }), await post('a', unsaid(body).stream, { 'content-type': type, 'transfer-encoding': 'chunked' })]) {
      expect(await answer.json()).toEqual({ size: MB + 5, said: { kind: 'contract' } });
      expect(taken!.byteLength).toBe(0);
    }
  });

  it('is refused at its word when it is too large, and as soon as it has become so when nothing was said', async () => {
    const { body, type } = await form(4 * MB);
    const told = unsaid(body);
    expect((await post('a', told.stream, { 'content-type': type, 'content-length': String(body.length) })).status).toBe(413);
    expect(told.asked()).toBe(0);
    const untold = unsaid(body);
    const answer = await post('a', untold.stream, { 'content-type': type, 'transfer-encoding': 'chunked' });
    expect([answer.status, await answer.json()]).toEqual([413, { error: 'too_large' }]);
    expect(untold.asked()).toBeLessThanOrEqual(3 * MB + 128 * 1024);
  });

  it('is never read from somebody who may not send it', async () => {
    const { body, type } = await form(MB);
    const { stream, asked } = unsaid(body);
    expect((await post('nobody', stream, { 'content-type': type, 'transfer-encoding': 'chunked' })).status).toBe(401);
    expect(asked()).toBe(0);
  });
});
