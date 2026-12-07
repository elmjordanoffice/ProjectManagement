/**
 * Files on task comments (UX-55). A file is sent to the task first and waits, seen only by the
 * person who sent it, until their comment goes with it. The server checks again that the person
 * sees the task, and the size.
 */
import { Platform } from 'react-native';
import { interpolate, intlTag, type Locale } from '@almodeer/i18n';
import { API_URL } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { orgHeaders } from '../lib/trpc';

/** As apps/server/src/uploads.ts sets them: the largest file, in megabytes, and how many files one comment carries. */
export const MAX_ATTACHMENT_MB = 20;
export const MAX_COMMENT_FILES = 10;

export type AttachResult = { ok: true; id: string; fileName: string; fileSize: number } | { ok: false; error: 'tooLarge' | 'failed' };

export async function uploadAttachment(taskId: string, picked: PickedFile): Promise<AttachResult> {
  if (picked.size !== null && picked.size > MAX_ATTACHMENT_MB * 1024 * 1024) return { ok: false, error: 'tooLarge' };
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  try {
    const response = await fetch(`${API_URL}/api/tasks/${taskId}/attachments`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as { id?: string; fileName?: string; fileSize?: number; error?: string };
    if (response.ok && body.id) return { ok: true, id: body.id, fileName: body.fileName ?? picked.name, fileSize: body.fileSize ?? picked.size ?? 0 };
    return { ok: false, error: body.error === 'too_large' ? 'tooLarge' : 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
}

/** A file's size as people say it: "340 KB", "2.4 MB". */
export function fileSize(locale: Locale, bytes: number, units: { kb: string; mb: string }): string {
  const number = (n: number, digits: number) => new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: digits }).format(n);
  if (bytes < 1024 * 1024) return interpolate(units.kb, { size: number(Math.max(1, Math.round(bytes / 1024)), 0) });
  return interpolate(units.mb, { size: number(bytes / (1024 * 1024), 1) });
}
