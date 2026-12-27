import { useEffect, useMemo, useState } from 'react';
import { spoke } from '../lib/fromPanel';
import { nameStep } from '../lib/instant/naming';
import { useToast } from '../ui';

/** What a change did, or why it couldn't be made; or, asked, where the last one was made, with the way to undo it from here. */
export interface PlanSaid {
  tone: 'success' | 'error' | 'asked';
  words: string;
  undo?: () => void;
  /** What it is about, where several can be said at once, each with its own way back. */
  of?: string;
}

/** Who says it where the person is looking: the newest opened says it. */
const hearing: ((said: PlanSaid) => void)[] = [];

/** `name` is what an undo calls the change, where the words say more than that. */
type Say = (words: string, action?: { label: string; run: () => void; name?: string }) => void;

/** Says it in the page or the panel that listens, and as a notice over any other page. */
export function useSaid(): { success: Say; error: Say; ask: Say } {
  const toast = useToast();
  return useMemo(() => {
    const say =
      (tone: PlanSaid['tone']): Say =>
      (words, action) => {
        if (tone === 'success' && action) nameStep(action.run, action.name ?? words);
        const hear = hearing.at(-1);
        if (hear) {
          spoke();
          hear({ tone, words, ...(action ? { undo: action.run } : {}) });
        } else toast[tone](words, action);
      };
    return { success: say('success'), error: say('error'), ask: say('asked') };
  }, [toast]);
}

/** What was last said of a change, for the page or panel that shows it in a place of its own; it goes with the next press of `let go`. */
export function useHeard(on = true): [PlanSaid | null, () => void] {
  const [said, setSaid] = useState<PlanSaid | null>(null);
  useEffect(() => {
    if (!on) return;
    hearing.push(setSaid);
    return () => {
      hearing.splice(hearing.indexOf(setSaid), 1);
    };
  }, [on]);
  return [said, () => setSaid(null)];
}
