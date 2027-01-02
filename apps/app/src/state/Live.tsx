/**
 * What changes elsewhere, for as long as somebody's pages are open (docs/architecture.md section 3.6.1): the one line to the server
 * that this tab hears every change on, for whichever page is open. What stands on screen is brought up to it (`lib/catchUp.ts`). A
 * page that takes part in what is said, the conversation and the Schedule, hears it here too.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { CatchUp, type Change } from '../lib/catchUp';
import { changesAnswered, sentLately } from '../lib/heard';
import { useOnline } from '../lib/query';
import { listen } from '../lib/stream';
import { useTRPC } from '../lib/trpc';
import { followHand, handFor, steadily } from '../lib/underHand';
import { isWeb } from '../ui/web';
import { useSession } from './session';

export interface Viewer {
  userId: string;
  name: string;
}

/** What the conversation's page hears: that its channel changed, that something is proposed from it, or that either may have been missed. */
export interface Talk {
  again: () => void;
  talk: () => void;
  proposal: () => void;
}

interface Live {
  viewers: Viewer[];
  /** Says that a project's Schedule stands open here, until what it gives is called. */
  stand: (projectId: string) => () => void;
  join: (projectId: string, talk: Talk) => () => void;
}
const LiveContext = createContext<Live | null>(null);

/** A change of the person's own that is on its way is waited for this long. */
const LANDS_MS = 2_000;
/** A page out of sight goes on hearing for this long, for a look at another tab. */
const OUT_OF_SIGHT_MS = 60_000;
/** Signing out in another tab ends the session first and is told to this one a moment later, which then knows it for what it was. */
const SIGNS_OUT_MS = 1_000;

/** Whether the page is in sight, or was a moment ago. The phone apps see to it themselves (`events.native.ts`). */
function useInSight(): boolean {
  const [inSight, setInSight] = useState(true);
  useEffect(() => {
    if (!isWeb) return;
    let out: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(out);
      if (document.visibilityState === 'visible') setInSight(true);
      else out = setTimeout(() => setInSight(false), OUT_OF_SIGHT_MS);
    };
    document.addEventListener('visibilitychange', look);
    return () => {
      clearTimeout(out);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return inSight;
}

const inSightNow = () => onlineManager.isOnline() && (!isWeb || document.visibilityState === 'visible');

export function LiveProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const trpc = useTRPC();
  const { org } = useSession();
  const inSight = useInSight();
  const online = useOnline();
  const [at, setAt] = useState<string | null>(null);
  const [viewers, setViewers] = useState<Viewer[]>([]);
  const talks = useRef(new Map<Talk, string>());

  const catchUp = useRef<CatchUp | null>(null);
  useLayoutEffect(() => {
    const mine = new CatchUp({ qc, landed: () => changesAnswered(LANDS_MS), hand: handFor, seen: inSightNow, changedHere: sentLately, steadily });
    catchUp.current = mine;
    const seen = () => mine.seen();
    const leaveHand = followHand();
    if (isWeb) document.addEventListener('visibilitychange', seen);
    return () => {
      leaveHand();
      if (isWeb) document.removeEventListener('visibilitychange', seen);
      mine.stop();
    };
  }, [qc]);

  // Who they are and where they belong, asked again: whoever is signed out or was taken off is told by the answer.
  const asksWho = useMemo(
    () => () => Promise.all([qc.invalidateQueries(trpc.me.get.queryFilter()), qc.invalidateQueries(trpc.projects.list.queryFilter())]),
    [qc, trpc],
  );

  useEffect(() => {
    if (!inSight || !online) return;
    let asks: ReturnType<typeof setTimeout> | undefined;
    const read = <T,>(data: string) => JSON.parse(data) as T;
    const of = (data: string, hear: keyof Talk) => {
      const { project } = read<{ project: string }>(data);
      for (const [talk, projectId] of talks.current) if (projectId === project) talk[hear]();
    };
    const close = listen(`/api/live?org=${org.id}${at ? `&at=${at}` : ''}`, {
      ready: (quiet) => {
        catchUp.current?.hear({ project: null }, quiet);
        for (const talk of talks.current.keys()) talk.again();
      },
      refused: () => void qc.invalidateQueries(trpc.me.get.queryFilter()),
      on: {
        changed: (data) => catchUp.current?.hear(read<Change>(data)),
        you: () => {
          // What they may not read any more isn't asked for: first whether, and where, they are still here.
          catchUp.current?.hold(true);
          clearTimeout(asks);
          asks = setTimeout(
            () =>
              void asksWho().then(() => {
                catchUp.current?.hear({ project: null });
                catchUp.current?.hold(false);
              }),
            SIGNS_OUT_MS,
          );
        },
        talk: (data) => {
          of(data, 'talk');
          catchUp.current?.hear({ project: read<{ project: string }>(data).project, talk: true });
        },
        // What is proposed waits for somebody, and so stands wherever what waits does.
        proposal: (data) => {
          of(data, 'proposal');
          catchUp.current?.hear({ project: read<{ project: string }>(data).project });
        },
        presence: (data) => setViewers(read<{ viewers: Viewer[] }>(data).viewers),
      },
    });
    return () => {
      close();
      clearTimeout(asks);
      catchUp.current?.hold(false);
      setViewers([]);
    };
  }, [qc, trpc, org.id, at, inSight, online, asksWho]);

  const value = useMemo<Live>(
    () => ({
      viewers,
      stand: (projectId) => {
        setAt(projectId);
        return () => setAt((is) => (is === projectId ? null : is));
      },
      join: (projectId, talk) => {
        talks.current.set(talk, projectId);
        return () => void talks.current.delete(talk);
      },
    }),
    [viewers],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

function useLive(): Live {
  const live = useContext(LiveContext);
  if (!live) throw new Error('useLive needs LiveProvider');
  return live;
}

/** Who has this project's Schedule open, once it stands open here. */
export function useViewers(projectId: string | null): Viewer[] {
  const { viewers, stand } = useLive();
  useEffect(() => (projectId ? stand(projectId) : undefined), [projectId, stand]);
  return viewers;
}

/** Hears a project's conversation for as long as its page is open. */
export function useTalk(projectId: string, talk: Talk): void {
  const { join } = useLive();
  useEffect(() => join(projectId, talk), [join, projectId, talk]);
}
