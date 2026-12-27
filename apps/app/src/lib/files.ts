import { Linking, Platform } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { API_URL } from './config';
import { fileNameFrom } from './disposition';
import { sendForm } from './send';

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
  // What is sent is the file itself. A browser would read all of it first, to give it as base64 too, unless it is told not to.
  const result = await getDocumentAsync({ type: types, multiple: false, copyToCacheDirectory: true, base64: false });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return { name: asset.name, size: asset.size ?? null, file: asset.file, uri: asset.uri, mimeType: asset.mimeType ?? null };
}

export type UploadResult =
  | { ok: true; id: string }
  /** `unanswered`: the line broke before an answer came, so it may have been kept. */
  | { ok: false; error: 'no_file' | 'too_large' | 'unsupported' | 'duplicate' | 'not_allowed' | 'failed'; documentId?: string; unanswered?: unknown };

/**
 * Sends a file to the project. The server checks the role, the size and the format again. `read`
 * asks Deputy to read the project's documents once every one of them is parsed, as the New project
 * sheet does. `org`: the project's organisation, where that may not be the one open any more. `again`: an
 * earlier press for this file had no answer that says it is there, so where it is after all, it is given back.
 */
export async function uploadDocument(projectId: string, picked: PickedFile, kind: string, title: string, opts: { read?: boolean; org?: string; again?: boolean } = {}): Promise<UploadResult> {
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  form.append('kind', kind);
  if (title.trim()) form.append('title', title.trim());
  if (opts.read) form.append('read', '1');
  if (opts.again) form.append('again', '1');
  try {
    const { ok, body } = await sendForm<{ id: string; documentId: string }>(`/api/projects/${projectId}/documents`, form, { org: opts.org });
    if (ok && body.id) return { ok: true, id: body.id };
    const known = ['no_file', 'too_large', 'unsupported', 'duplicate', 'not_allowed'] as const;
    const error = known.find((k) => k === body.error) ?? 'failed';
    return { ok: false, error, documentId: body.documentId };
  } catch (unanswered) {
    return { ok: false, error: 'failed', unanswered };
  }
}

/**
 * Downloads a file from a signed, short-lived link. On the web the file is fetched first and saved
 * from memory, so a refused or failed link is reported by throwing instead of replacing the app with
 * the server's error page; phones hand the link to the system.
 */
export async function openFileLink(path: string): Promise<void> {
  const url = `${API_URL}${path}`;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`download failed with status ${response.status}`);
    const href = URL.createObjectURL(await response.blob());
    const a = document.createElement('a');
    a.href = href;
    a.download = fileNameFrom(response.headers.get('content-disposition')) ?? '';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Kept a while after the click, since some browsers read the file only once saving has started.
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
    return;
  }
  await Linking.openURL(url);
}
