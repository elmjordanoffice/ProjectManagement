import { describe, expect, it } from 'vitest';
import { FileGone, type FileStore } from './files';
import { S3Error } from './s3';
import { storedBytes } from './storedFile';

const ORG = '01a230a1-0000-7000-8000-000000000001';
const file = { key: `${ORG}/${'a'.repeat(64)}`, sha256: 'a'.repeat(64), name: 'values.xlsx' };
const failing = (error: Error) => ({ get: () => Promise.reject(error) }) as unknown as FileStore;

describe('a file chosen for an import, read again', () => {
  it('is said to be gone only when it is, and otherwise to be tried again', async () => {
    await expect(storedBytes(failing(new FileGone()), ORG, file)).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'notFound' });
    for (const error of [new S3Error(503, 'SlowDown'), new TypeError('fetch failed'), Object.assign(new Error('EIO'), { code: 'EIO' })]) {
      await expect(storedBytes(failing(error), ORG, file)).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', message: 'internal' });
    }
  });
});
