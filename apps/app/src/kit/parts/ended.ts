import { useEffect, useRef } from 'react';
import { useTell } from './tell';

/**
 * What Deputy is asked for comes a while later, when the keyboard is elsewhere: how it ended is told then, `said` of what
 * stands on the page now. It belongs in a part that stays while `running` goes; `of` is what it is about, where one place
 * shows several.
 */
export function useEnded(running: boolean, said: string | null, of = ''): void {
  const tell = useTell();
  const was = useRef({ of, running });
  useEffect(() => {
    if (was.current.of === of && was.current.running && !running && said) tell(said);
    was.current = { of, running };
  }, [of, running, said, tell]);
}
