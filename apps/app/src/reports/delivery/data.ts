/**
 * The delivery sheets' server calls that are not tRPC (uploading a template or the logo, which
 * travel as files), refreshing what they change, and their refusals in words.
 */
import { Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { API_URL } from '../../lib/config';
import type { PickedFile } from '../../lib/files';
import { saveErrorText } from '../../lib/readErrorText';
import { errorCode, orgHeaders, useTRPC } from '../../lib/trpc';
import type { useTheme } from '../../theme/ThemeProvider';

type Theme = ReturnType<typeof useTheme>;

/** Why a delivery step was refused, in words: the report's own refusals, then the general ones. */
export function deliveryErrorText(t: Theme, error: unknown): string {
  const code = errorCode(error);
  const own = t.m.reportDelivery.errors;
  if (code && code in own) return own[code as keyof typeof own];
  return saveErrorText(t, error);
}

/** The links made to a report. Each reading asks again: their openings move whenever a reader opens one. */
export function useReportLinks(id: string, enabled: boolean) {
  return useQuery(useTRPC().reportDelivery.links.queryOptions({ id }, { enabled, refetchOnMount: 'always' }));
}

/** After a link is made or revoked, a report marked sent, or a template or logo changed, the screens showing them ask again. */
export function useRefreshDelivery(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return () =>
    Promise.all([
      qc.invalidateQueries(trpc.reportDelivery.pathFilter()),
      qc.invalidateQueries(trpc.organisation.pathFilter()),
      qc.invalidateQueries(trpc.outgoing.pathFilter()),
    ]);
}

/** Word and PowerPoint files, and PowerPoint templates; a PDF is offered too, so choosing one says why it is refused. */
export const TEMPLATE_FILE_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.presentationml.template',
  'application/pdf',
];
export const LOGO_FILE_TYPES = ['image/png', 'image/jpeg'];

export type UploadOutcome =
  | { ok: true; name: string | null }
  /** Refused by its content, with the reasons in both languages. */
  | { ok: false; reasons: { en: string[]; ar: string[] } }
  | { ok: false; reasons: null; error: 'too_large' | 'not_allowed' | 'failed' };

/** Sends a template or the logo to Organisation settings. The server checks the role and the file again. */
export async function uploadOrganisationFile(kind: 'templates' | 'logo', picked: PickedFile, fields: Record<string, string> = {}): Promise<UploadOutcome> {
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  try {
    const response = await fetch(`${API_URL}/api/organisation/${kind}`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as { name?: string; error?: string; reasons?: { en: string[]; ar: string[] } };
    if (response.ok) return { ok: true, name: body.name ?? null };
    if (body.error === 'refused' && body.reasons) return { ok: false, reasons: body.reasons };
    if (body.error === 'too_large' || body.error === 'not_allowed') return { ok: false, reasons: null, error: body.error };
    return { ok: false, reasons: null, error: 'failed' };
  } catch {
    return { ok: false, reasons: null, error: 'failed' };
  }
}
