/** Draws at once what is set within it, for the one moment that waits for nothing: a page on its way to a printer. */
declare module 'react-dom' {
  export function flushSync<Result>(set: () => Result): Result;
}
