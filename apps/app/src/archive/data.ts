/**
 * The archive's data (docs/knowledge-and-archive.md sections 4 to 12): the index, a file, the archive
 * check and the exports, read through the server's routes; and adding a file, which goes through the
 * archive's own upload route because files do not travel through tRPC. Every link the server returns
 * is signed for five minutes, so the queries that carry links refresh before they expire.
 */
import { Platform } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { apiUrl } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { sendForm } from '../lib/send';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

export type ArchiveItems = AppRouterOutputs['archive']['items'];
export type ArchiveItem = ArchiveItems['items'][number];
export type ArchiveFile = AppRouterOutputs['archive']['file'];
export type ArchiveCheck = AppRouterOutputs['archive']['check'];

/** Links are signed for five minutes; anything holding one is fetched again well before. */
const LINKS_MS = 4 * 60 * 1000;

export function useArchiveItems(wanted = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.archive.items.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && wanted }));
}

export function useThumbnails() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.archive.thumbnails.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project, refetchInterval: LINKS_MS, staleTime: LINKS_MS }));
}

export function useArchiveFile(id: string) {
  const trpc = useTRPC();
  return useQuery(
    trpc.archive.file.queryOptions(
      { id },
      {
        // While its pages are being drawn or its text read, the file is fetched again until they are there.
        refetchInterval: (q) => (q.state.data && q.state.data.status === 'uploaded' ? 2000 : LINKS_MS),
        staleTime: LINKS_MS,
      },
    ),
  );
}

/** Only the managers may ask it: the server refuses everybody else, so each page says whether its reader is one. */
export function useArchiveCheck(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.archive.check.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

export function useExports(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.archive.exports.queryOptions(
      { projectId: project?.id ?? '' },
      { enabled: !!project && enabled, refetchInterval: (q) => (q.state.data?.exports.some((e) => e.state === 'queued') ? 2000 : LINKS_MS) },
    ),
  );
}

/** Everything the archive shows changes together after a write: the index, a file, the check and the project's own row. */
export function useArchiveRefresh() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries(trpc.archive.pathFilter()),
      qc.invalidateQueries(trpc.projects.pathFilter()),
      qc.invalidateQueries(trpc.outgoing.pathFilter()),
      qc.invalidateQueries(trpc.changes.pathFilter()),
    ]);
}

/** A signed path as a full address for the picture or download it names. */
export const fileUrl = (path: string) => `${apiUrl()}${path}`;

export interface AddFields {
  kind?: string;
  title?: string;
  datedOn?: string | null;
  lifecycle?: string;
  description?: string;
  tags: string[];
  roles: string[];
  parties: string[];
  supersedes?: string;
  signedCopyOf?: string;
}

export type AddResult =
  | { ok: true; id: string }
  /** `unanswered`: the line broke before an answer came, so it may have been kept. */
  | { ok: false; error: 'description_needed' | 'duplicate' | 'unsupported' | 'too_large' | 'unreadable' | 'password' | 'project_archived' | 'already_replaced' | 'failed'; unanswered?: unknown; refused?: unknown };

/** Adds a file, a version or a signed copy to the archive. The server checks the role, the file and the fields again. */
export async function uploadArchiveFile(projectId: string, picked: PickedFile, f: AddFields): Promise<AddResult> {
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  const put = (k: string, v: string | null | undefined) => {
    if (v) form.append(k, v);
  };
  put('kind', f.kind);
  put('title', f.title?.trim());
  put('datedOn', f.datedOn);
  put('lifecycle', f.lifecycle);
  put('description', f.description?.trim());
  put('supersedes', f.supersedes);
  put('signedCopyOf', f.signedCopyOf);
  form.append('tags', JSON.stringify(f.tags));
  form.append('roles', JSON.stringify(f.roles));
  form.append('parties', JSON.stringify(f.parties));
  try {
    const { ok, body, refused } = await sendForm<{ id: string }>(`/api/projects/${projectId}/archive`, form);
    if (ok && body.id) return { ok: true, id: body.id };
    const known = ['description_needed', 'duplicate', 'unsupported', 'too_large', 'unreadable', 'password', 'project_archived', 'already_replaced'] as const;
    return { ok: false, error: known.find((k) => k === body.error) ?? 'failed', refused };
  } catch (unanswered) {
    return { ok: false, error: 'failed', unanswered };
  }
}

/** The file types the add sheet offers (section 5.1). */
export const ARCHIVE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/heic',
];
