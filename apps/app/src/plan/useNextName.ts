/** One name after another in one field: Enter takes it and leaves the field open for the next, and Escape closes it. */
import { useDraft } from '../drafts/useDraft';
import { isWeb } from '../ui/web';

type Key = { key: string; target: EventTarget; nativeEvent: { isComposing: boolean }; preventDefault: () => void; stopPropagation: () => void };

/** What is written there and not sent yet is kept as a line of its own, by what it is added to. */
export const useNextDraft = (list: string) => useDraft('typedLine', `${list} next`, '', { holds: (it) => it.trim() !== '' });

export function useNextName(list: string, onPut: (name: string) => void, onClose: () => void) {
  const next = useNextDraft(list);
  const put = () => {
    const name = next.written.trim();
    if (!name) return;
    next.write('');
    onPut(name);
  };
  // Heard before the field, which would let the keyboard go with Enter and keep Escape to itself.
  const heard = (e: Key) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing && (e.target as HTMLElement).tagName === 'INPUT') put();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return { next, put, keys: isWeb ? ({ onKeyDownCapture: heard } as object) : null };
}
