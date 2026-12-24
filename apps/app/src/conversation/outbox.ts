/**
 * What was written and hasn't been taken by the server yet (docs/conversation.md section 5.1). It stands under the newest
 * message as "Sending…", or as "Not sent" with what was typed whole, until it is sent again or taken away, whichever page
 * the person has gone to since. It is kept as drafts are, for whoever wrote it and in its own project (`drafts/names.ts`).
 */
import { useMemo, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { CONVERSATION_LIMITS, type MessageFileKind } from '@almodeer/domain';
import type { DraftName } from '../drafts/names';
import { draftAt, watchDrafts, writeDraft } from '../drafts/store';
import { useDraftName } from '../drafts/useDraft';
import { API_URL } from '../lib/config';
import type { PickedFile } from '../lib/files';
import { orgHeaders } from '../lib/trpc';
import type { Named } from './naming';

/** A file that has been sent up and waits for the message it goes with. */
export interface Attached {
  id: string;
  channelId: string;
  name: string;
  size: number;
  kind: MessageFileKind;
}

/** What is being written: the words as the writer reads them, and the records those name. */
export interface Written {
  text: string;
  named: Named[];
  files: Attached[];
}

export interface Unsent extends Written {
  /** The message's own id, made here, so that sending it twice keeps it once. */
  id: string;
  replyTo: string | null;
  /** What it failed with; null while it is on its way. */
  failed: { why: string | null } | null;
}

const NONE: readonly Unsent[] = [];
/** What is there under a name; what an older version of the app wrote otherwise is as good as nothing. */
const at = (place: DraftName): readonly Unsent[] => {
  const kept = draftAt(place);
  return Array.isArray(kept) ? (kept as readonly Unsent[]) : NONE;
};
/** Sent since the app was loaded. One that was on its way before that is no more: where it did arrive, it stands among the messages. */
const since = new Set<string>();
const asItIs = (one: Unsent): Unsent => (one.failed || since.has(one.id) ? one : { ...one, failed: { why: null } });
const set = (place: DraftName, next: (was: readonly Unsent[]) => readonly Unsent[]) => {
  const all = next(at(place));
  writeDraft(place, all.length ? all : undefined, all.length > 0);
};

export const outbox = {
  /** What stands in it, as it was put there; `useOutbox` gives it to a page. */
  all: (place: DraftName): readonly Unsent[] => at(place).map(asItIs),
  /** Puts one in, or back on its way. */
  put: (place: DraftName, one: Unsent) => {
    since.add(one.id);
    set(place, (was) => (was.some((o) => o.id === one.id) ? was.map((o) => (o.id === one.id ? one : o)) : [...was, one]));
  },
  take: (place: DraftName, id: string) => set(place, (was) => was.filter((o) => o.id !== id)),
};

/** Where the reader's own are, in the project that is open. */
export const useOutboxPlace = (): DraftName => useDraftName('outbox', 'messages');

export function useOutbox(place: DraftName): readonly Unsent[] {
  const all = useSyncExternalStore(watchDrafts, () => at(place));
  return useMemo(() => all.map(asItIs), [all]);
}

export type Uploaded = { ok: true; file: Attached } | { ok: false; why: 'tooLarge' | 'empty' | 'failed' };

/** Sends a file up, to go with the message being written. Until it does, only its sender can read it. */
export async function upload(projectId: string, channelId: string | null, picked: PickedFile): Promise<Uploaded> {
  if (picked.size !== null && picked.size > CONVERSATION_LIMITS.fileBytes) return { ok: false, why: 'tooLarge' };
  if (picked.size === 0) return { ok: false, why: 'empty' };
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) form.append('file', picked.file, picked.name);
  // React Native's FormData reads a file part from a URI.
  else form.append('file', { uri: picked.uri, name: picked.name, type: picked.mimeType ?? 'application/octet-stream' } as unknown as Blob);
  if (channelId) form.append('channel', channelId);
  try {
    const response = await fetch(`${API_URL}/api/projects/${projectId}/conversation/files`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders() });
    const body = (await response.json().catch(() => ({}))) as Partial<Attached> & { error?: string };
    if (response.ok && body.id && body.channelId && body.name && body.kind) return { ok: true, file: { id: body.id, channelId: body.channelId, name: body.name, size: body.size ?? 0, kind: body.kind } };
    return { ok: false, why: body.error === 'too_large' ? 'tooLarge' : body.error === 'no_file' ? 'empty' : 'failed' };
  } catch {
    return { ok: false, why: 'failed' };
  }
}
