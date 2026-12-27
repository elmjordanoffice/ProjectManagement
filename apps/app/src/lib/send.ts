import { API_URL } from './config';
import { goes, wasKept } from './heard';
import { orgHeaders } from './trpc';

/**
 * Sends a form, a file with what is said of it, and reads the answer. Until that is here it counts as a change on its way, so the
 * app doesn't load itself again over it (`renew.ts`). `org`: the organisation it belongs to, where it goes on after another is
 * opened. Throws where the server isn't reached.
 */
export async function sendForm<Answer>(path: string, form: FormData, { org, signal }: { org?: string; signal?: AbortSignal } = {}): Promise<{ ok: boolean; body: Partial<Answer> & { error?: string } }> {
  const landed = goes();
  try {
    const response = await fetch(`${API_URL}${path}`, { method: 'POST', body: form, credentials: 'include', headers: orgHeaders(org), signal });
    const body = (await response.json().catch(() => null)) as (Partial<Answer> & { error?: string }) | null;
    if (response.ok) wasKept();
    return { ok: response.ok && body !== null, body: body ?? {} };
  } finally {
    landed();
  }
}
