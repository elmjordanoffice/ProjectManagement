/**
 * What is said in the place of a part of the app that a browser has to fetch and doesn't have: it is slow to come, it can't be
 * reached, or a new version has taken its place. Each says which, with a way on, so nobody looks at an empty page or sheet.
 */
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useUnstableGlobalHref } from 'expo-router';
import { onlineManager } from '@tanstack/react-query';
import { Act, Acts } from '../kit/parts/Buttons';
import { Loading, NotLoaded } from '../kit/parts/States';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { SLOW, useWaited, Waited } from '../kit/longWait';
import { changesAnswered, changesGoing, useChangesGoing } from '../lib/heard';
import { lostBy, statusAt, type PartLost } from '../lib/part';
import { loadAgain, renew, wouldLose } from '../lib/renew';
import { isWeb } from '../ui/web';
import { Centered } from './Launch';

/** A new version waits this long for the answers to changes that are on their way. */
const ANSWERS = 5000;
/** And this long for a file that is still going up, which it says meanwhile. */
const UPLOAD = 15 * 60_000;

function Said({ title, body, act, onPress }: { title: string; body: string; act: string; onPress: () => void }) {
  return (
    <View role="status" style={{ alignSelf: 'stretch', paddingVertical: 8 }}>
      <Words weight="600">{title}</Words>
      <Words as="note" tone="mute">
        {body}
      </Words>
      <Acts>
        <Act onPress={onPress}>{act}</Act>
      </Acts>
    </View>
  );
}

/** The app is loaded again only by somebody who has read what that would lose. */
function useBodyWith(body: string): string {
  const { m } = useLook();
  const lost = wouldLose(useChangesGoing());
  return lost ? `${body} ${m.feel[lost]}` : body;
}

const BLOCKS = [{ kind: 'title' }, { kind: 'drawing', height: 72 }, { kind: 'button' }, { kind: 'rows', count: 3 }] as const;

/** What is said of a part that has been on its way for longer than a wait usually is, and until then nothing. */
export function useSlowPart(): ReactNode {
  const { m } = useLook();
  const slow = useWaited(SLOW);
  const body = useBodyWith(m.feel.slowPartBody);
  return slow ? <Said title={m.feel.slowPart} body={body} act={m.common.retry} onPress={() => loadAgain()} /> : null;
}

/** A part that is on its way: blocks for as long as a wait usually is, and words once it is longer. */
export function PartComing() {
  return (
    <>
      {useSlowPart()}
      <Waited.Provider value>
        <Loading blocks={BLOCKS} />
      </Waited.Provider>
    </>
  );
}

/** A part that didn't come. For a new version the app loads again by itself, at `address` where that opens what was pressed. */
export function PartMissing({ lost, address, onRetry }: { lost: PartLost; address?: string; onRetry: () => void }) {
  const { m } = useLook();
  const [gone, line] = [lost.why === 'gone', lost.why === 'line'];
  const [stays, setStays] = useState(false);
  useEffect(() => {
    if (!gone) return;
    let here = true;
    // What was pressed just before has its answer first, or loading the app again could cut it off without a word.
    void changesAnswered(ANSWERS).then(() => {
      if (!here || renew(address)) return;
      setStays(true);
      if (changesGoing()) void changesAnswered(UPLOAD).then(() => here && renew(address));
    });
    return () => {
      here = false;
    };
  }, [gone, address]);
  // What the line kept back is asked for again by itself once the line is there, as every answer of the server is.
  const again = useRef(onRetry);
  useLayoutEffect(() => {
    again.current = onRetry;
  });
  useEffect(() => (line ? onlineManager.subscribe((online) => void (online && again.current())) : undefined), [line]);
  const body = useBodyWith(m.feel.newVersionBody);
  if (!gone) return <NotLoaded error={lost} onRetry={onRetry} />;
  if (!stays) return <Loading blocks={BLOCKS} />;
  return <Said title={m.feel.newVersion} body={body} act={m.feel.loadAgain} onPress={() => loadAgain(address)} />;
}

/** The same in the place of a page. The router knows where a press leads a moment before the browser's own address says so. */
export function PageMissing(props: { lost: PartLost; onRetry: () => void }) {
  return <PartMissing {...props} address={useUnstableGlobalHref()} />;
}

/** The app itself, before anything of it can be used: one of its first parts didn't come, or something in it broke. */
export class Whole extends Component<{ children: ReactNode }, { broken: boolean; lost: PartLost | null }> {
  state = { broken: false, lost: null as PartLost | null };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: unknown): void {
    void lostBy(error).then((lost) => this.setState({ lost }));
  }

  render(): ReactNode {
    const { broken, lost } = this.state;
    if (!broken) return this.props.children;
    // What failed to load is not asked for a second time by whoever draws it, so trying again is loading again, once that can work.
    // A phone has the whole app, and needs nobody for it.
    const again = () => (isWeb ? void statusAt('/').then((status) => status === null || loadAgain()) : loadAgain());
    return <Centered>{lost ? <PartMissing lost={lost} onRetry={again} /> : <Loading blocks={BLOCKS} />}</Centered>;
  }
}
