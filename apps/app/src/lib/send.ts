import { onlineManager } from '@tanstack/react-query';
import { API_URL } from './config';
import { goes, lostAnswer, wasKept } from './heard';
import { orgHeaders } from './trpc';

/**
 * Sends a form, a file with what is said of it, and reads the answer. Until that is here it counts as a change on its way, so the
 * app doesn't load itself again over it (`renew.ts`). `org`: the organisation it belongs to, where it goes on after another is
 * opened. Throws where the server isn't reached, or its answer isn't.
 */
export async function sendForm<Answer>(path: string, form: FormData, { org, signal }: { org?: string; signal?: AbortSignal } = {}): Promise<{ ok: boolean; body: Partial<Answer> & { error?: string } }> {
  const landed = goes();
  const online = onlineManager.isOnline();
  try {
    const response = await fetch(`${API_URL}${path}`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders(org), signal });
    const body = (await response.json().catch(() => null)) as (Partial<Answer> & { error?: string }) | null;
    if (response.ok) wasKept();
    // It was taken, but the line broke within the answer.
    if (response.ok && !body) throw new TypeError('Failed to fetch');
    return { ok: response.ok, body: body ?? {} };
  } catch (error) {
    if (online) lostAnswer(error);
    throw error;
  } finally {
    landed();
  }
}
