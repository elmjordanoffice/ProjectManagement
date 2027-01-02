import { onlineManager } from '@tanstack/react-query';
import { goes, lostAnswer, neverLeft, wasKept } from './heard';
import { postForm } from './postForm';
import { orgHeaders } from './trpc';

/**
 * Sends a form, a file with what is said of it, and reads the answer. Until that is here it counts as a change on its way, so the
 * app doesn't load itself again over it (`renew.ts`). `org`: the organisation it belongs to, where it goes on after another is
 * opened. `onSent`: how much of it has left, from 0 to 1. Throws where the server isn't reached, or its answer isn't.
 */
export async function sendForm<Answer>(path: string, form: FormData, { org, signal, onSent }: { org?: string; signal?: AbortSignal; onSent?: (part: number) => void } = {}): Promise<{ ok: boolean; body: Partial<Answer> & { error?: string } }> {
  const landed = goes();
  const online = onlineManager.isOnline();
  try {
    const { ok, body } = await postForm(path, form, { headers: orgHeaders(org), signal, onSent });
    if (ok) wasKept();
    // It was taken, but the line broke within the answer.
    if (ok && !body) throw new TypeError('Failed to fetch');
    return { ok, body: (body ?? {}) as Partial<Answer> & { error?: string } };
  } catch (error) {
    (online ? lostAnswer : neverLeft)(error);
    throw error;
  } finally {
    landed();
  }
}
