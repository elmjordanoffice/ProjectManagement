import { Linking, Platform } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { API_URL } from './config';
import { orgHeaders } from './trpc';

/** A file the person chose, ready to upload. */
export interface PickedFile {
  name: string;
  size: number | null;
  /** On the web, the browser's File; on iOS and Android, a local URI the upload reads from. */
  file?: File;
  uri: string;
  mimeType: string | null;
}

const ACCEPT = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

/**
 * A plan to import: Microsoft Project's XML or an Excel workbook. Project's own .mpp files are
 * offered too, so choosing one explains how to save it as XML rather than greying it out.
 */
export const PLAN_FILE_TYPES = [
  'text/xml',
  'application/xml',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-project',
];

/** Opens the system's file chooser for one file, a PDF or Word file unless other types are given. Null when the person cancels. */
export async function pickDocument(types: string[] = ACCEPT): Promise<PickedFile | null> {
  const result = await getDocumentAsync({ type: types, multiple: false, copyToCacheDirectory: true });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return { name: asset.name, size: asset.size ?? null, file: asset.file, uri: asset.uri, mimeType: asset.mimeType ?? null };
}

export type UploadResult =
  | { ok: true; id: string }
  | { ok: false; error: 'no_file' | 'too_large' | 'unsupported' | 'duplicate' | 'not_allowed' | 'failed'; documentId?: string };

/** Sends a file to the project. The server checks the role, the size and the format again. */
export async function uploadDocument(projectId: string, picked: PickedFile, kind: string, title: string): Promise<UploadResult> {
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  form.append('kind', kind);
  if (title.trim()) form.append('title', title.trim());
  try {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/documents`, {
      method: 'POST',
      body: form,
      credentials: 'include',
      headers: orgHeaders(),
    });
    const body = (await response.json().catch(() => ({}))) as { id?: string; error?: string; documentId?: string };
    if (response.ok && body.id) return { ok: true, id: body.id };
    const known = ['no_file', 'too_large', 'unsupported', 'duplicate', 'not_allowed'] as const;
    const error = known.find((k) => k === body.error) ?? 'failed';
    return { ok: false, error, documentId: body.documentId };
  } catch {
    return { ok: false, error: 'failed' };
  }
}

/** Opens a signed, short-lived download link. The browser saves the file; phones hand it to the system. */
export async function openFileLink(path: string): Promise<void> {
  const url = `${API_URL}${path}`;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  await Linking.openURL(url);
}
