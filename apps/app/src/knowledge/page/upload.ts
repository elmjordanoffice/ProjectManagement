import { Platform } from 'react-native';
import { API_URL } from '../../lib/config';
import type { PickedFile } from '../../lib/files';
import { orgHeaders } from '../../lib/trpc';

/** What the page is told of a template's file. Where it is kept is the server's to know. */
export type FileFacts = { fileName: string; contentType: string; sizeBytes: number };
/** One that was just sent, as the Library's store keeps it. */
export type Stored = FileFacts & { fileKey: string; sha256: string };

const MOST = 50 * 1024 * 1024;

/** Sends a template file to the Library's store, before the item that will hold it is saved. The server checks who sends it and its size again. */
export async function uploadTemplate(picked: PickedFile): Promise<Stored | 'tooLarge' | 'noFile'> {
  if (picked.size !== null && picked.size > MOST) return 'tooLarge';
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  try {
    const response = await fetch(`${API_URL}/api/knowledge/files`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    return response.ok ? ((await response.json()) as Stored) : 'noFile';
  } catch {
    return 'noFile';
  }
}
