import { onlineManager } from '@tanstack/react-query';
import { goes, lostAnswer, neverLeft, wasKept } from './heard';
import { postForm } from './postForm';
import { BUSY } from './readErrorText';
import { FileRefused, refusedWith } from './refusal';
import { NO_ROOM, onceThereIsRoom } from './room';
import { orgHeaders } from './trpc';
import { tellUnanswered } from './unanswered';

/** What came of it. */
interface Sent<Answer> {
  ok: boolean;
  body: Partial<Answer> & { error?: string };
  refused: FileRefused | undefined;
}

/**
 * Sends a form, a file with what is said of it, and reads the answer. Until that is here it counts as a change on its way, so the
 * app doesn't load itself again over it (`renew.ts`). `org`: the organisation it belongs to, where it goes on after another is
 * opened. `onSent`: how much of it has left, from 0 to 1. `refused`: why the server didn't take it, where that is no fault of its
 * own. Throws where the server isn't reached, or its answer isn't.
 */
export async function sendForm<Answer>(path: string, form: FormData, { org, signal, onSent }: { org?: string; signal?: AbortSignal; onSent?: (part: number) => void } = {}): Promise<Sent<Answer>> {
  const landed = goes();
  const online = onlineManager.isOnline();
  try {
    const { ok, status, body } = await onceThereIsRoom(
      () => postForm(path, form, { headers: orgHeaders(org), signal, onSent }),
      (answer) => answer.status,
    );
    refusedWith(status);
    if (ok) wasKept();
    if (status === NO_ROOM) tellUnanswered(new Error(BUSY));
    // It was taken, but the line broke within the answer.
    if (ok && !body) throw new TypeError('Failed to fetch');
    const answer = (body ?? {}) as Sent<Answer>['body'];
    return { ok, body: answer, refused: status >= 400 && status < 500 ? new FileRefused(answer.error ?? '', status) : undefined };
  } catch (error) {
    (online ? lostAnswer : neverLeft)(error);
    throw error;
  } finally {
    landed();
  }
}
