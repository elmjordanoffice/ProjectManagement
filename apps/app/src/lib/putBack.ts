import type { Messages } from '@almodeer/i18n';
import type { QueryClient, QueryFilters } from '@tanstack/react-query';
import { faultOf, saveErrorText } from './readErrorText';

type Tell = (tone: 'success' | 'error', words: string, undo?: () => void) => void;

/** Whether asking again may bring another answer: there was none, or it was a fault of ours. */
const mayPass = (error: unknown) => ['unreachable', 'busy', 'ours'].includes(faultOf(error));

/** Reads again what shows a line, and says whether the line stands there. Where that gets no answer it isn't known, and that is thrown. */
export async function standsAgain(qc: QueryClient, shows: QueryFilters, id: string): Promise<boolean> {
  await qc.refetchQueries(shows);
  const read = qc.getQueryCache().findAll(shows).map((query) => query.state);
  if (read.some(({ data }) => (JSON.stringify(data) ?? '').includes(id))) return true;
  const unread = read.find(({ error }) => error && mayPass(error));
  if (unread) throw unread.error as Error;
  return false;
}

/**
 * Undo for what the server removed and keeps for a day: it puts the same one back and says so. Where the request may go
 * through yet, why it didn't is said with Undo again; where what it stood under is gone or closed, that it can't be undone.
 * It is asked once at a time, and an Undo whose answer was lost on the way may have gone through: `isBack` reads the page
 * again before a refusal is taken for the end of it.
 */
export function puttingBack(m: Messages, putBack: () => Promise<unknown>, isBack: () => Promise<boolean>, tell: Tell): () => void {
  let going = false;
  const once = async () => {
    try {
      await putBack().catch(async (refused: unknown) => {
        if (mayPass(refused) || !(await isBack())) throw refused;
      });
      tell('success', m.plan.undone);
    } catch (error) {
      const again = mayPass(error);
      tell('error', again ? saveErrorText({ m }, error) : m.plan.cannotUndo, again ? undo : undefined);
    }
  };
  const undo = () => {
    if (going) return;
    going = true;
    void once().finally(() => (going = false));
  };
  return undo;
}
