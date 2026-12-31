import { useEffect } from 'react';

let said = false;

/**
 * Says once, in the phone's own log and by its clock, when the first page with words of ours stood: sign-in, the question which
 * server, or a page in its frame. A walk on a phone (apps/e2e/phone) counts from the press that opened the app to here.
 */
export function useSaysOpened(): void {
  useEffect(() => {
    if (said) return;
    said = true;
    // Once it is drawn, and not only worked out.
    requestAnimationFrame(() => requestAnimationFrame(() => console.info(`The first page stood at ${Date.now()}`)));
  }, []);
}
