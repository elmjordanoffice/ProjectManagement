import { useEffect, useEffectEvent, useState } from 'react';

/**
 * A press on a record that is still being read is kept, and made as soon as the record is there: nobody presses twice because
 * they were quicker than the line. The last one counts. Where the record can't be read the press is let go, since what the page
 * says then is another thing to answer.
 */
export function useKeptPress<Of, Id extends string>(record: Of | undefined, failed: boolean, does: (id: Id, record: Of) => void): { kept: Id | null; press: (id: Id) => void } {
  const [kept, setKept] = useState<Id | null>(null);
  const settle = useEffectEvent((id: Id) => {
    setKept(null);
    if (record !== undefined) does(id, record);
  });
  const here = record !== undefined;
  useEffect(() => {
    if (kept !== null && (here || failed)) settle(kept);
  }, [kept, here, failed]);
  return { kept, press: (id) => (record === undefined ? setKept(id) : does(id, record)) };
}
