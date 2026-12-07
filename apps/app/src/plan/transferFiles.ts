/**
 * Sending a plan file to be read for import (UX-41). The server reads it and returns the plan it
 * holds; nothing is written until the manager imports it from the preview.
 */
import { Platform } from 'react-native';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { orgHeaders } from '../lib/trpc';

export type ImportPlan = AppRouterInputs['transfer']['applyImport']['plan'];
export type ImportPreview = AppRouterOutputs['transfer']['previewImport'];
export type ImportWarning = keyof ImportPlan['warnings'];

/** The largest file the server reads, in megabytes, and the most tasks it imports from one, as apps/server/src/transfer/planImport.ts sets them. */
export const MAX_IMPORT_MB = 10;
export const MAX_IMPORT_TASKS = 2000;

export type ReadError = 'unsupported' | 'unreadable' | 'noTasks' | 'noTaskColumn' | 'tooMany' | 'tooLarge' | 'failed';

export type ReadResult = { ok: true; fileName: string; plan: ImportPlan } | { ok: false; error: ReadError };

const KNOWN: ReadError[] = ['unsupported', 'unreadable', 'noTasks', 'noTaskColumn', 'tooMany'];

/** Sends the chosen file to the project's import route. The server checks the role, the size and the format again. */
export async function readPlanFile(projectId: string, picked: PickedFile): Promise<ReadResult> {
  if (picked.size !== null && picked.size > MAX_IMPORT_MB * 1024 * 1024) return { ok: false, error: 'tooLarge' };
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  try {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/plan/import`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as { error?: string; fileName?: string; plan?: ImportPlan };
    if (response.ok && body.plan) return { ok: true, fileName: body.fileName || picked.name, plan: body.plan };
    if (body.error === 'too_large') return { ok: false, error: 'tooLarge' };
    return { ok: false, error: KNOWN.find((k) => k === body.error) ?? 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
}
