import { useEffect, useRef } from 'react';
import type { Looked, Reading } from '../../lib/looked';
import { useToast } from '../../ui/Toast';
import type { LoadingProps, PanelProps } from './contract';
import { Panel } from './Panel';
import { Loading, NotLoaded } from './States';

interface AwaitedProps extends LoadingProps {
  looked: Looked;
  /** What it is looked for in. */
  reading: Pick<Reading, 'error' | 'failureReason' | 'refetch'>;
}

/** In the place of a record that isn't at hand (lib/looked.ts): it is on its way, or no answer came. */
export function Awaited({ looked, reading, blocks }: AwaitedProps) {
  return looked === 'unread' ? <NotLoaded error={reading.error ?? reading.failureReason} onRetry={() => void reading.refetch()} /> : <Loading blocks={blocks} />;
}

/** What is open has nothing to show any more, so it goes. One that only went would look like a press that did nothing: it says why, over the page. */
export function useGone(gone: boolean, why: string, onClose: () => void): void {
  const { error: tell } = useToast();
  const now = useRef({ why, onClose });
  now.current = { why, onClose };
  useEffect(() => {
    if (!gone) return;
    tell(now.current.why);
    now.current.onClose();
  }, [gone, tell]);
}

/** The panel of a record that isn't at hand: open while it is looked for, and closed with a word where it is gone. */
export function AwaitedPanel({ title, named, gone, onClose, ...awaited }: AwaitedProps & Pick<PanelProps, 'title' | 'named'> & { /** Why it closes. */ gone: string; onClose: () => void }) {
  const isGone = awaited.looked === 'gone';
  useGone(isGone, gone, onClose);
  if (isGone) return null;
  return (
    <Panel open onClose={onClose} title={title} named={named}>
      <Awaited {...awaited} />
    </Panel>
  );
}
