import { afterEach, describe, expect, it, vi } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import { messages } from '@almodeer/i18n';
import { uploadArchiveFile } from '../archive/data';
import { uploadOrganisationFile } from '../reports/delivery/data';
import { uploadDocument, type PickedFile } from './files';
import { saveErrorText } from './readErrorText';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
vi.mock('expo-document-picker', () => ({}));
vi.mock('../state/session', () => ({}));

const file: PickedFile = { name: 'plan.docx', size: 6, mimeType: null, uri: 'blob:plan', file: new File(['A file'], 'plan.docx') };
const m = messages('en');
const { saveUnanswered, saveOffline, saveStayed } = m.common;
const WAYS = {
  document: () => uploadDocument('p', file, 'annex', 'A plan'),
  'archive file': () => uploadArchiveFile('p', file, { kind: 'drawing', tags: [], roles: [], parties: [] }),
  'template or logo': () => uploadOrganisationFile('templates', file),
};

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

describe.each(Object.entries(WAYS))('a %s that is sent up', (_, send) => {
  const said = async (fetch: () => Promise<Response>) => {
    vi.stubGlobal('fetch', fetch);
    const sent = await send();
    if (sent.ok) throw new Error('it was taken');
    return 'unanswered' in sent && sent.unanswered ? saveErrorText({ m }, sent.unanswered) : null;
  };

  it('may have been kept where the line broke before the answer, or within it', async () => {
    expect(await said(() => Promise.reject(new TypeError('Failed to fetch')))).toBe(saveUnanswered);
    expect(await said(async () => new Response('{"id":"d'))).toBe(saveUnanswered);
    expect(
      await said(async () => {
        onlineManager.setOnline(false);
        throw new TypeError('Failed to fetch');
      }),
    ).toBe(saveUnanswered);
  });

  it('never left without a connection, and a refusal is no lost answer', async () => {
    expect(await said(async () => new Response('{"error":"too_large"}', { status: 413 }))).toBeNull();
    expect(await said(async () => new Response('<html>', { status: 502 }))).toBeNull();
    onlineManager.setOnline(false);
    const error = new TypeError('Failed to fetch');
    expect(await said(() => Promise.reject(error))).toBe(saveOffline);
    // Nothing left, so the connection coming back doesn't make it doubtful.
    onlineManager.setOnline(true);
    expect(saveErrorText({ m }, error)).toBe(saveStayed);
  });
});
