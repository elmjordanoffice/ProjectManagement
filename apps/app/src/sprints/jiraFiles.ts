/**
 * Sending a Jira export to be read for import (docs/delivery-and-agile.md section 16.3). The server reads
 * it, keeps it under its fingerprint and returns where it is; the preview and the import read it again
 * there, and nothing is written until the manager imports.
 */
import { Platform } from 'react-native';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { orgHeaders } from '../lib/trpc';

export type JiraStoredFile = AppRouterInputs['jira']['preview']['file'];
/** What the manager chose in the preview, each part always given. */
export type JiraChoices = Required<AppRouterInputs['jira']['importIssues']['choices']>;
export type JiraPreview = AppRouterOutputs['jira']['preview'];

/** Jira's "Export Excel CSV" and "Export XML": the types a phone's file chooser offers for them. */
export const JIRA_FILE_TYPES = ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/xml', 'application/xml', 'application/rss+xml', 'text/plain'];

/** The largest file the server reads, in megabytes, and the most issues it imports from one, as packages/documents/src/jira sets them. */
export const MAX_JIRA_MB = 10;
export const MAX_JIRA_ISSUES = 2000;

export type JiraReadError = 'tooLarge' | 'tooMany' | 'notJira' | 'unreadable' | 'noIssues' | 'failed';
export type JiraReadResult = { ok: true; file: JiraStoredFile } | { ok: false; error: JiraReadError };

const KNOWN: JiraReadError[] = ['tooMany', 'notJira', 'unreadable', 'noIssues'];

/** Sends the chosen file to the project's Jira route. The server checks the role, the size and the format again. */
export async function sendJiraFile(projectId: string, picked: PickedFile): Promise<JiraReadResult> {
  if (picked.size !== null && picked.size > MAX_JIRA_MB * 1024 * 1024) return { ok: false, error: 'tooLarge' };
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  try {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/backlog/jira`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as { error?: string; file?: JiraStoredFile };
    if (response.ok && body.file) return { ok: true, file: body.file };
    if (body.error === 'too_large') return { ok: false, error: 'tooLarge' };
    return { ok: false, error: KNOWN.find((k) => k === body.error) ?? 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
}
