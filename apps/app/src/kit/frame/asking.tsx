import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import type { TextInput } from 'react-native';

type FieldNode = ComponentRef<typeof TextInput>;

interface Asking {
  /** Null for whoever Deputy doesn't work for. */
  ask: (() => void) | null;
  /** How many times a page asked, and how many of them the field has answered. */
  asked: number;
  answered: RefObject<number>;
}

const AskingContext = createContext<Asking>({ ask: null, asked: 0, answered: { current: 0 } });

/** A page's own way to Deputy: its panel opens with the cursor in its field. `onOpen` is null for whoever Deputy doesn't work for. */
export function AskingDeputy({ onOpen, children }: { onOpen: (() => void) | null; children: ReactNode }) {
  const [asked, setAsked] = useState(0);
  const answered = useRef(0);
  const asking = useMemo<Asking>(() => {
    const ask = () => {
      setAsked((n) => n + 1);
      onOpen?.();
    };
    return { ask: onOpen ? ask : null, asked, answered };
  }, [onOpen, asked]);
  return <AskingContext.Provider value={asking}>{children}</AskingContext.Provider>;
}

/** Opens Deputy's panel to ask something, for a page's head. Undefined where there is no Deputy to ask. */
export const useAskDeputy = (): (() => void) | undefined => useContext(AskingContext).ask ?? undefined;

/** Puts the cursor in the field, once for each time a page asked for it, and after the panel has taken the keyboard for itself. */
export function useAskedField(field: RefObject<FieldNode | null>): void {
  const { asked, answered } = useContext(AskingContext);
  useEffect(() => {
    if (answered.current === asked) return;
    const frame = requestAnimationFrame(() => {
      answered.current = asked;
      field.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [asked, answered, field]);
}
