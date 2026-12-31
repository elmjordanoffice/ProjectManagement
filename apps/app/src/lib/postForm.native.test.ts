import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./safe.native', () => ({ signedInAs: async () => ({ cookie: 'almodeer.session_token=one' }) }));
vi.mock('./config.native', () => ({ apiUrl: () => 'https://almodeer.example.com' }));
const { postForm } = await import('./postForm.native');

/** React Native's own form, as far as a request reads it. */
class Form {
  constructor(private readonly said: [string, string | { uri: string; name: string; type: string }][]) {}
  getParts() {
    return this.said.map(([name, value]) => {
      const headers: Record<string, string> = { 'content-disposition': `form-data; name="${name}"` };
      if (typeof value === 'string') return { string: value, headers, fieldName: name };
      headers['content-disposition'] += `; filename="${encodeURIComponent(value.name)}"`;
      headers['content-type'] = value.type;
      return { ...value, headers, fieldName: name };
    });
  }
}

class Asks {
  static last: Asks;
  withCredentials = true;
  headers: Record<string, string> = {};
  opened: string[] = [];
  body!: Form;
  status = 0;
  responseText = '';
  onload = () => undefined;
  onerror = () => undefined;
  onabort = () => undefined;
  constructor() {
    Asks.last = this;
  }
  open = (...of: string[]) => void (this.opened = of);
  setRequestHeader = (name: string, value: string) => void (this.headers[name] = value);
  send = (body: Form) => void (this.body = body);
  abort = () => this.onabort();
  answer(status: number, text: string) {
    Object.assign(this, { status, responseText: text });
    this.onload();
  }
}
vi.stubGlobal('XMLHttpRequest', Asks);

const NAME = 'محضر اجتماع "التسليم" 100%.pdf';
let form: FormData;
beforeEach(() => {
  form = new Form([
    ['file', { uri: 'file:///cache/1.pdf', name: NAME, type: 'application/pdf' }],
    ['kind', 'annex'],
  ]) as unknown as FormData;
});
const sent = async (signal?: AbortSignal) => {
  const answer = postForm('/api/projects/one/documents', form, { headers: { 'x-almodeer-org': 'elm' }, signal });
  // Asserted at each end below; until then a refusal belongs to nobody.
  answer.catch(() => undefined);
  await new Promise((then) => setTimeout(then));
  return { answer, asks: Asks.last };
};

describe('a file that is sent from the phone', () => {
  it('goes as whoever is signed in, and is asked about in the name it has on the phone', async () => {
    const { answer, asks } = await sent();
    expect(asks).toMatchObject({ opened: ['POST', 'https://almodeer.example.com/api/projects/one/documents'], withCredentials: false, headers: { 'x-almodeer-org': 'elm', cookie: 'almodeer.session_token=one' } });
    // The body as the phone's system writes it, read the way the server reads it.
    const parts = asks.body.getParts().map((part) => {
      const heads = Object.entries(part.headers).map(([name, value]) => `${name}: ${value}`);
      return `--line\r\n${heads.join('\r\n')}\r\n\r\n${'string' in part ? part.string : 'the file'}\r\n`;
    });
    const read = await new Response(`${parts.join('')}--line--\r\n`, { headers: { 'content-type': 'multipart/form-data; boundary=line' } }).formData();
    const [file, kind] = [...(read as unknown as Iterable<[string, File | string]>)].map(([, value]) => value);
    // Its quotes are written as a browser writes them, which the server's reader leaves as they are.
    expect((file as File).name).toBe(NAME.replaceAll('"', '%22'));
    expect(kind).toBe('annex');
    asks.answer(201, '{"id":"d1"}');
    expect(await answer).toEqual({ ok: true, body: { id: 'd1' } });
  });

  it('says what the server refused it with, and an answer that broke off is none', async () => {
    const refused = await sent();
    refused.asks.answer(413, '{"error":"too_large"}');
    expect(await refused.answer).toEqual({ ok: false, body: { error: 'too_large' } });
    const broken = await sent();
    broken.asks.answer(201, '{"id":"d');
    expect(await broken.answer).toEqual({ ok: true, body: null });
  });

  it('says that nobody was reached as a browser does, and is let go of when the person turns back', async () => {
    const away = await sent();
    away.asks.onerror();
    await expect(away.answer).rejects.toThrow('Failed to fetch');
    const turned = new AbortController();
    const { answer } = await sent(turned.signal);
    turned.abort();
    await expect(answer).rejects.toMatchObject({ name: 'AbortError' });
    const { answer: never } = await sent(turned.signal);
    await expect(never).rejects.toMatchObject({ name: 'AbortError' });
  });
});
