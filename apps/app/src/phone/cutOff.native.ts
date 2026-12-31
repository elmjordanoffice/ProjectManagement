import { useEffect, useState } from 'react';

/** A phone that leaves one network is without any until the next has it, for a second or two. */
const GOES_OVER_MS = 3_000;

/** Whether to say that there is no connection: not while the phone goes from Wi-Fi to its own network or back. What is asked for waits meanwhile, and goes by itself. */
export function useCutOff(online: boolean): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (online) return;
    const said = setTimeout(() => setLong(true), GOES_OVER_MS);
    return () => {
      clearTimeout(said);
      setLong(false);
    };
  }, [online]);
  return long && !online;
}
