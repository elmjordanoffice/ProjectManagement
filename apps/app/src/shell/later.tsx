/**
 * What opens over a page and isn't part of the first load: a browser fetches it when it is first asked for, or before that,
 * once the page is still (`shell/parts.ts`). A press is answered at once: what is asked for opens as soon as its code is
 * there, and where that takes longer than a moment its own frame stands open first with the shape of what is coming in it.
 */
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLongWait } from '../kit/longWait';
import { getPart } from '../lib/part';
import { Fetched } from './fetched';
import { PartComing, PartMissing } from './Missing';

const codes: Record<string, () => Promise<void>> = {};
const parts = new Fetched((name) => codes[name]!());

/** What draws it, given all that whoever opens it says. */
type Draws<P> = (props: P) => ReactNode;

export type Later<P> = Draws<P> & {
  /** Fetches it before it is asked for. */
  ahead: () => Promise<void>;
};

export function later<P extends { onClose: () => void; open?: boolean }>(
  name: string,
  code: () => Promise<Draws<P>>,
  /** The frame it opens in, with its name and its way out. `of`: what whoever opens it says. `failed`: it couldn't be had, which its name says too. */
  Shape: Draws<{ of: P; onClose: () => void; failed: boolean; children: ReactNode }>,
  /** The address that opens it, where there is one: a new version is loaded there. */
  at?: (props: P) => string | undefined,
): Later<P> {
  let Part: Draws<P> | null = null;
  codes[name] = () => getPart(code).then((it) => void (Part = it));
  const is = () => (parts.there(name) ? 'there' : (parts.lost(name) ?? 'coming'));

  function Waiting(props: P) {
    // One that couldn't be had before anybody asked for it is asked for again first.
    const [asked, setAsked] = useState(false);
    const known = useSyncExternalStore(parts.listen, is, is);
    const now = asked ? known : 'coming';
    const long = useLongWait();
    useEffect(() => {
      void parts.fetch(name);
      setAsked(true);
    }, []);
    if (typeof now === 'string' && !long) return null;
    return (
      <Shape of={props} onClose={props.onClose} failed={typeof now !== 'string' && now.why !== 'gone'}>
        {typeof now === 'string' ? <PartComing /> : <PartMissing lost={now} address={at?.(props)} onRetry={() => void parts.fetch(name)} />}
      </Shape>
    );
  }

  function Later(props: P) {
    const there = useSyncExternalStore(parts.listen, is, is) === 'there';
    if (props.open === false && !there) return null;
    return there && Part ? <Part {...props} /> : <Waiting {...props} />;
  }
  Later.ahead = () => parts.fetch(name);
  return Later;
}
