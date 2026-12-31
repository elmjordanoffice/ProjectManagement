import { useEffect } from 'react';

let said = false;
/** What came before the first page, and when, by the phone's clock. */
const way: [string, number][] = [];

/** Notes that something on the way to the first page is over. */
export function passed(what: string): void {
  if (!said) way.push([what, Math.round(Date.now())]);
}

/** A question to the server without what it is about: no id, and nothing that was asked. */
export const plainly = (path: string): string =>
  path
    .split('?')[0]!
    .replace(/^\/(api|trpc)\//, '')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '-')
    .slice(0, 48);

/** Notes a question to the server. Gives what to call once its answer began to come. */
export function asks(path: string): () => void {
  if (said) return () => {};
  const what = plainly(path);
  passed(`asked ${what}`);
  return () => passed(`answered ${what}`);
}

/** What React Native itself noted before any code of ours ran. */
function before(): [string, number][] {
  const { rnStartupTiming: its, timeOrigin } = performance as unknown as { timeOrigin?: number; rnStartupTiming?: Partial<Record<'initializeRuntimeStart' | 'executeJavaScriptBundleEntryPointStart', number | null>> };
  // Its times count from a point of their own, which the clock and `now` give.
  const zero = timeOrigin || Date.now() - performance.now();
  return (
    [
      ['the runtime began', its?.initializeRuntimeStart],
      ['the code began', its?.executeJavaScriptBundleEntryPointStart],
    ] as const
  ).flatMap(([what, at]) => (at ? [[what, Math.round(zero + at)] as [string, number]] : []));
}

// After all of the code has run once, and before anything is drawn.
queueMicrotask(() => passed('the code had run'));

/**
 * Says once, in the phone's own log and by its clock, when the first page with words of ours stood: sign-in, the question which
 * server, or a page in its frame, and what came before it. A walk on a phone (apps/e2e/phone) counts from the press that opened the
 * app to here.
 */
export function useSaysOpened(): void {
  useEffect(() => {
    if (said) return;
    said = true;
    // Once it is drawn, and not only worked out.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const now = Date.now();
        // An iPhone's log takes a thousand letters of a line.
        const ago = [...before(), ...way].map(([what, at]) => `${what} ${now - at}`).join('; ');
        console.info(`The first page stood at ${now}; before it, in ms: ${ago.slice(0, 900)}`);
      }),
    );
  }, []);
}
