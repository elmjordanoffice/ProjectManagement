import { useEffect } from 'react';

let said = false;
/** What came before the first page, and when, by the phone's clock. */
const way: [string, number][] = [];

/** Notes that something on the way to the first page is over. */
export function passed(what: string): void {
  if (!said) way.push([what, Math.round(Date.now())]);
}

/** A word of an address, and the name of a question. What is longer or holds a figure, a capital or a sign of another kind may be a secret: the links that people get end in one of 43 letters. */
const WORD = /^[a-z][a-z-]{0,23}$/;
const NAME = /^[a-z][a-zA-Z]{0,23}(\.[a-z][a-zA-Z]{0,23}){1,2}$/;
const known = (what: RegExp) => (part: string) => (what.test(part) ? part : '-');

/**
 * What of a question to the server may stand in the phone's log. Only what is known to say nothing of anybody: the names of our own
 * questions, the ways of signing in, and of any other address its first word. All the rest is a dash, or left out.
 */
export function plainly(path: string): string {
  const [, root, ...rest] = path.split(/[?#]/)[0]!.split('/');
  if (root === 'trpc') return rest.join('/').split(',').map(known(NAME)).join(',').slice(0, 60);
  if (root !== 'api') return '-';
  return (rest[0] === 'auth' ? rest : rest.slice(0, 1)).map(known(WORD)).join('/');
}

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
        const ago = [...before(), ...way].map(([what, at]) => `${what} ${now - at}`).join(' | ');
        console.info(`The first page stood at ${now} | before it, in ms: ${ago.slice(0, 900)}`);
      }),
    );
  }, []);
}
