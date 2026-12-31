import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The files in the app's own folder, by their name. */
const files = new Map<string, Uint8Array>();
const did: string[] = [];
let shows = true;
let answer: () => Response;

class File {
  uri: string;
  constructor(
    _: unknown,
    private readonly name: string,
  ) {
    this.uri = `file:///cache/opened/${encodeURIComponent(name)}`;
  }
  write = async (bytes: Uint8Array) => void files.set(this.name, bytes);
  canPreview = async () => shows;
  preview = async (of: { title: string; mimeType?: string }) => void did.push(`shown ${of.title} ${of.mimeType ?? '-'}`);
}
class Directory {
  get exists() {
    return files.size > 0;
  }
  create = () => undefined;
  delete = () => files.clear();
}
vi.mock('expo-file-system', () => ({ File, Directory, Paths: { cache: 'file:///cache' } }));
vi.mock('expo-sharing', () => ({ shareAsync: async (uri: string, of: { dialogTitle: string; mimeType?: string }) => void did.push(`asked where ${decodeURIComponent(uri.split('/').at(-1)!)} goes ${of.mimeType ?? '-'}`) }));
vi.mock('./request.native', () => ({ request: async () => answer() }));
const { forgetOpened, openFileLink } = await import('./openFile.native');

const file = (name: string, type = 'application/pdf') => () => new Response('the file', { headers: { 'content-type': type, 'content-disposition': `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(name)}` } });

beforeEach(() => {
  files.clear();
  did.length = 0;
  shows = true;
});

describe('a file that is opened in the phone app', () => {
  it('is shown by the system under its own name, and the one before it goes', async () => {
    answer = file('QPP ميثاق المشروع v1.pdf');
    await openFileLink('/api/files/one?s=1');
    answer = file('Site photo #4.png', 'application/octet-stream');
    await openFileLink('/api/files/two?s=1');
    expect(did).toEqual(['shown QPP ميثاق المشروع v1.pdf application/pdf', 'shown Site photo #4.png -']);
    expect([...files.keys()]).toEqual(['Site photo #4.png']);
    forgetOpened();
    expect(files.size).toBe(0);
  });

  it('is asked about where the phone has nothing that shows it', async () => {
    shows = false;
    answer = file('Plan.mpp', 'application/octet-stream');
    await openFileLink('/api/files/one?s=1');
    expect(did).toEqual(['asked where Plan.mpp goes -']);
  });

  it('has a name that both systems take', async () => {
    answer = file(`../${'عقد '.repeat(80)}.docx`, 'text/plain; charset=utf-8');
    await openFileLink('/x');
    const [name] = [...files.keys()];
    expect(name).toMatch(/^_عقد .*\.docx$/);
    expect(new TextEncoder().encode(name).length).toBeLessThan(255);
    expect(did[0]).toMatch(/ text\/plain$/);
    answer = () => new Response('x');
    await openFileLink('/x');
    expect([...files.keys()]).toEqual(['file']);
  });

  it('is no file where the link was refused', async () => {
    answer = () => new Response('{"error":"link_expired"}', { status: 403 });
    await expect(openFileLink('/x')).rejects.toThrow('403');
    expect([files.size, did]).toEqual([0, []]);
  });
});
