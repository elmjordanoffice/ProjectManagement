/**
 * Benefits after go-live in the app (docs/closure-and-portfolio.md section 5): the queries of the
 * `benefits` routes, keeping them fresh together, the values file sent to its import route, and each
 * refusal in the reader's words.
 */
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { API_URL } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { errorCode, orgHeaders, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';

export type BenefitsList = AppRouterOutputs['benefits']['list'];
export type BenefitItem = BenefitsList['benefits'][number];
export type BenefitPage = AppRouterOutputs['benefits']['get'];
export type BenefitHistory = BenefitPage['history'][number];
export type DueLine = AppRouterOutputs['benefits']['due']['lines'][number];
export type ImportPreview = AppRouterOutputs['benefits']['importPreview'];
export type ImportRow = ImportPreview['rows'][number];
export type StoredValuesFile = { key: string; sha256: string; name: string };

/** The project's benefits as the person reads them. */
export function useBenefits(enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.benefits.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

/** One benefit's page. */
export function useBenefit(id: string | null) {
  const trpc = useTRPC();
  return useQuery(trpc.benefits.get.queryOptions({ id: id ?? '' }, { enabled: !!id }));
}

/** The values due to the person on a project: those of the benefits they own. */
export function useBenefitsDue(projectId: string | null, enabled = true) {
  const trpc = useTRPC();
  return useQuery(trpc.benefits.due.queryOptions({ projectId: projectId ?? '' }, { enabled: !!projectId && enabled }));
}

/** Everything that reads benefits, asked again after a change: the list, the pages, the values due and the imports. */
export function useRefreshBenefits(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return useCallback(
    () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: trpc.benefits.list.queryKey() }),
        qc.invalidateQueries({ queryKey: trpc.benefits.get.queryKey() }),
        qc.invalidateQueries({ queryKey: trpc.benefits.due.queryKey() }),
        qc.invalidateQueries({ queryKey: trpc.benefits.imports.queryKey() }),
        qc.invalidateQueries({ queryKey: trpc.registers.entries.queryKey() }),
      ]),
    [qc, trpc],
  );
}

export const VALUES_FILE_TYPES = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv', 'text/comma-separated-values', '.csv', '.xlsx'];
const MAX_VALUES_MB = 5;
const SHEET_ERRORS = ['unreadable', 'noRows', 'noColumns', 'tooMany', 'tooLarge'] as const;
export type SheetError = (typeof SHEET_ERRORS)[number] | 'failed';

/** Sends the values file to the project's import route; the server keeps it and reads its columns. Nothing becomes a value until the import is applied. */
export async function readValuesFile(projectId: string, picked: PickedFile): Promise<{ ok: true; file: StoredValuesFile } | { ok: false; error: SheetError }> {
  if (picked.size !== null && picked.size > MAX_VALUES_MB * 1024 * 1024) return { ok: false, error: 'tooLarge' };
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  try {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/benefits/import`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as { error?: string; file?: StoredValuesFile };
    if (response.ok && body.file) return { ok: true, file: body.file };
    return { ok: false, error: SHEET_ERRORS.find((k) => k === body.error) ?? 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
}

type Theme = ReturnType<typeof useTheme>;

/** A refusal of recording a value, in the reader's words. */
export function valueErrorText(t: Theme, error: unknown): string {
  const r = t.m.benefits.record.refusals;
  const code = errorCode(error);
  if (code && code in r) return r[code as keyof typeof r];
  if (code === 'FORBIDDEN') return r.notOwner;
  return r.failed;
}

/** A refusal of a verdict, in the reader's words. */
export function verdictErrorText(t: Theme, error: unknown): string {
  const r = t.m.benefits.verdict.refusals;
  const code = errorCode(error);
  if (code && code in r) return r[code as keyof typeof r];
  return r.failed;
}
