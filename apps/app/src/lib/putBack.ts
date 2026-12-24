import type { Messages } from '@almodeer/i18n';
import { faultOf, saveErrorText } from './readErrorText';

type Tell = (tone: 'success' | 'error', words: string, undo?: () => void) => void;

/**
 * Undo for what the server removed and keeps for a day: it puts the same one back and says so. Where the request may go
 * through yet, why it didn't is said with Undo again; where what it stood under is gone or closed, that it can't be undone.
 */
export function puttingBack(m: Messages, putBack: () => Promise<unknown>, tell: Tell): () => void {
  const undo = () =>
    void putBack().then(
      () => tell('success', m.plan.undone),
      (error: unknown) => {
        const again = ['unreachable', 'ours'].includes(faultOf(error));
        tell('error', again ? saveErrorText({ m }, error) : m.plan.cannotUndo, again ? undo : undefined);
      },
    );
  return undo;
}
