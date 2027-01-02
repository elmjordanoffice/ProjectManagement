import { useEffect, useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTRPCClient, httpLink } from '@trpc/client';
import superjson from 'superjson';
import type { AppRouter } from '@almodeer/server/router';
import { heard } from '@/lib/heard';
import { InstantProvider } from '@/lib/instant/Provider';
import { local } from '@/lib/local';
import { queryClient } from '@/lib/query';
import { TRPCProvider } from '@/lib/trpc';
import { Shell } from '@/shell/Shell';
import { LiveProvider } from '@/state/Live';
import { SessionProvider } from '@/state/session';
import { ToastProvider } from '@/ui';
import { standAt } from './router';
import type { Story } from './story';

/**
 * A story that is a page of the app as it is: the page asks its own queries, and they are answered from what the demo
 * project's server said, kept in `answers`. A query with no answer here is still on its way, for ever, so a story of a page
 * that loads leaves its answers out.
 */
export type Answers = Readonly<Record<string, unknown>>;

/** A refusal in the place of an answer. */
export class Refused {
  constructor(
    readonly code: string,
    readonly status = 500,
  ) {}
}

/** Answers that wait on their way, oldest first. A check lets one through (`answers` in keys.ts), so no clock decides which comes first. */
const onTheirWay: (() => void)[] = [];
const count = () => document.documentElement.toggleAttribute('data-held', onTheirWay.length > 0);
addEventListener('answer', () => {
  onTheirWay.shift()?.();
  count();
});
export const onceAsked = <Asked, Answer>(answer: (asked: Asked) => Answer) => (asked: Asked) =>
  new Promise<Answer>((done) => {
    onTheirWay.push(() => done(answer(asked)));
    count();
  });

/** What a page reads once at its start, and again after a change: the first answer comes at once, each later one waits on its way. */
export const onceRead = <Answer,>(answer: () => Answer) => {
  const again = onceAsked(answer);
  let read = false;
  return () => (read ? again(undefined) : ((read = true), answer()));
};

/** A record as the server keeps it: it takes a change at the version it stands at and no other. `theirs` is what a colleague changes in it just before the person's first change arrives. */
export function keeping<D extends object>(first: D & { version: number }, theirs?: Partial<D>) {
  let [now, coming] = [first, theirs];
  return {
    now: () => now,
    change: (version: number, part: Partial<D>) => {
      if (coming) [now, coming] = [{ ...now, ...coming, version: now.version + 1 }, undefined];
      if (version !== now.version) return new Refused('changedElsewhere', 409);
      now = { ...now, ...part, version: now.version + 1 };
      return {};
    },
  };
}

/**
 * A question without an answer waits for ever. Its name is kept on the page's root, so that a page which still stands as it comes
 * can be told from one that is meant to (`picture.ts`): that one's story leaves the answer out by name, as `undefined`.
 */
const unanswered = { meant: new Set<string>(), forgotten: new Set<string>() };
const waitsFor = (name: string, kind: keyof typeof unanswered) => {
  unanswered[kind].add(name);
  document.documentElement.dataset[kind] = [...unanswered[kind]].join(' ');
  return new Promise<never>(() => undefined);
};

/** The server's part, played by the answers: each call finds its own by the procedure's name, as the app's own link asks it. */
const answered = (answers: Answers) =>
  httpLink<AppRouter>({
    url: 'http://sheet/trpc',
    transformer: superjson,
    fetch: async (url, asked) => {
      const { pathname, searchParams } = new URL(String(url));
      const name = pathname.slice('/trpc/'.length);
      const answer = answers[name];
      if (answer === undefined && asked?.method !== 'POST') return waitsFor(name, name in answers ? 'meant' : 'forgotten');
      const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
      const input = superjson.parse(String((asked?.method === 'POST' ? asked.body : searchParams.get('input')) ?? '{"json":null}'));
      const given = await (typeof answer === 'function' ? (answer as (input: unknown) => unknown)(input) : answer);
      if (given instanceof Refused) return say(given.status, { error: superjson.serialize({ message: given.code, code: -32600, data: { code: given.code, httpStatus: given.status, path: name } }) });
      return say(200, { result: { data: superjson.serialize(given === undefined ? {} : given) } });
    },
  });

/** The project's news, of which a story has none. */
class Silent {
  onopen = null;
  onmessage = null;
  onerror = null;
  addEventListener() {}
  removeEventListener() {}
  close() {}
}

interface Place {
  /** The page's own address, and what stands in it. */
  at: string;
  params?: Record<string, string>;
  /** It is opened by somebody the app doesn't know: signing in, or a link for people without an account. */
  outside?: boolean;
  answers: Answers;
}

function Served({ at, params, outside = false, answers, children }: Place & { children: ReactNode }) {
  const [client] = useState(() => {
    standAt(at, params);
    Object.assign(globalThis, { EventSource: Silent });
    document.documentElement.dataset.coming = 'yes';
    queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } });
    return createTRPCClient<AppRouter>({ links: [heard(), answered(answers)] });
  });
  const me = answers['me.get'] as Parameters<typeof SessionProvider>[0]['me'];
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={client} queryClient={queryClient}>
        <ToastProvider>
          {outside ? (
            children
          ) : (
            <SessionProvider me={{ ...me, user: { ...me.user, locale: local.get('locale') === 'ar' ? 'ar' : 'en', appearance: local.get('appearance') === 'dark' ? 'dark' : 'light' } }}>
              <InstantProvider>
                <LiveProvider>
                  <Shell>{children}</Shell>
                </LiveProvider>
              </InstantProvider>
            </SessionProvider>
          )}
        </ToastProvider>
      </TRPCProvider>
    </QueryClientProvider>
  );
}

/** The frame stands before the page in it does. Once this is there, the page has said what it is about to press (`pressed.tsx`). */
function Here() {
  useEffect(() => void delete document.documentElement.dataset.coming, []);
  return null;
}

export const served = (place: Place, Page: () => ReactNode): Story => ({
  page: () => (
    <Served {...place}>
      <Page />
      <Here />
    </Served>
  ),
});
