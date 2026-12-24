/**
 * What was written and hasn't been taken by the server yet (docs/conversation.md section 5.1). It stands under the newest
 * message as "Sending…", or as "Not sent" with what was typed whole, until it is sent again or taken away, whichever page
 * the person has gone to since. It is kept on this device's memory alone.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { CONVERSATION_LIMITS, type MessageFileKind } from '@almodeer/domain';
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

let waiting: ReadonlyMap<string, readonly Unsent[]> = new Map();
const NONE: readonly Unsent[] = [];
const watching = new Set<() => void>();
const watch = (changed: () => void) => {
  watching.add(changed);
  return () => watching.delete(changed);
};
const set = (projectId: string, next: (was: readonly Unsent[]) => readonly Unsent[]) => {
  waiting = new Map(waiting).set(projectId, next(waiting.get(projectId) ?? NONE));
  for (const changed of watching) changed();
};

export const outbox = {
  /** Puts one in, or back on its way. */
  put: (projectId: string, one: Unsent) => set(projectId, (was) => (was.some((o) => o.id === one.id) ? was.map((o) => (o.id === one.id ? one : o)) : [...was, one])),
  take: (projectId: string, id: string) => set(projectId, (was) => was.filter((o) => o.id !== id)),
};

export function useOutbox(projectId: string): readonly Unsent[] {
  const read = () => waiting.get(projectId) ?? NONE;
  return useSyncExternalStore(watch, read, read);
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
