/**
 * A file a manager chose for an import, kept encrypted under its fingerprint when it was read (the
 * finance import, the Jira import): the app sends back its key, fingerprint and name, and the preview
 * and the import both read the same bytes again here, so nothing the app sends is taken for the file.
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { FileStore } from './files';

export const storedFileInput = z.object({
  key: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f]{64}$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  name: z.string().trim().min(1).max(255),
});
export type StoredFile = z.infer<typeof storedFileInput>;

/** The bytes of a file this organisation stored, checked against its fingerprint. A key of another organisation is refused before anything is read. */
export async function storedBytes(files: FileStore, orgId: string, file: StoredFile): Promise<Uint8Array> {
  if (!file.key.startsWith(`${orgId}/`) || !file.key.endsWith(`/${file.sha256}`)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  try {
    return await files.get(file.key);
  } catch {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  }
}
